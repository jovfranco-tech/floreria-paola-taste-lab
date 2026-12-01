import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");

function getEphemeralPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function extractBuiltAssets(html) {
  const js = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  const css = [
    ...html.matchAll(
      /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>|<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\brel=["']stylesheet["'][^>]*>/gi,
    ),
  ].map((m) => m[1] || m[2]);
  return { js, css };
}

async function waitForHttpReady(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Preview server did not become ready at ${url}: ${lastError?.message || "timeout"}`);
}

function terminateTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

test("dist/ bundle integrity: HTML entry, compiled JS/CSS assets, and route strings exist", () => {
  const indexHtmlPath = path.join(DIST_DIR, "index.html");
  assert.ok(fs.existsSync(indexHtmlPath), "dist/index.html missing — run npm run build first");
  assert.ok(fs.existsSync(path.join(DIST_DIR, "favicon.svg")), "dist/favicon.svg missing");

  const html = fs.readFileSync(indexHtmlPath, "utf8");
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<title>Florería Paola AR — Taste Lab<\/title>/);
  assert.match(html, /<div id="root"><\/div>/);

  const { js, css } = extractBuiltAssets(html);
  assert.ok(js.length >= 1, "Expected at least one compiled JS bundle in dist/index.html");
  assert.ok(css.length >= 1, "Expected at least one compiled CSS bundle in dist/index.html");

  let combinedJs = "";
  for (const relPath of js) {
    const absPath = path.join(DIST_DIR, relPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(absPath), `Referenced JS asset missing on disk: ${relPath}`);
    const content = fs.readFileSync(absPath, "utf8");
    assert.ok(content.length > 1000, `Compiled JS asset unexpectedly small: ${relPath}`);
    combinedJs += content;
  }

  for (const relPath of css) {
    const absPath = path.join(DIST_DIR, relPath.replace(/^\//, ""));
    assert.ok(fs.existsSync(absPath), `Referenced CSS asset missing on disk: ${relPath}`);
    const content = fs.readFileSync(absPath, "utf8");
    assert.ok(content.length > 500, `Compiled CSS asset unexpectedly small: ${relPath}`);
  }

  assert.ok(combinedJs.includes("#/baseline"), "Compiled JS bundle missing #/baseline route");
  assert.ok(combinedJs.includes("#/taste"), "Compiled JS bundle missing #/taste route");
  assert.ok(combinedJs.includes("https://wa.me/525536329416"), "Compiled JS bundle missing primary WhatsApp CTA");
});

test("live vite preview serves HTTP 200 on / and all compiled JS/CSS assets", async () => {
  const port = await getEphemeralPort();
  const baseUrl = `http://127.0.0.1:${port}`;

  const previewArgs = ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"];
  const preview =
    process.platform === "win32"
      ? spawn("cmd.exe", ["/d", "/s", "/c", "npx", ...previewArgs], {
          cwd: ROOT,
          stdio: ["ignore", "pipe", "pipe"],
        })
      : spawn("npx", previewArgs, {
          cwd: ROOT,
          stdio: ["ignore", "pipe", "pipe"],
        });

  try {
    const rootRes = await waitForHttpReady(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const rootType = rootRes.headers.get("content-type") || "";
    assert.match(rootType, /text\/html/i);

    const html = await rootRes.text();
    assert.match(html, /<title>Florería Paola AR — Taste Lab<\/title>/);
    assert.match(html, /<div id="root"><\/div>/);

    const { js, css } = extractBuiltAssets(html);
    assert.ok(js.length >= 1, "Live preview HTML missing compiled JS asset");
    assert.ok(css.length >= 1, "Live preview HTML missing compiled CSS asset");

    for (const assetPath of js) {
      const res = await fetch(new URL(assetPath, baseUrl));
      assert.equal(res.status, 200, `Expected HTTP 200 for JS asset ${assetPath}`);
      assert.match(res.headers.get("content-type") || "", /javascript/i);
      const body = await res.text();
      assert.ok(body.length > 1000, `JS asset body unexpectedly empty: ${assetPath}`);
    }

    for (const assetPath of css) {
      const res = await fetch(new URL(assetPath, baseUrl));
      assert.equal(res.status, 200, `Expected HTTP 200 for CSS asset ${assetPath}`);
      assert.match(res.headers.get("content-type") || "", /text\/css/i);
      const body = await res.text();
      assert.ok(body.length > 500, `CSS asset body unexpectedly empty: ${assetPath}`);
    }

    const faviconRes = await fetch(new URL("/favicon.svg", baseUrl));
    assert.equal(faviconRes.status, 200, "Expected HTTP 200 for /favicon.svg");
  } finally {
    terminateTree(preview);
  }
});
