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

test("baseline and taste comparison routes and modules exist with hashchange listener", () => {
  const appSource = fs.readFileSync(path.join(ROOT, "src/App.jsx"), "utf8");
  assert.match(appSource, /#\/baseline/);
  assert.match(appSource, /#\/taste/);
  assert.match(appSource, /addEventListener\(\s*['"]hashchange['"]/);
  assert.match(appSource, /removeEventListener\(\s*['"]hashchange['"]/);
  assert.match(appSource, /window\.scrollTo\(\s*0\s*,\s*0\s*\)/);
  assert.ok(fs.existsSync(path.join(ROOT, "src/pages/IndexPage.jsx")));
  assert.ok(fs.existsSync(path.join(ROOT, "src/baseline/BaselinePage.jsx")));
  assert.ok(fs.existsSync(path.join(ROOT, "src/taste/TastePage.jsx")));
});

test("runtime source enforces zero dangerous HTML sinks, eval, or client secrets", () => {
  const files = walkSrc(path.join(ROOT, "src"));
  assert.ok(files.length >= 5, `Expected at least 5 source modules, got ${files.length}`);
  const forbidden = [
    /dangerouslySetInnerHTML/,
    /\.innerHTML\s*=/,
    /\.outerHTML\s*=/,
    /document\.write\s*\(/,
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

test("every target=_blank anchor enforces rel=noopener noreferrer", () => {
  const files = walkSrc(path.join(ROOT, "src"));
  const blankAnchorPattern = /<a\b[^>]*target=["']_blank["'][^>]*>/gs;
  let totalBlankLinks = 0;

  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    const matches = src.match(blankAnchorPattern) || [];
    for (const tag of matches) {
      totalBlankLinks += 1;
      assert.match(
        tag,
        /rel=["'][^"']*\bnoopener\b[^"']*\bnoreferrer\b[^"']*["']/,
        `Anchor with target="_blank" missing rel="noopener noreferrer" in ${path.relative(ROOT, f)}: ${tag}`,
      );
    }
  }

  assert.ok(totalBlankLinks >= 20, `Expected at least 20 external _blank links, found ${totalBlankLinks}`);
});

test("vercel.json enforces git deployment gate and all 5 HTTP security headers", () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(vercel.framework, "vite");
  assert.equal(vercel.outputDirectory, "dist");
  assert.equal(vercel.git?.deploymentEnabled?.main, false);
  assert.equal(vercel.git?.deploymentEnabled?.["feat/sprint-002-tests-and-security"], false);

  const rule = vercel.headers?.find((h) => h.source === "/(.*)");
  assert.ok(rule, "Missing /(.*) header rule in vercel.json");
  const hdrs = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));

  assert.equal(hdrs["X-Content-Type-Options"], "nosniff");
  assert.equal(hdrs["X-Frame-Options"], "DENY");
  assert.equal(hdrs["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(hdrs["Permissions-Policy"], "camera=(), microphone=(), geolocation=()");
  assert.equal(hdrs["Cross-Origin-Opener-Policy"], "same-origin");
});

test("static-only boundary and security assurance documentation are aligned", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const prodDeps = Object.keys(pkg.dependencies || {});
  assert.deepEqual(prodDeps.sort(), ["react", "react-dom"]);
  assert.equal(typeof pkg.scripts?.lint, "string");
  assert.equal(typeof pkg.scripts?.build, "string");
  assert.equal(typeof pkg.scripts?.test, "string");
  assert.equal(typeof pkg.scripts?.["verify:prod-parity"], "string");

  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const securityMd = fs.readFileSync(path.join(ROOT, "SECURITY.md"), "utf8");
  const assurancePath = path.join(ROOT, "docs/SECURITY_BOUNDARY_ASSURANCE.md");
  assert.ok(fs.existsSync(assurancePath), "docs/SECURITY_BOUNDARY_ASSURANCE.md missing");
  const assurance = fs.readFileSync(assurancePath, "utf8");

  assert.match(readme, /public design laboratory/i);
  assert.match(readme, /does not process orders, payments, accounts, or customer data/i);
  assert.match(securityMd, /static front-end design experiment/i);
  assert.match(assurance, /#\/baseline/);
  assert.match(assurance, /#\/taste/);
  assert.match(assurance, /Cross-Origin-Opener-Policy/);
  assert.match(assurance, /WhatsApp/i);
  assert.match(assurance, /Zero orders/i);
  assert.match(assurance, /Zero payments/i);
  assert.match(assurance, /Zero accounts/i);
});
