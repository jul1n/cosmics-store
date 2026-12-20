#!/usr/bin/env node
/**
 * Cosmics Store Remote MCP Server (Streamable HTTP JSON-RPC 2.0, Zero-dependency Node.js)
 * Ready for Oracle VPS or any Node 20+ host:
 *   PORT=3333 node mcp/http-server.mjs
 *
 * Endpoints:
 *   GET  /health  -> { status: "ok", protocol: "cosmics-store/1.0" }
 *   POST /mcp     -> JSON-RPC 2.0 MCP endpoint (initialize, tools/list, tools/call, resources/list, resources/read)
 */

import http from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3333);
const HOST = process.env.HOST || '127.0.0.1';
const STORE_PATH = process.env.COSMICS_STORE_PATH || resolve(__dirname, '../data/store.json');
const HARNESS_PATH = process.env.COSMICS_HARNESS_PATH || resolve(__dirname, '../data/harness.json');

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

async function fetchRemotePeer(catalogUrl) {
  const parsed = new URL(catalogUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const res = await fetch(parsed.href, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.store?.id && Array.isArray(data.apps) ? data : null;
}

async function loadStoreWithPeers(includePeers = false) {
  const primary = loadJson(STORE_PATH);
  const stores = [
    {
      id: primary.store.id,
      name: primary.store.name,
      owner: primary.store.owner?.name || 'Cosmics',
      trust: 'verified',
      protocolVersion: primary.protocolVersion || 'cosmics-store/1.0',
      apps: primary.apps.map((a) => ({ ...a, _storeId: primary.store.id, _storeName: primary.store.name })),
    },
  ];
  if (includePeers && Array.isArray(primary.federation?.peers)) {
    const peers = await Promise.all(
      primary.federation.peers.map(async (peer) => {
        try {
          const data = /^https?:\/\//i.test(peer.catalogUrl)
            ? await fetchRemotePeer(peer.catalogUrl)
            : loadJson(resolve(dirname(STORE_PATH), '..', peer.catalogUrl.replace(/^\.\//, '')));
          if (!data?.store?.id || !Array.isArray(data.apps)) return null;
          return {
            id: data.store.id,
            name: data.store.name,
            owner: data.store.owner?.name || peer.owner || 'Communauté',
            trust: peer.trust || 'community',
            protocolVersion: data.protocolVersion || 'cosmics-store/1.0',
            apps: data.apps.map((a) => ({ ...a, _storeId: data.store.id, _storeName: data.store.name })),
          };
        } catch {
          return null;
        }
      })
    );
    stores.push(...peers.filter(Boolean));
  }
  return { primary, stores };
}

const TOOLS = [
  {
    name: 'list_apps',
    description: 'Lister et filtrer les webapps du Cosmics Store (et ses stores fédérés).',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        hosting: { type: 'string', enum: ['github_pages', 'shared_hosting', 'vps', 'local'] },
        forkableOnly: { type: 'boolean' },
        maxSizeKb: { type: 'number' },
        query: { type: 'string' },
        includePeers: { type: 'boolean' },
      },
    },
  },
  { name: 'list_federated_stores', description: 'Lister le store principal et les stores pairs fédérés.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_app_details', description: 'Obtenir la fiche complète d’une webapp (locale ou fédérée).', inputSchema: { type: 'object', properties: { appId: { type: 'string' } }, required: ['appId'] } },
  { name: 'get_harness', description: 'Récupérer le harnais de développement frugal partagé.', inputSchema: { type: 'object', properties: {} } },
];

const RESOURCES = [
  { uri: 'cosmics://store/catalog', name: 'Cosmics Store Catalog', mimeType: 'application/json' },
  { uri: 'cosmics://store/harness', name: 'Cosmics Frugal Web Harness', mimeType: 'application/json' },
];

async function handleRpc(req) {
  const { id, method, params } = req;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'cosmics-store-mcp-http', version: '0.3.0' },
      },
    };
  }
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: RESOURCES } };
  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri === 'cosmics://store/catalog') {
      return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: readFileSync(STORE_PATH, 'utf8') }] } };
    }
    if (uri === 'cosmics://store/harness') {
      return { jsonrpc: '2.0', id, result: { contents: [{ uri, mimeType: 'application/json', text: readFileSync(HARNESS_PATH, 'utf8') }] } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32602, message: `Ressource inconnue: ${uri}` } };
  }
  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments || {};
    const needPeers = Boolean(args.includePeers) || name === 'list_federated_stores' || name === 'get_app_details';
    const { stores } = await loadStoreWithPeers(needPeers);

    if (name === 'list_federated_stores') {
      const list = stores.map((s) => ({ id: s.id, name: s.name, owner: s.owner, trust: s.trust, appCount: s.apps.length }));
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ protocol: 'cosmics-store/1.0', stores: list }, null, 2) }] } };
    }
    if (name === 'list_apps') {
      const q = (args.query || '').toLowerCase();
      const apps = stores.flatMap((s) => s.apps).filter((app) => {
        if (args.category && app.category !== args.category) return false;
        if (args.hosting && !app.hosting?.[args.hosting]?.compatible) return false;
        if (args.forkableOnly && !app.forkable) return false;
        if (typeof args.maxSizeKb === 'number' && app.harness.estimatedSizeKb > args.maxSizeKb) return false;
        if (q && !`${app.name} ${app.tagline} ${app.description || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ count: apps.length, apps: apps.map((a) => ({ id: a.id, storeId: a._storeId, name: a.name, liveUrl: a.liveUrl, repoUrl: a.repoUrl, tagline: a.tagline })) }, null, 2) }] } };
    }
    if (name === 'get_app_details') {
      const app = stores.flatMap((s) => s.apps).find((a) => a.id === args.appId || `${a._storeId}::${a.id}` === args.appId);
      if (!app) return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `Application introuvable: ${args.appId}` }] } };
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(app, null, 2) }] } };
    }
    if (name === 'get_harness') {
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(loadJson(HARNESS_PATH), null, 2) }] } };
    }
    return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `Outil inconnu: ${name}` }] } };
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Méthode non supportée: ${method}` } };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { ...CORS, 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', service: 'cosmics-store-mcp-http', protocol: 'cosmics-store/1.0' }));
  }
  if (req.method === 'POST' && req.url === '/mcp') {
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
      total += chunk.length;
      if (total > 262144) {
        res.writeHead(413, { ...CORS, 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Payload too large' }));
      }
      chunks.push(chunk);
    }
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const result = await handleRpc(body);
      res.writeHead(200, { ...CORS, 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(400, { ...CORS, 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } }));
    }
  }
  res.writeHead(404, { ...CORS, 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found. Use GET /health or POST /mcp.' }));
});

server.listen(PORT, HOST, () => {
  console.log(`Cosmics Store MCP HTTP listening on http://${HOST}:${PORT}/mcp`);
});
