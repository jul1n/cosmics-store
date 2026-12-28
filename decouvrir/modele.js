// Les règles du magasin, reprises de ../app.js : lecture d'un catalogue, recherche, poids, partage.
export const normalize = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const HEBERGEMENTS = { github_pages: "GitHub Pages", shared_hosting: "Espace mutualisé", vps: "VPS", local: "Local / Hors-ligne" };
export const TELEPHONE = { optimal: "Optimal", bon: "Bon", "a-ameliorer": "À améliorer", demo: "Démo seulement" };

function safeHttpUrl(url, sinon = "") {
  try { const u = new URL(String(url).trim()); if (u.protocol === "https:" || u.protocol === "http:") return u.href; } catch { /* adresse refusée */ }
  return sinon;
}
const safeColor = (c, sinon) => (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim() : sinon);
function resolveUrl(chemin, base) {
  if (!chemin || typeof chemin !== "string" || /^(javascript|data|vbscript):/i.test(chemin.trim())) return "";
  try { return safeHttpUrl(new URL(chemin.trim(), base).href); } catch { return ""; }
}

// Copies réduites des captures du dépôt (voir CREDITS.md). Une œuvre absente de cette liste montre son icône.
const COPIES = new Set("7familles audiolivreur bailance-maquette bloqueur calibaudio compil energenie6p garage-solaire geodam habita-scope la-france-a-decouvert localiser-logement mam-plus-h monphy notebooklm-youtube oracle-demo rebond-veille slideslim".split(" "));
function capture(chemin) {
  const [, nom, vue] = String(chemin || "").match(/([a-z0-9-]+)-(pc|mobile)\.\w+$/) || [];
  return COPIES.has(nom) ? new URL(`./captures/${nom}-${vue}.webp`, import.meta.url).href : "";
}

/** Lit un catalogue cosmics-store/1.0 : du JSON et des images, jamais de code. */
export function hydrater(data, catalogUrl) {
  if (!data?.store?.id || !data.store.name || !Array.isArray(data.apps)) throw new Error("Catalogue cosmics-store/1.0 invalide");
  const source = { id: data.store.id, nom: data.store.name, catalogUrl };
  return {
    ...source, majLe: data.store.updatedAt, categories: data.categories || [], pairs: data.federation?.peers || [], brut: data,
    apps: data.apps.map((a) => ({
      ...a, brut: a, cle: `${data.store.id}::${a.id}`, source,
      liveUrl: safeHttpUrl(a.liveUrl), repoUrl: safeHttpUrl(a.repoUrl),
      accent: safeColor(a.accent, "#247958"), iconBg: safeColor(a.iconBg, "#e4f2eb"),
      iconUrl: resolveUrl(a.iconUrl, catalogUrl),
      ecrans: { pc: capture(a.screenshots?.pc), mobile: capture(a.screenshots?.mobile) },
    })),
  };
}

export async function charger(adresse) {
  const url = new URL(adresse, location.href).href, r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return hydrater(await r.json(), url);
}

/** Poids affiché par le magasin : la mesure si elle existe, sinon l'estimation. */
export const mesure = (a) => a.harness?.measured?.pcTransferredKb;
export const poids = (a, source = "mesure") => Math.max(1, Math.round((source === "mesure" ? mesure(a) : undefined) ?? a.harness?.estimatedSizeKb ?? 1));
export const ko = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: n >= 9950 ? 0 : 1 })} Mo` : `${Math.round(n)} Ko`);

export function trouve(a, requete, categories) {
  const q = normalize(requete).trim();
  if (!q) return true;
  return normalize([a.name, a.tagline, a.description, a.source.nom, categories.get(a.category), ...(a.stack || []), a.harness?.privacy,
    ...Object.entries(a.hosting || {}).filter(([, v]) => v.compatible).map(([k]) => HEBERGEMENTS[k])].join(" ")).includes(q);
}

/** Les paquets d'un rangement : [{ titre, apps }]. */
export function ranger(apps, mode, categories, sourcePoids) {
  if (mode === "poids") return [{ titre: "Du plus léger au plus lourd", apps: [...apps].sort((a, b) => poids(a, sourcePoids) - poids(b, sourcePoids)) }];
  if (mode === "salon") return [{ titre: "Les œuvres à la une d’abord", apps: [...apps].sort((a, b) => (a.featuredRank || 99) - (b.featuredRank || 99)) }];
  const [noms, cle] = mode === "telephone" ? [new Map(Object.entries(TELEPHONE)), (a) => a.devices?.mobile?.rating] : [categories, (a) => a.category];
  const paquets = grouper(apps, cle);
  return [...new Set([...noms.keys(), ...paquets.keys()])].filter((k) => paquets.has(k)).map((k) => ({ titre: noms.get(k) || String(k), apps: paquets.get(k) }));
}
function grouper(liste, cle) {
  const m = new Map();
  for (const a of liste) { const k = cle(a); m.has(k) ? m.get(k).push(a) : m.set(k, [a]); }
  return m;
}

/** Deux catalogues qui citent le même dépôt : une application et sa version adaptée. */
export function parentes(apps) {
  const out = [];
  for (const [, l] of grouper(apps.filter((a) => a.repoUrl), (a) => a.repoUrl)) for (const b of l.slice(1)) if (b.source.id !== l[0].source.id) out.push([l[0].cle, b.cle]);
  return out;
}

/** Le lien #store= du magasin : tout le catalogue tient dans l'adresse. */
export async function lienPartage(nom, apps, principal) {
  const connus = new Set(principal.apps.map((a) => a.id));
  const brut = new TextEncoder().encode(JSON.stringify({
    n: nom, o: "Créateur", t: "", a: "#247958",
    ids: apps.filter((a) => connus.has(a.id)).map((a) => a.id),
    c: apps.filter((a) => !connus.has(a.id)).map((a) => ({ n: a.name, u: a.liveUrl, d: a.tagline })),
  }));
  const b64 = (o) => btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  let jeton = `u:${b64(brut)}`;
  if (typeof CompressionStream === "function") try {
    const c = new Blob([brut]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    jeton = `z:${b64(new Uint8Array(await new Response(c).arrayBuffer()))}`;
  } catch { /* on garde la forme non compressée */ }
  return new URL(`../#store=${encodeURIComponent(jeton)}`, location.href).href;
}
