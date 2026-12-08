#!/usr/bin/env node
/**
 * Fails if any git-tracked file looks like it contains a secret.
 *
 * Runs in CI and in `npm run check`. Matches are reported by file and line
 * only; the secret itself is never printed.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const RULES = [
  {
    name: "JWT-like token (e.g. TMDB read access token)",
    pattern: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  },
  {
    name: "Non-empty value for a secret env var",
    pattern: /^\s*(?:export\s+)?[A-Z0-9_]*(?:TOKEN|SECRET|API_KEY|PASSWORD)[A-Z0-9_]*\s*=\s*\S+/,
  },
];

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean)
  .filter((file) => !/\.(ico|png|jpe?g|gif|webp|avif|woff2?)$/i.test(file) && file !== "package-lock.json");

const findings = [];

for (const file of files) {
  let content;
  try {
    content = readFileSync(file, "utf8");
  } catch {
    continue; // deleted in the working tree
  }
  content.split(/\r?\n/).forEach((line, index) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) findings.push(`${file}:${index + 1}  ${rule.name}`);
    }
  });
}

if (findings.length > 0) {
  console.error("Possible secrets found in tracked files:\n");
  for (const finding of findings) console.error(`  ${finding}`);
  console.error("\nKeep secrets in .env.local (git-ignored). .env.example must only hold empty placeholders.");
  process.exit(1);
}

console.log(`No secrets found in ${files.length} tracked files.`);
