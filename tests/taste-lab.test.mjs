import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

function walkSrc(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSrc(full, out);
    else if (/\.(js|jsx|mjs|ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("baseline and taste comparison routes and modules exist", () => {
  const appSource = fs.readFileSync(path.join(ROOT, "src/App.jsx"), "utf8");
  assert.match(appSource, /#\/baseline/);
  assert.match(appSource, /#\/taste/);
  assert.ok(fs.existsSync(path.join(ROOT, "src/pages/IndexPage.jsx")));
  assert.ok(fs.existsSync(path.join(ROOT, "src/baseline/BaselinePage.jsx")));
  assert.ok(fs.existsSync(path.join(ROOT, "src/taste/TastePage.jsx")));
});

test("runtime source enforces zero dangerous HTML sinks, eval, or client secrets", () => {
  const files = walkSrc(path.join(ROOT, "src"));
  assert.ok(files.length >= 3);
  const forbidden = [
    /dangerouslySetInnerHTML/,
    /\beval\s*\(/,
    /new\s+Function\s*\(/,
    /VITE_[A-Z0-9_]*(KEY|SECRET|TOKEN)/,
    /sk_live_|sk_test_|AIzaSy[A-Za-z0-9_-]{20}|ghp_[A-Za-z0-9]{20}/,
  ];
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    for (const pat of forbidden) {
      assert.equal(pat.test(src), false, `Forbidden pattern ${pat} found in ${path.relative(ROOT, f)}`);
    }
  }
});

test("production dist/ build and security headers are present", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "dist/index.html")), "dist/index.html missing — run npm run build");
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(vercel.git?.deploymentEnabled?.main, false);
  const rule = vercel.headers?.find((h) => h.source === "/(.*)");
  assert.ok(rule);
  const hdrs = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
  assert.equal(hdrs["X-Frame-Options"], "DENY");
  assert.equal(hdrs["X-Content-Type-Options"], "nosniff");
});
