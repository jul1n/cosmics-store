#!/usr/bin/env node
/**
 * Zero-dependency test & validation suite for Cosmics Store (cosmics-store/1.0).
 * Validates JSON catalogs, asset references, and the stdio MCP server.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function loadJson(rel) {
  return JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8'));
}

function assertHttpUrl(url, label) {
  assert.equal(typeof url, 'string', `${label} must be a string`);
  const parsed = new URL(url);
  assert.ok(parsed.protocol === 'https:' || parsed.protocol === 'http:', `${label} must be http(s): ${url}`);
}

function validateCatalogFile(relPath, checkLocalAssets = true) {
  const data = loadJson(relPath);
  assert.equal(data.protocolVersion, 'cosmics-store/1.0', `${relPath}: invalid protocolVersion`);
  assert.ok(data.store?.id && /^[a-z0-9-]+$/.test(data.store.id), `${relPath}: invalid store.id`);
  assert.ok(data.store?.name && data.store.name.length >= 2, `${relPath}: invalid store.name`);
  assert.ok(Array.isArray(data.categories) && data.categories.length > 0, `${relPath}: missing categories`);
  assert.ok(Array.isArray(data.apps) && data.apps.length > 0, `${relPath}: missing apps`);

  const ids = new Set();
  for (const app of data.apps) {
    assert.ok(app.id && !ids.has(app.id), `${relPath}: duplicate or missing app.id (${app.id})`);
    ids.add(app.id);
    assert.ok(app.name, `${relPath}: missing name for ${app.id}`);
    assert.ok(app.tagline, `${relPath}: missing tagline for ${app.id}`);
    assertHttpUrl(app.liveUrl, `${relPath}:${app.id}.liveUrl`);
    if (app.repoUrl) assertHttpUrl(app.repoUrl, `${relPath}:${app.id}.repoUrl`);
    if (app.tour3dUrl) assertHttpUrl(app.tour3dUrl, `${relPath}:${app.id}.tour3dUrl`);
    assert.ok(app.devices?.pc && app.devices?.mobile, `${relPath}:${app.id} missing devices.pc/mobile`);
    for (const target of ['github_pages', 'shared_hosting', 'vps', 'local']) {
      assert.ok(app.hosting?.[target], `${relPath}:${app.id} missing hosting.${target}`);
    }
    assert.ok(app.harness?.footprint && typeof app.harness?.estimatedSizeKb === 'number', `${relPath}:${app.id} missing harness metrics`);

    if (checkLocalAssets) {
      const catalogDir = dirname(resolve(ROOT, relPath));
      if (app.iconUrl && !/^https?:\/\//i.test(app.iconUrl)) {
        const iconAbs = resolve(catalogDir, app.iconUrl);
        assert.ok(existsSync(iconAbs), `${relPath}:${app.id} missing icon file ${app.iconUrl}`);
      }
      if (app.screenshots?.pc && !/^https?:\/\//i.test(app.screenshots.pc)) {
        assert.ok(existsSync(resolve(catalogDir, app.screenshots.pc)), `${relPath}:${app.id} missing PC screenshot`);
      }
      if (app.screenshots?.mobile && !/^https?:\/\//i.test(app.screenshots.mobile)) {
        assert.ok(existsSync(resolve(catalogDir, app.screenshots.mobile)), `${relPath}:${app.id} missing Mobile screenshot`);
      }
    }
  }
  return data;
}

async function testMcpServer() {
  const serverPath = resolve(ROOT, 'mcp/server.mjs');
  const child = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'pipe'] });

  const responses = new Map();
  let buffer = '';
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let nl;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) {
        const msg = JSON.parse(line);
        responses.set(msg.id, msg);
      }
    }
  });

  const rpc = (id, method, params = {}) =>
    new Promise((res, rej) => {
      const timer = setTimeout(() => rej(new Error(`MCP timeout for ${method}`)), 5000);
      const check = setInterval(() => {
        if (responses.has(id)) {
          clearInterval(check);
          clearTimeout(timer);
          res(responses.get(id));
        }
      }, 20);
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });

  try {
    const init = await rpc(1, 'initialize', {});
    assert.equal(init.result?.serverInfo?.name, 'cosmics-store-mcp');

    const listed = await rpc(2, 'tools/call', { name: 'list_apps', arguments: { includePeers: true } });
    const listData = JSON.parse(listed.result.content[0].text);
    assert.ok(listData.count >= 16, `Expected >=16 federated apps, got ${listData.count}`);

    const peerApp = listData.apps.find((a) => a.storeId !== 'cosmics-jul1n');
    assert.ok(peerApp, 'Expected at least one federated peer app');

    const peerDetails = await rpc(3, 'tools/call', {
      name: 'get_app_details',
      arguments: { appId: peerApp.id },
    });
    assert.ok(!peerDetails.result.isError, 'get_app_details should find federated peer apps');
    const detailObj = JSON.parse(peerDetails.result.content[0].text);
    assert.equal(detailObj.id, peerApp.id);

    const storesRes = await rpc(4, 'tools/call', { name: 'list_federated_stores', arguments: {} });
    const storesObj = JSON.parse(storesRes.result.content[0].text);
    assert.ok(storesObj.stores.length >= 2, 'Expected primary + peer store');
  } finally {
    child.kill();
  }
}

async function testHttpMcpServer() {
  const httpServerPath = resolve(ROOT, 'mcp/http-server.mjs');
  const port = 3400 + Math.floor(Math.random() * 500);
  const child = spawn(process.execPath, [httpServerPath], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    // Wait up to 3s for server listening
    let ready = false;
    for (let i = 0; i < 30; i++) {
      try {
        const h = await fetch(`http://127.0.0.1:${port}/health`);
        if (h.ok) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(ready, 'MCP HTTP server did not start on /health');

    const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'list_apps', arguments: { includePeers: false } },
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    const payload = JSON.parse(body.result.content[0].text);
    assert.ok(payload.count >= 14, `Expected >=14 apps from HTTP MCP, got ${payload.count}`);
  } finally {
    child.kill();
  }
}

async function main() {
  const primary = validateCatalogFile('data/store.json', true);
  const peer = validateCatalogFile('data/peer-demo-store.json', false);
  const harness = loadJson('data/harness.json');
  assert.ok(harness.version && Array.isArray(harness.pillars) && harness.pillars.length >= 4, 'Invalid harness.json');
  const wellKnown = loadJson('.well-known/cosmics-store.json');
  assert.equal(wellKnown.protocolVersion, 'cosmics-store/1.0', 'Invalid .well-known/cosmics-store.json');

  // Verify v3.0 static assets & helpers exist
  for (const reqFile of ['assets/badge-cosmics-store.svg', 'docs/architecture.svg', 'docs/pwa-install-snippet.js']) {
    assert.ok(existsSync(resolve(ROOT, reqFile)), `Missing required asset: ${reqFile}`);
  }

  await testMcpServer();
  await testHttpMcpServer();

  console.log(
    `OK: ${primary.apps.length} primary apps, ${peer.apps.length} peer demo apps, harness v${harness.version}, stdio & HTTP MCP verified.`
  );
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
