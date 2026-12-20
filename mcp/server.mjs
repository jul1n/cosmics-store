#!/usr/bin/env node
/**
 * Cosmics Store MCP Server (Zero-dependency, JSON-RPC 2.0 over stdio)
 * Exposes the open-source webapp catalog, hosting compatibility matrix,
 * PC/Mobile metadata, and shared frugal development harness to LLMs.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STORE_PATH = process.env.COSMICS_STORE_PATH || resolve(__dirname, '../data/store.json');
const HARNESS_PATH = process.env.COSMICS_HARNESS_PATH || resolve(__dirname, '../data/harness.json');

function loadJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

async function fetchRemotePeer(catalogUrl) {
  const parsed = new URL(catalogUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const res = await fetch(parsed.href, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!data?.store?.id || !data?.store?.name || !Array.isArray(data.apps)) return null;
  return data;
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
    const peerPromises = primary.federation.peers.map(async (peer) => {
      if (!peer.catalogUrl) return null;
      try {
        let peerData = null;
        if (/^https?:\/\//i.test(peer.catalogUrl)) {
          peerData = await fetchRemotePeer(peer.catalogUrl);
        } else {
          const peerPath = resolve(dirname(STORE_PATH), '..', peer.catalogUrl.replace(/^\.\//, ''));
          peerData = loadJson(peerPath);
        }
        if (!peerData?.store?.id || !Array.isArray(peerData.apps)) return null;
        return {
          id: peerData.store.id,
          name: peerData.store.name,
          owner: peerData.store.owner?.name || peer.owner || 'Communauté',
          trust: peer.trust || 'community',
          protocolVersion: peerData.protocolVersion || 'cosmics-store/1.0',
          apps: peerData.apps.map((a) => ({ ...a, _storeId: peerData.store.id, _storeName: peerData.store.name })),
        };
      } catch {
        return null;
      }
    });
    const resolvedPeers = (await Promise.all(peerPromises)).filter(Boolean);
    stores.push(...resolvedPeers);
  }
  return { primary, stores };
}

const TOOLS = [
  {
    name: 'list_apps',
    description:
      'Lister et filtrer les webapps du Cosmics Store par catégorie, compatibilité hébergement (github_pages, shared_hosting, vps, local), caractère forkable, taille maximale (Ko) ou recherche texte.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'ID de catégorie (outils, jeux, audio, territoire, sante)' },
        hosting: {
          type: 'string',
          enum: ['github_pages', 'shared_hosting', 'vps', 'local'],
          description: 'Filtrer sur une cible d’hébergement compatible',
        },
        forkableOnly: { type: 'boolean', description: 'Uniquement les projets open-source forkables' },
        maxSizeKb: { type: 'number', description: 'Taille estimée maximale en Ko' },
        query: { type: 'string', description: 'Mot-clé libre (nom, techno, usage)' },
        includePeers: { type: 'boolean', description: 'Inclure les applications des stores fédérés déclarés dans federation.peers' },
      },
    },
  },
  {
    name: 'list_federated_stores',
    description:
      'Lister le store principal et les stores pairs fédérés (protocole cosmics-store/1.0) avec leur niveau de confiance et nombre d’apps.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_app_details',
    description:
      'Obtenir la fiche complète d’une webapp (aperçus PC & Mobile, compatibilité hébergement, métriques harnais, liens GitHub et pistes de contribution).',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string', description: 'Identifiant de l’application (ex: slideslim, geodam, bloqueur)' },
      },
      required: ['appId'],
    },
  },
  {
    name: 'get_harness',
    description:
      'Récupérer le harnais de développement frugal partagé (empreinte, vitesse, dépendances, sécurité, cibles d’hébergement).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'scaffold_app_entry',
    description:
      'Générer un squelette JSON prêt à ajouter dans data/store.json pour référencer une nouvelle webapp dans son propre store.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        tagline: { type: 'string' },
        category: { type: 'string' },
        liveUrl: { type: 'string' },
        repoUrl: { type: 'string' },
      },
      required: ['id', 'name', 'tagline', 'liveUrl', 'repoUrl'],
    },
  },
];

const RESOURCES = [
  {
    uri: 'cosmics://store/catalog',
    name: 'Cosmics Store Catalog (store.json)',
    mimeType: 'application/json',
    description: 'Catalogue complet des webapps open-source avec compatibilités PC/Mobile et hébergement.',
  },
  {
    uri: 'cosmics://store/harness',
    name: 'Cosmics Frugal Web Harness (harness.json)',
    mimeType: 'application/json',
    description: 'Standards partagés d’empreinte, performance, dépendances et sécurité.',
  },
];

async function handleToolCall(name, args = {}) {
  const needPeers = Boolean(args.includePeers) || name === 'list_federated_stores' || name === 'get_app_details';
  const { stores } = await loadStoreWithPeers(needPeers);

  if (name === 'list_federated_stores') {
    const all = stores.map((s) => ({
      id: s.id,
      name: s.name,
      owner: s.owner,
      trust: s.trust,
      protocolVersion: s.protocolVersion,
      appCount: s.apps.length,
    }));
    return { content: [{ type: 'text', text: JSON.stringify({ protocol: 'cosmics-store/1.0', stores: all }, null, 2) }] };
  }

  if (name === 'list_apps') {
    const q = (args.query || '').toLowerCase();
    const allApps = stores.flatMap((s) => s.apps);
    const filtered = allApps.filter((app) => {
      if (args.category && app.category !== args.category) return false;
      if (args.hosting && !app.hosting?.[args.hosting]?.compatible) return false;
      if (args.forkableOnly && !app.forkable) return false;
      if (typeof args.maxSizeKb === 'number' && app.harness.estimatedSizeKb > args.maxSizeKb) return false;
      if (q) {
        const hay = `${app.name} ${app.tagline} ${app.description} ${app.stack.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const summary = filtered.map((a) => ({
      id: a.id,
      storeId: a._storeId,
      storeName: a._storeName,
      name: a.name,
      category: a.category,
      tagline: a.tagline,
      liveUrl: a.liveUrl,
      repoUrl: a.repoUrl,
      forkable: a.forkable,
      pcRating: a.devices.pc.rating,
      mobileRating: a.devices.mobile.rating,
      estimatedSizeKb: a.harness.estimatedSizeKb,
      measuredPcKb: a.harness.measured?.pcTransferredKb ?? null,
      screenshots: a.screenshots || null,
      compatibleHosting: Object.entries(a.hosting)
        .filter(([, v]) => v.compatible)
        .map(([k]) => k),
    }));

    return { content: [{ type: 'text', text: JSON.stringify({ count: summary.length, apps: summary }, null, 2) }] };
  }

  if (name === 'get_app_details') {
    const allApps = stores.flatMap((s) => s.apps);
    const app = allApps.find(
      (a) => a.id === args.appId || `${a._storeId}::${a.id}` === args.appId
    );
    if (!app) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Application introuvable: ${args.appId}. IDs disponibles: ${allApps.map((a) => a.id).join(', ')}` }],
      };
    }
    return { content: [{ type: 'text', text: JSON.stringify(app, null, 2) }] };
  }

  if (name === 'get_harness') {
    const harness = loadJson(HARNESS_PATH);
    return { content: [{ type: 'text', text: JSON.stringify(harness, null, 2) }] };
  }

  if (name === 'scaffold_app_entry') {
    const entry = {
      id: args.id,
      name: args.name,
      tagline: args.tagline,
      description: args.tagline,
      category: args.category || 'outils',
      featured: false,
      accent: '#247958',
      iconBg: '#e4f2eb',
      iconGlyph: args.name.slice(0, 2).toUpperCase(),
      appType: 'webapp',
      liveUrl: args.liveUrl,
      repoUrl: args.repoUrl,
      license: 'MIT',
      openSource: true,
      forkable: true,
      stack: ['HTML', 'CSS', 'JavaScript'],
      devices: {
        pc: { supported: true, rating: 'optimal', highlights: ['Usage bureau complet'], previewNotes: 'Vue PC.' },
        mobile: { supported: true, rating: 'optimal', highlights: ['Interface tactile responsive'], previewNotes: 'Vue Mobile.' },
      },
      hosting: {
        github_pages: { compatible: true, level: 'natif', note: 'Site statique déployable par fork.' },
        shared_hosting: { compatible: true, level: 'natif', note: 'Compatible mutualisé.' },
        vps: { compatible: true, level: 'natif', note: 'Compatible VPS.' },
        local: { compatible: true, level: 'natif', note: 'Utilisable en local.' },
      },
      harness: {
        profile: 'vanilla-light',
        footprint: 'Très faible',
        estimatedSizeKb: 50,
        dependencies: '0 dépendance',
        speed: 'Instantané (< 0.5s)',
        privacy: 'Sans compte · Local-first',
        security: ['Zéro tracker', 'Zéro clé secrète'],
      },
      contribute: {
        goodFor: ['Améliorer l’accessibilité', 'Traduire l’interface'],
        customizeTip: 'Forkez le dépôt et adaptez la configuration JSON.',
      },
    };
    return { content: [{ type: 'text', text: JSON.stringify(entry, null, 2) }] };
  }

  return { isError: true, content: [{ type: 'text', text: `Outil inconnu: ${name}` }] };
}

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  const { id, method, params } = req;
  if (method === 'notifications/initialized') return;

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'cosmics-store-mcp', version: '0.2.0' },
        },
      });
    } else if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    } else if (method === 'tools/call') {
      const result = await handleToolCall(params?.name, params?.arguments);
      send({ jsonrpc: '2.0', id, result });
    } else if (method === 'resources/list') {
      send({ jsonrpc: '2.0', id, result: { resources: RESOURCES } });
    } else if (method === 'resources/read') {
      const uri = params?.uri;
      if (uri === 'cosmics://store/catalog') {
        send({
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: readFileSync(STORE_PATH, 'utf8') }] },
        });
      } else if (uri === 'cosmics://store/harness') {
        send({
          jsonrpc: '2.0',
          id,
          result: { contents: [{ uri, mimeType: 'application/json', text: readFileSync(HARNESS_PATH, 'utf8') }] },
        });
      } else {
        send({ jsonrpc: '2.0', id, error: { code: -32602, message: `Ressource inconnue: ${uri}` } });
      }
    } else if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Méthode non supportée: ${method}` } });
    }
  } catch (err) {
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32603, message: err.message } });
    }
  }
});
