#!/usr/bin/env node
// npm run ship — verify locally, then publish.
//   1. production build (npm run build)
//   2. Sites worker tests (npm run test:sites)
//   3. refuse to continue with uncommitted changes
//   4. push the current commit to origin/main (fast-forward only) and to the
//      current branch. Vercel is connected to origin and deploys main to
//      production automatically.
import { execSync } from "node:child_process";

const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", ...opts });
const out = (cmd) => execSync(cmd, { encoding: "utf8" }).trim();
const step = (msg) => console.log(`\n▶ ${msg}`);

try {
  step("Building");
  run("npm run build");
  step("Testing");
  run("npm run test:sites");

  step("Checking for uncommitted changes");
  const dirty = out("git status --porcelain");
  if (dirty) {
    console.error("\n✖ Uncommitted changes. Commit them first, then run npm run ship again:\n" + dirty);
    process.exit(1);
  }

  const branch = out("git rev-parse --abbrev-ref HEAD");
  const remote = out("git remote get-url origin");
  step(`Pushing ${out("git rev-parse --short HEAD")} to ${remote} (main${branch !== "main" ? ` and ${branch}` : ""})`);
  run("git push origin HEAD:main"); // fast-forward only; never forced
  if (branch !== "main") run(`git push origin ${branch}`);
  console.log("\n✔ Pushed. Vercel deploys main to https://chinstrap-prototype.vercel.app in about a minute.");
} catch (e) {
  console.error(`\n✖ Ship stopped: ${e.message.split("\n")[0]}`);
  process.exit(1);
}
