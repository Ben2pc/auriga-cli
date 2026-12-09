#!/usr/bin/env node
// Smoke tests for pr-create-guard (PostToolUse).
//
// Locally-observable paths only: pass-through for non-matching commands
// and graceful fallback when the PR cannot be fetched via gh. The
// happy-path body snapshot is exercised by worktree-isolated subagent
// verification against a real gh session.
//
//     node tests/pr-create-guard.test.mjs

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENTRY = path.resolve(
  HERE,
  "..",
  "plugins",
  "auriga-workflow",
  "scripts",
  "pr-create-guard.mjs",
);

function hookEnv(overrides = {}) {
  const env = { ...process.env };
  delete env.PLUGIN_ROOT;
  return { ...env, ...overrides };
}

function run(payload, opts = {}) {
  const r = spawnSync("node", [ENTRY], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: opts.env ?? hookEnv(),
  });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

// Portable fake-gh: writes a node script that exits with predefined
// stdout, drops it into a tmpdir, and returns the dir + a PATH-prepended
// env so callers can spawn pr-create-guard.mjs with gh shimmed to our
// fixture. Lets us exercise the title-check + summarize() happy path
// that otherwise needs real gh auth.
function makeFakeGh(body, title) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pr-create-guard-fake-gh-"));
  const binDir = path.join(dir, "bin");
  fs.mkdirSync(binDir, { recursive: true });
  const ghPath = path.join(binDir, "gh");
  // Use node + JSON.stringify for safe payload encoding — covers titles
  // with quotes, newlines, backticks, etc. without shell-escape grief.
  const payload = JSON.stringify({ body: body ?? "", title: title ?? "" });
  const script =
    `#!/usr/bin/env node\n` +
    `process.stdout.write(${JSON.stringify(payload)});\n`;
  fs.writeFileSync(ghPath, script);
  fs.chmodSync(ghPath, 0o755);
  return {
    dir,
    env: hookEnv({ PATH: `${binDir}:${process.env.PATH ?? ""}` }),
  };
}

// Standard payload shape for "gh pr create succeeded → URL is in tool_response"
function createSuccessPayload(prUrl) {
  return {
    hook_event_name: "PostToolUse",
    tool_name: "Bash",
    tool_input: { command: 'gh pr create --title foo --body "x"' },
    tool_response: { stdout: `${prUrl}\n`, exit_code: 0 },
  };
}

