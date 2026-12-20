#!/usr/bin/env node
/**
 * Cosmics Frugal Web Harness — CLI App Auditor (Zero-dependency Node.js)
 * Usage: node scripts/audit_app.mjs https://jul1n.github.io/SlideSlim/ [--json]
 *
 * Audits any public webapp URL against the Cosmics Frugal Harness (HTML weight,
 * viewport/mobile readiness, PWA manifest, third-party script hosts, static hosting)
 * and outputs a ready-to-paste `store.json` entry.
 */

const rawArg = process.argv[2];
const jsonOnly = process.argv.includes('--json');

if (!rawArg || rawArg.startsWith('-')) {
  console.error('Usage: node scripts/audit_app.mjs <https://url-de-la-webapp> [--json]');
  process.exit(1);
}

const targetUrl = /^https?:\/\//i.test(rawArg) ? rawArg : `https://${rawArg}`;
const parsed = new URL(targetUrl);
if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
  console.error('Erreur : seule une URL http:// ou https:// est acceptée.');
  process.exit(1);
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
}

function slugify(str) {
  return String(str || 'mon-app')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32) || 'mon-app';
}

async function audit() {
  const t0 = performance.now();
  const res = await fetch(parsed.href, {
    redirect: 'follow',
    headers: { 'User-Agent': 'CosmicsHarnessAuditor/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  const html = await res.text();
  const ttfbMs = Math.round(performance.now() - t0);
  const htmlKb = Math.round((Buffer.byteLength(html, 'utf8') / 1024) * 10) / 10;

  const title = extractTag(html, /<title[^>]*>([^<]+)<\/title>/i) || parsed.hostname;
  const description =
    extractTag(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    extractTag(html, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    `Application web légère accessible sur ${parsed.hostname}.`;
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasManifest = /<link[^>]+rel=["']manifest["']/i.test(html);
  const isGithubPages = parsed.hostname.endsWith('.github.io');

  // Inspect external script/link hosts
  const externalHosts = new Set();
  const srcMatches = html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)["']/gi);
  for (const m of srcMatches) {
    try {
      const h = new URL(m[1]).hostname;
      if (h !== parsed.hostname) externalHosts.add(h);
    } catch {}
  }

  const trackers = [...externalHosts].filter((h) =>
    /(google-analytics|googletagmanager|doubleclick|facebook\.net|hotjar|mixpanel|segment|clarity\.ms)/i.test(h)
  );

  // Compute Frugal Score (/100)
  let score = 100;
  if (res.status >= 400) score -= 50;
  if (!hasViewport) score -= 20;
  if (htmlKb > 150) score -= 20;
  else if (htmlKb > 60) score -= 8;
  if (trackers.length > 0) score -= 25;
  if (externalHosts.size > 3) score -= Math.min(20, (externalHosts.size - 3) * 5);
  if (ttfbMs > 1500) score -= 10;
  score = Math.max(0, Math.min(100, score));

  const cleanName = title.split(/[—–|·:-]/)[0].trim() || parsed.hostname;
  const id = slugify(cleanName);
  const repoGuess = isGithubPages
    ? `https://github.com/${parsed.hostname.split('.')[0]}/${parsed.pathname.replace(/^\/|\/$/g, '').split('/')[0] || ''}`.replace(/\/$/, '')
    : parsed.origin;

  const entry = {
    id,
    name: cleanName,
    tagline: description.slice(0, 140),
    description,
    category: 'outils',
    featured: false,
    accent: '#247958',
    iconBg: '#e4f2eb',
    iconGlyph: cleanName.slice(0, 2).toUpperCase(),
    appType: hasManifest ? 'pwa' : 'webapp',
    liveUrl: res.url || parsed.href,
    repoUrl: repoGuess,
    license: 'Open Source',
    openSource: true,
    forkable: isGithubPages,
    stack: ['HTML', 'CSS', 'JavaScript'],
    devices: {
      pc: { supported: true, rating: 'optimal', highlights: ['Interface web bureau'], previewNotes: title },
      mobile: {
        supported: hasViewport,
        rating: hasViewport ? 'optimal' : 'a-ameliorer',
        highlights: [hasViewport ? 'Viewport mobile déclaré' : 'Balise viewport manquante'],
        previewNotes: hasViewport ? 'Adapté mobile.' : 'À optimiser sur mobile.',
      },
    },
    hosting: {
      github_pages: { compatible: isGithubPages, level: isGithubPages ? 'natif' : 'partiel', note: isGithubPages ? 'Déjà hébergé sur GitHub Pages.' : 'Vérifier la présence éventuelle d’un backend.' },
      shared_hosting: { compatible: true, level: 'natif', note: 'Compatible espace mutualisé.' },
      vps: { compatible: true, level: 'natif', note: 'Compatible VPS.' },
      local: { compatible: hasManifest || isGithubPages, level: hasManifest ? 'natif' : 'partiel', note: hasManifest ? 'PWA déclarée.' : 'Utilisable en local.' },
    },
    harness: {
      footprint: htmlKb <= 50 ? 'Très faible' : htmlKb <= 150 ? 'Faible' : 'Modérée',
      estimatedSizeKb: Math.max(10, Math.round(htmlKb * 2.5)),
      dependencies: externalHosts.size === 0 ? '0 hôte tiers' : `${externalHosts.size} hôte(s) externe(s)`,
      speed: ttfbMs < 500 ? 'Instantané (< 0.5s)' : `Rapide (${ttfbMs} ms)`,
      privacy: trackers.length === 0 ? 'Zéro tracker détecté' : `${trackers.length} tracker(s) détecté(s)`,
      security: trackers.length === 0 ? ['Zéro tracker détecté', 'HTTPS'] : ['HTTPS'],
    },
    contribute: {
      goodFor: ['Adapter les textes et le thème', 'Améliorer l’accessibilité'],
      customizeTip: 'Forkez le dépôt et personnalisez les contenus puis publiez sur GitHub Pages.',
    },
  };

  const report = {
    url: res.url || parsed.href,
    httpStatus: res.status,
    frugalScore: score,
    metrics: {
      ttfbMs,
      htmlKb,
      hasViewport,
      hasManifest,
      externalHostCount: externalHosts.size,
      externalHosts: [...externalHosts],
      trackers,
    },
    storeEntry: entry,
  };

  if (jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\n=== Cosmics Frugal Audit : ${cleanName} ===`);
    console.log(`Score sobriété : ${score}/100 | HTTP ${res.status} | HTML ${htmlKb} Ko | TTFB ${ttfbMs} ms`);
    console.log(`Viewport mobile: ${hasViewport ? 'OUI' : 'NON'} | PWA manifest: ${hasManifest ? 'OUI' : 'NON'} | Trackers: ${trackers.length}`);
    console.log(`\n--- Squelette prêt pour data/store.json ---`);
    console.log(JSON.stringify(entry, null, 2));
  }
}

audit().catch((err) => {
  console.error('Erreur audit:', err.message);
  process.exit(1);
});
