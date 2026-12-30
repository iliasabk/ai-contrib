import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

test("check . from a subdirectory finds the worktree policy, but not a parent repo's", (t) => {
  const repo = mkdtempSync(join(tmpdir(), "ai-contrib-local-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q", repo]);
  mkdirSync(join(repo, ".github"));
  writeFileSync(join(repo, ".github/ai-contrib.yml"),
    "version: 1\nstance: forbidden\npolicy_url: https://example.org/policy\n");
  const nested = join(repo, "src", "tools");
  mkdirSync(nested, { recursive: true });

  function check(cwd) {
    const { status, stdout } = spawnSync(process.execPath,
      [cli, "check", ".", "--offline", "--json"], { cwd, encoding: "utf8" });
    const result = JSON.parse(stdout);
    return [status, result.verdict, result.origin.kind];
  }

  assert.deepEqual(check(repo), [4, "forbidden", "repo-file"]);
  assert.deepEqual(check(nested), check(repo));
  execFileSync("git", ["init", "-q", nested]);
  assert.deepEqual(check(nested), [5, "unknown", "none"]);
});
