// Shared host-protocol detection and I/O helpers for git lifecycle hooks.
//
// Claude Code, Codex, Cursor, and Grok share exit-code / stderr blocking and
// hookSpecificOutput context injection. Antigravity uses distinct payload
// fields (`workspacePaths`, `toolCall`, `artifactDirectoryPath`, `conversationId`)
// and expects `{"decision":"ask"}` on PreToolUse non-blocking exits (handing
// the command back to the host's permission policy — desktop rejects `{}` and
// `"allow"` bypasses default prompts), `{"decision":"deny","reason":...}` on
// PreToolUse block, and `{}` on PostToolUse no-op, all with exit code 0.
// Its PostToolUse payload carries the tool output as a `result` string and
// has no additionalContext; returning `overwriteResult` replaces the output
// the model sees, so context is appended to the original `result`.

export function isAntigravity(data, env = process.env) {
  if (data?.tool_input != null || data?.toolInput != null) {
    return false;
  }
  if (data && typeof data === "object") {
    return (
      Array.isArray(data.workspacePaths) ||
      typeof data.artifactDirectoryPath === "string" ||
      typeof data.conversationId === "string" ||
      (typeof data.toolCall === "object" &&
        data.toolCall !== null &&
        !Array.isArray(data.toolCall) &&
        typeof data.toolCall.name === "string")
    );
  }
  if (data == null) {
    return Boolean(env?.PLUGIN_ROOT && !env?.CLAUDE_PLUGIN_ROOT);
  }
  return false;
}

export function extractShellCommand(data) {
  const cmd =
    data?.tool_input?.command ??
    data?.toolInput?.command ??
    data?.toolCall?.args?.CommandLine;
  return typeof cmd === "string" ? cmd : null;
}

export function allowPreToolUse(antigravity) {
  if (antigravity) {
    process.stdout.write('{"decision":"ask"}\n');
  }
  process.exitCode = 0;
}

export function blockPreToolUse(antigravity, prefix, reason) {
  if (antigravity) {
    process.stdout.write(
      JSON.stringify({ decision: "deny", reason: `${prefix}: ${reason}` }) +
        "\n",
    );
    process.exitCode = 0;
    return;
  }
  process.stderr.write(`${prefix}: ${reason}\n`);
  process.exitCode = 2;
}

export function injectPreToolUse(antigravity, message) {
  if (antigravity) {
    // Antigravity PreToolUse does not support additionalContext injection;
    // return `{"decision":"ask"}` so the host evaluates its permission policy
    // without rejecting `{}` or bypassing prompts with `"allow"`.
    process.stdout.write('{"decision":"ask"}\n');
    process.exitCode = 0;
    return;
  }
  const out = {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      additionalContext: message,
    },
  };
  process.stdout.write(JSON.stringify(out));
  process.exitCode = 0;
}

// Antigravity can only carry PostToolUse context by rewriting the tool
// output. Skip when the original `result` is missing (the rewrite would
// erase the output) or the tool failed (the note would bury the error).
export function canInjectPostToolUse(data, antigravity) {
  if (!antigravity) return true;
  if (typeof data?.result !== "string") return false;
  return !(typeof data?.error === "string" && data.error.trim() !== "");
}

export function injectPostToolUse(data, antigravity, message) {
  if (antigravity) {
    if (!canInjectPostToolUse(data, antigravity)) return noopPostToolUse();
    process.stdout.write(
      JSON.stringify({ overwriteResult: `${data.result}\n\n${message}` }) + "\n",
    );
    process.exitCode = 0;
    return;
  }
  const out = {
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: message,
    },
  };
  process.stdout.write(JSON.stringify(out));
  process.exitCode = 0;
}

export function noopPostToolUse() {
  process.stdout.write("{}\n");
  process.exitCode = 0;
}
