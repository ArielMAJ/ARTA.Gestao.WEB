/**
 * After the build, writes in the page what it may load and who it may talk to. So code
 * that gets in somehow doesn't run, and has nowhere to send what it finds.
 */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const PAGE = new URL("../dist/index.html", import.meta.url);
const api = process.env.EXPO_PUBLIC_API_URL || "http://localhost:5001";
const page = await readFile(PAGE, "utf8");

const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
  ([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`
);
const policy = {
  "default-src": ["'none'"],
  "script-src": ["'self'", ...scripts],
  // React Native Web writes its styles in the page
  "style-src": ["'self'", "'unsafe-inline'"],
  "font-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:"],
  "media-src": ["'self'", "blob:"],
  // `blob:` is what someone just recorded or chose, still in the browser
  "connect-src": ["'self'", "blob:", new URL(api).origin],
  "manifest-src": ["'self'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
};
const content = Object.entries(policy)
  .map(([name, values]) => [name, ...values].join(" "))
  .join("; ");

const start = '<meta charset="utf-8" />';
if (!page.includes(start)) throw new Error("Where is the start of the page?");
const tag = `<meta http-equiv="Content-Security-Policy" content="${content}" />`;
await writeFile(PAGE, page.replace(start, `${start}\n    ${tag}`));
console.log(content);
