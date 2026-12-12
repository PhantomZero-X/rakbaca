import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SKIP = new Set(["node_modules", ".next", ".qa", ".git"]);
const PATTERNS = [
  /sk-[A-Za-z0-9]{20,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(api[_-]?key|client[_-]?secret|password)\s*[:=]\s*["'][^"']{8,}["']/i,
];

let hits = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx|js|mjs|json|md|css|html|yml|yaml|env.*)$/.test(name)) {
      const text = readFileSync(path, "utf8");
      for (const pattern of PATTERNS) {
        if (pattern.test(text)) {
          console.error(`SECRET-LIKE MATCH: ${path} (${pattern})`);
          hits++;
        }
      }
    }
  }
}
walk(process.cwd());
if (hits) process.exit(1);
console.log("secret scan clean");
