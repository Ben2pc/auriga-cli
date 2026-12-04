import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";

import matter from "gray-matter";

const repoRoot = path.resolve(new URL(".", import.meta.url).pathname, "..", "..");

const SKILL_DIR = "plugins/auriga-workflow/skills/docent";

function read(rel: string): string {
  return fs.readFileSync(path.join(repoRoot, rel), "utf-8");
}

function listFilesRecursive(rel: string): string[] {
  const abs = path.join(repoRoot, rel);
  if (!fs.existsSync(abs)) return [];
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(full);
    }
  };
  walk(abs);
  return out;
}

describe("docent skill", () => {
  // Explicit-invocation-only is a machine-readable frontmatter contract.
  test("SKILL.md exists with valid frontmatter and explicit-only invocation", () => {
    const raw = read(`${SKILL_DIR}/SKILL.md`);
    const parsed = matter(raw);
    assert.equal(parsed.data.name, "docent", "frontmatter name must be docent");
    assert.equal(
      parsed.data["disable-model-invocation"],
      true,
      "docent must be explicit-invocation only (disable-model-invocation: true)",
    );
  });

  // Dual-agent portability conventions.
  test("skill files follow agent-portability conventions", () => {
    const files = listFilesRecursive(SKILL_DIR).filter((f) => f.endsWith(".md"));
    assert.ok(files.length > 0, "docent skill files must exist");
    for (const file of files) {
      const text = fs.readFileSync(file, "utf-8");
      const rel = path.relative(repoRoot, file);
      if (text.includes("AskUserQuestion")) {
        assert.ok(
          text.includes("request_user_input"),
          `${rel}: Claude-only tool names must be paired with the Codex equivalent`,
        );
      }
      assert.ok(
        !text.includes(".claude/skills"),
        `${rel}: plugin assets must not depend on .claude/ symlinked paths`,
      );
    }
  });
});

describe("docent distribution", () => {
  test("claude and codex plugin manifests share one summary", () => {
    const claude = JSON.parse(read("plugins/auriga-workflow/.claude-plugin/plugin.json"));
    const codex = JSON.parse(read("plugins/auriga-workflow/.codex-plugin/plugin.json"));
    assert.equal(
      codex.description,
      claude.description,
      "claude and codex plugin manifests must carry the same summary",
    );
  });

  test("marketplace entry summary stays synchronized with the plugin manifest", () => {
    const claudeMarketplace = JSON.parse(read(".claude-plugin/marketplace.json"));
    const claudeEntry = (
      claudeMarketplace.plugins as Array<{ name: string; description: string }>
    ).find((p) => p.name === "auriga-workflow");
    assert.ok(claudeEntry, ".claude-plugin/marketplace.json must list auriga-workflow");
    const claudeManifest = JSON.parse(
      read("plugins/auriga-workflow/.claude-plugin/plugin.json"),
    );
    assert.equal(
      claudeEntry!.description,
      claudeManifest.description,
      "marketplace and plugin manifest summaries must stay synchronized",
    );
  });
});