const cases = [
  {
    name: "missing command is ignored",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Read",
      tool_input: {},
      tool_response: {},
    },
    expect: { status: 0, stdoutEq: "" },
  },
  {
    name: "gh pr view (not create) passes through",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: "gh pr view 14 --json body" },
      tool_response: { stdout: '{"body":"x"}', exit_code: 0 },
    },
    expect: { status: 0, stdoutEq: "" },
  },
  {
    name: "echo containing 'gh pr create' does NOT trigger the hook",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: `echo "don't run gh pr create yet"` },
      tool_response: { stdout: "don't run gh pr create yet\n", exit_code: 0 },
    },
    expect: { status: 0, stdoutEq: "" },
  },
  {
    name: "gh pr create failure (non-zero exit) is ignored",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_response: { stderr: "auth failed", exit_code: 1, isError: true },
    },
    expect: { status: 0, stdoutEq: "" },
  },
  {
    name: "gh pr create success without URL: passive nudge lists required sections",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_response: { stdout: "some output without url", exit_code: 0 },
    },
    expect: {
      status: 0,
      stdoutIncludesAll: [
        "could not identify",
      ],
    },
  },
  {
    name: "gh pr create with URL but fetch fails: fallback lists required sections",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_response: {
        stdout: "https://github.com/no-such-owner/no-such-repo/pull/999999\n",
        exit_code: 0,
      },
    },
    // The fetch will fail (no auth / no such repo). The hook should
    // gracefully inject the fallback message containing the required
    // sections — not crash, not block.
    expect: {
      status: 0,
      stdoutIncludesAll: [
        "pr-create-guard",
        "required sections",
      ],
    },
  },
  {
    name: "inline URL in command body does NOT leak: still emits required sections",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Bash",
      // Body mentions an old PR's URL; tool_response has no URL.
      // The hook must NOT fetch the old PR — it should take the
      // passive-nudge path instead, which includes the required-section
      // verification list.
      tool_input: {
        command:
          'gh pr create --title foo --body "refs https://github.com/some-owner/some-repo/pull/42"',
      },
      tool_response: { stdout: "creating pull request...", exit_code: 0 },
    },
    expect: {
      status: 0,
      stdoutIncludesAll: [
        "could not identify",
      ],
    },
  },
  {
    name: "string tool_response URL still identifies the created PR",
    payload: {
      hook_event_name: "PostToolUse",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_response:
        "https://github.com/no-such-owner/no-such-repo/pull/888888\n",
    },
    expect: {
      status: 0,
      stdoutIncludesAll: [
        "pr-create-guard",
        "888888",
      ],
    },
  },
  {
    name: "Grok camelCase toolInput + toolResult URL: identifies the created PR",
    payload: {
      hookEventName: "PostToolUse",
      toolName: "run_terminal_command",
      toolInput: { command: 'gh pr create --title foo --body "x"' },
      toolResult: "https://github.com/no-such-owner/no-such-repo/pull/777777\n",
    },
    expect: {
      status: 0,
      stdoutIncludesAll: [
        "pr-create-guard",
        "777777",
      ],
    },
  },
  {
    name: "Cursor Shell + tool_output failure is ignored",
    payload: {
      hook_event_name: "PostToolUse",
      tool_name: "Shell",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_output: JSON.stringify({ output: "auth failed", exitCode: 1 }),
    },
    expect: { status: 0, stdoutEq: "" },
  },
  {
    name: "Antigravity PostToolUse without result returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      cwd: "/tmp/example-repo",
      workspacePaths: ["/tmp/example-repo"],
      toolCall: {
        id: "call_1",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title foo --body "x"' },
      },
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
  {
    name: "Antigravity PostToolUse detected via common fields without result returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      artifactDirectoryPath: "/tmp/artifacts",
      toolCall: {
        id: "call_2",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title foo --body "x"' },
      },
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
  {
    name: "Antigravity gh pr create with non-empty error returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      toolCall: {
        id: "call_3",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title foo --body "x"' },
      },
      result: "Command exited with code 0.\n\nCommand output:\nhttps://github.com/o/r/pull/9\n",
      error: "tool call failed",
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
  {
    name: "Antigravity gh pr create with non-zero exit and empty error returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      toolCall: {
        id: "call_3b",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title foo --body "x"' },
      },
      result: "Command exited with code 1.\n\nCommand output:\nauth failed https://github.com/o/r/pull/9\n",
      error: "",
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
  {
    name: "Antigravity gh pr create still running in the background returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      toolCall: {
        id: "call_3c",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title foo --body "x"' },
      },
      result: "Command is running in the background with ID task-1.\n\nOutput so far:\nCreating pull request for x into main\n",
      error: "",
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
  {
    name: "Antigravity non-gh command returns empty JSON object",
    payload: {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      toolCall: { id: "call_4", name: "run_command", args: { CommandLine: "git status" } },
      result: "Command exited with code 0.\n\nCommand output:\nclean\n",
      error: "",
    },
    expect: { status: 0, stdoutEq: "{}\n" },
  },
];

let failed = 0;
let passed = 0;
const cleanupFakeGhDirs = [];

for (const c of cases) {
  const r = run(c.payload);
  const checks = [];
  if (c.expect.status !== undefined)
    checks.push({ ok: r.status === c.expect.status, msg: `status=${r.status} (want ${c.expect.status})` });
  if (c.expect.stdoutEq !== undefined)
    checks.push({
      ok: r.stdout === c.expect.stdoutEq,
      msg: `stdout exact match (got "${r.stdout.slice(0, 80)}")`,
    });
  if (c.expect.stdoutIncludes !== undefined)
    checks.push({
      ok: r.stdout.includes(c.expect.stdoutIncludes),
      msg: `stdout includes "${c.expect.stdoutIncludes}" (got "${r.stdout.slice(0, 120)}")`,
    });
  if (Array.isArray(c.expect.stdoutIncludesAll))
    for (const needle of c.expect.stdoutIncludesAll)
      checks.push({
        ok: r.stdout.includes(needle),
        msg: `stdout includes "${needle}" (got "${r.stdout.slice(0, 200)}")`,
      });
  if (Array.isArray(c.expect.stdoutExcludesAll))
    for (const needle of c.expect.stdoutExcludesAll)
      checks.push({
        ok: !r.stdout.includes(needle),
        msg: `stdout does NOT include "${needle}" (got "${r.stdout.slice(0, 200)}")`,
      });

  const allOk = checks.every((x) => x.ok);
  if (allOk) {
    passed++;
    console.log(`  ✓ ${c.name}`);
  } else {
    failed++;
    console.error(`  ✗ ${c.name}`);
    for (const ch of checks) console.error(`      ${ch.ok ? "ok  " : "fail"}  ${ch.msg}`);
  }
}

// Behavioral tests for the title-fetched happy path. The fake gh
// installed under PATH=<tmp>/bin returns predefined JSON, so the script
// exercises its real summarize() + CC check branch end-to-end. Each
// case asserts the warning (or its absence) for one CC-conformance
// scenario.
const ccCases = [
  // ---- Non-conforming titles → warning expected ----
  {
    name: "title-check: non-CC title 'Migrate plugins' emits Title format ⚠ warning",
    title: "Migrate plugins",
    body: "## Summary\n- thing",
    expect: { stdoutIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: capital 'Feat: x' rejected (CC types are lowercase)",
    title: "Feat: x",
    body: "",
    expect: { stdoutIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'feat: ' (empty subject) rejected",
    title: "feat: ",
    body: "",
    expect: { stdoutIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'feat:foo' (no space after colon) rejected",
    title: "feat:foo",
    body: "",
    expect: { stdoutIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'wip: something' (non-CC type) rejected",
    title: "wip: something",
    body: "",
    expect: { stdoutIncludes: "Title format: ⚠" },
  },

  // ---- Conforming titles → NO warning ----
  {
    name: "title-check: 'feat: a' (minimal 1-char subject) accepted",
    title: "feat: a",
    body: "",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'feat!: breaking change' (breaking, no scope) accepted",
    title: "feat!: breaking change",
    body: "",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'feat(api): foo:bar' (colon in subject) accepted",
    title: "feat(api): foo:bar",
    body: "",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'fix(deep/scope): x' (slash in scope) accepted",
    title: "fix(deep/scope): x",
    body: "",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
  {
    name: "title-check: 'perf: speed up x' (extended CC type) accepted",
    title: "perf: speed up x",
    body: "",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
  // ---- Empty title (gh returned empty) → silently skip the check ----
  {
    name: "title-check: empty title silently skipped (parse hiccup, not violation)",
    title: "",
    body: "## Summary",
    expect: { stdoutNotIncludes: "Title format: ⚠" },
  },
];

for (const c of ccCases) {
  const { env, dir } = makeFakeGh(c.body, c.title);
  cleanupFakeGhDirs.push(dir);
  const r = run(createSuccessPayload("https://github.com/o/r/pull/42"), { env });
  const checks = [];
  // Status 0 because PostToolUse never blocks.
  checks.push({ ok: r.status === 0, msg: `status=${r.status} (want 0)` });
  if (c.expect.stdoutIncludes !== undefined) {
    checks.push({
      ok: r.stdout.includes(c.expect.stdoutIncludes),
      msg: `stdout includes "${c.expect.stdoutIncludes}" (got "${r.stdout.slice(0, 200)}")`,
    });
  }
  if (c.expect.stdoutNotIncludes !== undefined) {
    checks.push({
      ok: !r.stdout.includes(c.expect.stdoutNotIncludes),
      msg: `stdout does NOT include "${c.expect.stdoutNotIncludes}" (got "${r.stdout.slice(0, 200)}")`,
    });
  }
  const allOk = checks.every((x) => x.ok);
  if (allOk) {
    passed++;
    console.log(`  ✓ ${c.name}`);
  } else {
    failed++;
    console.error(`  ✗ ${c.name}`);
    for (const ch of checks) console.error(`      ${ch.ok ? "ok  " : "fail"}  ${ch.msg}`);
  }
}

{
  const body = [
    "## Summary",
    "Cursor payload snapshot.",
    "",
    "## Acceptance Criteria",
    "- [ ] remaining item",
    "- [x] done item",
    "",
    "## Test Plan",
    "- [x] covered",
  ].join("\n");
  const { env, dir } = makeFakeGh(body, "fix(workflow): cursor payload");
  cleanupFakeGhDirs.push(dir);
  const r = run(
    {
      hook_event_name: "PostToolUse",
      tool_input: { command: 'gh pr create --title foo --body "x"' },
      tool_output: JSON.stringify({
        output: "https://github.com/o/r/pull/42\n",
        exitCode: 0,
      }),
    },
    { env },
  );
  const checks = [
    { ok: r.status === 0, msg: `status=${r.status} (want 0)` },
    {
      ok: r.stdout.includes("body snapshot"),
      msg: `stdout includes body snapshot (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: r.stdout.includes("## Summary"),
      msg: `stdout includes ## Summary (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: r.stdout.includes("## Acceptance Criteria"),
      msg: `stdout includes ## Acceptance Criteria (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: r.stdout.includes("## Test Plan"),
      msg: `stdout includes ## Test Plan (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: r.stdout.includes("TODO checkboxes: 1 unchecked, 2 checked"),
      msg: `stdout includes checkbox counts (got "${r.stdout.slice(0, 240)}")`,
    },
    {
      ok: !r.stdout.includes("Title format: ⚠"),
      msg: `stdout does NOT include Title format warning (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: !r.stdout.includes("could not identify"),
      msg: `stdout does NOT include could not identify (got "${r.stdout.slice(0, 200)}")`,
    },
    {
      ok: !r.stdout.includes("fields could not be fetched"),
      msg: `stdout does NOT include fetch-failure fallback (got "${r.stdout.slice(0, 200)}")`,
    },
  ];
  const allOk = checks.every((x) => x.ok);
  if (allOk) {
    passed++;
    console.log(
      "  ✓ Cursor tool_output URL + fake gh: emits real body snapshot",
    );
  } else {
    failed++;
    console.error(
      "  ✗ Cursor tool_output URL + fake gh: emits real body snapshot",
    );
    for (const ch of checks)
      console.error(`      ${ch.ok ? "ok  " : "fail"}  ${ch.msg}`);
  }
}

// Antigravity: the PR URL comes from the `result` string, and the snapshot is
// appended to that result via overwriteResult.
{
  const fake = makeFakeGh("## Summary\n\n- [x] done\n", "feat: antigravity snapshot");
  cleanupFakeGhDirs.push(fake.dir);
  const original =
    "Command exited with code 0.\n\nCommand output:\nhttps://github.com/o/r/pull/4242\r\n";
  const r = run(
    {
      hookEventName: "PostToolUse",
      conversationId: "conv-test",
      toolCall: {
        id: "call_5",
        name: "run_command",
        args: { CommandLine: 'gh pr create --title "feat: x" --body "y"' },
      },
      result: original,
      error: "",
    },
    { env: fake.env },
  );
  let parsed = null;
  try { parsed = JSON.parse(r.stdout); } catch {}
  const out = parsed?.overwriteResult ?? "";
  if (
    r.status === 0 &&
    out.startsWith(original) &&
    out.includes("[pr-create-guard] PR https://github.com/o/r/pull/4242 body snapshot") &&
    out.includes("TODO checkboxes: 0 unchecked, 1 checked")
  ) {
    passed++;
    console.log("  ✓ Antigravity result URL + fake gh: appends snapshot via overwriteResult");
  } else {
    failed++;
    console.error(
      `  ✗ Antigravity result URL + fake gh: appends snapshot via overwriteResult (status=${r.status}, stdout=${JSON.stringify(r.stdout.slice(0, 300))})`,
    );
  }
}

// hooks.json wiring: pr-create-guard.mjs must be registered on the
// shared shell-tool matcher. The script itself recognizes `gh pr create`.
{
  const hooksJsonPath = path.resolve(
    path.dirname(ENTRY),
    "..",
    "hooks",
    "hooks.json",
  );
  const config = JSON.parse(fs.readFileSync(hooksJsonPath, "utf8"));
  const group = (config.hooks?.PostToolUse ?? []).find((entry) =>
    (entry.hooks ?? []).some((hook) =>
      (hook.command ?? "").includes("pr-create-guard.mjs"),
    ),
  );
  const named = new Set((group?.matcher ?? "").split("|").map((part) => part.trim()));
  for (const tool of ["Bash", "Shell", "PowerShell", "run_terminal_command"]) {
    if (named.has(tool)) {
      passed++;
      console.log(`  ✓ hooks.json pr-create-guard matcher includes ${tool}`);
    } else {
      failed++;
      console.error(
        `  ✗ hooks.json pr-create-guard matcher missing ${tool} (found: ${JSON.stringify(group?.matcher)})`,
      );
    }
  }
}

// Cleanup fake-gh tmpdirs
for (const d of cleanupFakeGhDirs) {
  try { fs.rmSync(d, { recursive: true, force: true }); } catch {}
}

// Verify catch-branch fallback when stdin is malformed under Antigravity PLUGIN_ROOT.
{
  const r = spawnSync("node", [ENTRY], {
    input: "not json",
    encoding: "utf8",
    env: hookEnv({ PLUGIN_ROOT: "/tmp/agy-plugin" }),
  });
  if (r.status === 0 && r.stdout === "{}\n" && r.stderr === "") {
    passed++;
    console.log("  ✓ malformed JSON with PLUGIN_ROOT fallback returns empty JSON");
  } else {
    failed++;
    console.error(
      `  ✗ malformed JSON with PLUGIN_ROOT fallback returns empty JSON (status=${r.status}, stdout=${JSON.stringify(r.stdout)}, stderr=${JSON.stringify(r.stderr)})`,
    );
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
