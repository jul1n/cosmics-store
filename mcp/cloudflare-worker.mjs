/**
 * Cosmics Store Remote MCP Server — Cloudflare Worker (Zero-dependency)
 * Deploy in 1 command: `cd mcp && npx wrangler deploy`
 * Exposes GET /health and POST /mcp backed by live GitHub Pages JSON catalogs.
 */

const DEFAULT_STORE_URL = 'https://jul1n.github.io/cosmics-store/data/store.json';
const DEFAULT_HARNESS_URL = 'https://jul1n.github.io/cosmics-store/data/harness.json';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const TOOLS = [
  {
    name: 'list_apps',
    description: 'List and filter open-source webapps from Cosmics Store (and federated peers).',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string' },
        hosting: { type: 'string', enum: ['github_pages', 'shared_hosting', 'vps', 'local'] },
        forkableOnly: { type: 'boolean' },
        query: { type: 'string' },
        includePeers: { type: 'boolean' },
      },
    },
  },
  { name: 'list_federated_stores', description: 'List primary and federated cosmics-store/1.0 peers.', inputSchema: { type: 'object', properties: {} } },
  { name: 'get_app_details', description: 'Get full details for a webapp by appId.', inputSchema: { type: 'object', properties: { appId: { type: 'string' } }, required: ['appId'] } },
  { name: 'get_harness', description: 'Fetch the Cosmics Frugal Web Harness specification.', inputSchema: { type: 'object', properties: {} } },
];

async function fetchJson(url) {
  const res = await fetch(url, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  return res.json();
}

async function loadAll(storeUrl, includePeers) {
  const primary = await fetchJson(storeUrl);
  const stores = [
    {
      id: primary.store.id,
      name: primary.store.name,
      owner: primary.store.owner?.name || 'Cosmics',
      trust: 'verified',
      apps: primary.apps.map((a) => ({ ...a, _storeId: primary.store.id, _storeName: primary.store.name })),
    },
  ];
  if (includePeers && Array.isArray(primary.federation?.peers)) {
    const peers = await Promise.all(
      primary.federation.peers
        .filter((p) => /^https?:\/\//i.test(p.catalogUrl || ''))
        .map(async (p) => {
          try {
            const d = await fetchJson(p.catalogUrl);
            if (!d?.store?.id || !Array.isArray(d.apps)) return null;
            return {
              id: d.store.id,
              name: d.store.name,
              owner: d.store.owner?.name || p.owner || 'Community',
              trust: p.trust || 'community',
              apps: d.apps.map((a) => ({ ...a, _storeId: d.store.id, _storeName: d.store.name })),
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return Response.json({ status: 'ok', service: 'cosmics-store-mcp-worker', protocol: 'cosmics-store/1.0' }, { headers: CORS });
    }

    if (request.method === 'POST' && url.pathname === '/mcp') {
      const storeUrl = env?.COSMICS_STORE_URL || DEFAULT_STORE_URL;
      const harnessUrl = env?.COSMICS_HARNESS_URL || DEFAULT_HARNESS_URL;
      const req = await request.json();
      const { id, method, params } = req;

      if (method === 'initialize') {
        return Response.json(
          { jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'cosmics-store-mcp-worker', version: '0.3.0' } } },
          { headers: CORS }
        );
      }
      if (method === 'tools/list') {
        return Response.json({ jsonrpc: '2.0', id, result: { tools: TOOLS } }, { headers: CORS });
      }
      if (method === 'tools/call') {
        const name = params?.name;
        const args = params?.arguments || {};
        if (name === 'get_harness') {
          const harness = await fetchJson(harnessUrl);
          return Response.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(harness, null, 2) }] } }, { headers: CORS });
        }
        const needPeers = Boolean(args.includePeers) || name === 'list_federated_stores' || name === 'get_app_details';
        const { stores } = await loadAll(storeUrl, needPeers);

        if (name === 'list_federated_stores') {
          const list = stores.map((s) => ({ id: s.id, name: s.name, owner: s.owner, trust: s.trust, appCount: s.apps.length }));
          return Response.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ protocol: 'cosmics-store/1.0', stores: list }, null, 2) }] } }, { headers: CORS });
        }
        if (name === 'list_apps') {
          const q = (args.query || '').toLowerCase();
          const apps = stores.flatMap((s) => s.apps).filter((a) => {
            if (args.category && a.category !== args.category) return false;
            if (args.hosting && !a.hosting?.[args.hosting]?.compatible) return false;
            if (args.forkableOnly && !a.forkable) return false;
            if (q && !`${a.name} ${a.tagline} ${a.description || ''}`.toLowerCase().includes(q)) return false;
            return true;
          });
          return Response.json(
            { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ count: apps.length, apps: apps.map((a) => ({ id: a.id, storeId: a._storeId, name: a.name, liveUrl: a.liveUrl, tagline: a.tagline })) }, null, 2) }] } },
            { headers: CORS }
          );
        }
        if (name === 'get_app_details') {
          const app = stores.flatMap((s) => s.apps).find((a) => a.id === args.appId || `${a._storeId}::${a.id}` === args.appId);
          if (!app) return Response.json({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: `Application introuvable: ${args.appId}` }] } }, { headers: CORS });
          return Response.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(app, null, 2) }] } }, { headers: CORS });
        }
      }
      return Response.json({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unsupported method: ${method}` } }, { headers: CORS });
    }

    return Response.json({ error: 'Not found. Use GET /health or POST /mcp.' }, { status: 404, headers: CORS });
  },
};
