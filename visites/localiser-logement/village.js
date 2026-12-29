// Le village inventé : tracé des rues, parcelles, maisons et diagnostics fictifs.
// Tout sort d'un tirage à graine fixe : même village à chaque visite, aucune donnée réelle.
// Unité : le mètre. x vers l'est, z vers le sud.

export const borner = (v, a, b) => Math.min(b, Math.max(a, v));
export const doux = (a, b, x) => { const k = borner((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function tirage(graine) { let a = graine; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const ANNONCE = { surface: 118, terrain: 612, lettre: "C", conso: 168, coutMin: 1500, coutMax: 2040, prix: 264000, annee: 1974 };

/* ---------- Rues ---------- */
const TRACES = [
  { nom: "grande rue", l: 7, p: [[-470, 70], [-250, 30], [-100, 8], [0, 0], [110, -14], [260, -8], [470, -60]] },
  { nom: "rue de la gare", l: 6, p: [[0, 0], [-10, -90], [18, -190], [-2, -300], [-12, -366]] },
  { nom: "rue du pont", l: 6, p: [[0, 0], [14, 80], [2, 160], [-4, 262], [18, 460]] },
  { nom: "a", l: 5, p: [[-180, 18], [-192, -76], [-130, -158], [18, -190]] },
  { nom: "chemin des Lucioles", l: 5, p: [[18, -190], [110, -180], [196, -118], [212, -12]] },
  { nom: "b", l: 5, p: [[-192, -76], [-300, -112], [-440, -96]] },
  { nom: "c", l: 5, p: [[196, -118], [310, -156], [450, -150]] },
  { nom: "d", l: 5, p: [[-150, 14], [-162, 92], [-82, 142], [2, 154]] },
  { nom: "e", l: 5, p: [[2, 154], [96, 142], [168, 92], [170, -14]] },
  { nom: "f", l: 5, p: [[-130, -158], [-162, -250], [-80, -322], [-2, -300]] },
  { nom: "g", l: 5, p: [[-2, -300], [100, -318], [150, -262], [110, -180]] },
  { nom: "h", l: 5, p: [[-250, 30], [-278, 120], [-162, 92]] },
  { nom: "i", l: 5, p: [[260, -8], [296, 86], [168, 92]] },
  { nom: "chemin de la ferme", l: 4, p: [[150, -262], [205, -286], [262, -300]] },
];
// Courbe de Catmull-Rom, échantillonnée tous les trois mètres environ
export function courbe(p, pas = 3) {
  const s = [], q = [p[0].map((v, i) => 2 * v - p[1][i]), ...p, p.at(-1).map((v, i) => 2 * v - p.at(-2)[i])];
  for (let i = 1; i < q.length - 2; i++) {
    const n = Math.max(2, Math.round(Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]) / pas));
    for (let k = 0; k < n; k++) {
      const t = k / n, a = q[i - 1], b = q[i], c = q[i + 1], d = q[i + 2];
      s.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  s.push(p.at(-1)); return s;
}
export const RIVIERE = { l: 15, pts: courbe([[-900, 330], [-520, 262], [-260, 212], [-120, 224], [0, 212], [150, 232], [330, 206], [560, 262], [900, 250]], 8) };
export const RAIL = { pts: courbe([[-1000, -470], [-500, -408], [0, -396], [500, -418], [1000, -500]], 10) };

const longueurs = (s) => { const c = [0]; for (let i = 1; i < s.length; i++) c.push(c[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1])); return c; };
function surCourbe(s, c, d) {
  let i = 1; while (i < c.length - 1 && c[i] < d) i++;
  const t = (d - c[i - 1]) / (c[i] - c[i - 1] || 1), a = s[i - 1], b = s[i], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / n, tz: (b[1] - a[1]) / n };
}
const aire = (q) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const centre = (q) => [q.reduce((s, a) => s + a[0], 0) / q.length, q.reduce((s, a) => s + a[1], 0) / q.length];
function separes(a, b) { // axes séparateurs, quadrilatères convexes
  for (const q of [a, b]) for (let i = 0; i < q.length; i++) {
    const u = q[i], v = q[(i + 1) % q.length], nx = v[1] - u[1], nz = u[0] - v[0], n = Math.hypot(nx, nz) || 1;
    const pa = a.map((p) => (p[0] * nx + p[1] * nz) / n), pb = b.map((p) => (p[0] * nx + p[1] * nz) / n);
    if (Math.max(...pa) <= Math.min(...pb) + 0.15 || Math.max(...pb) <= Math.min(...pa) + 0.15) return true;
  }
  return false;
}
const distSegment = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = borner(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dz - p[1]); };
export const distCourbe = (p, s) => { let m = 1e9; for (let i = 1; i < s.length; i++) m = Math.min(m, distSegment(p, s[i - 1], s[i])); return m; };
const carre = (x, z, a, b) => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];

// Bâtiments publics : position, angle, emprise réservée
export const LIEUX = {
  eglise: { x: -52, z: -44, a: 0.05, r: [34, 25] },
  ecole: { x: 62, z: 52, a: 0.12, r: [31, 27] },
  boulangerie: { x: 27, z: -15.5, a: -0.1, r: [7.5, 8] },
  pharmacie: { x: -25, z: 13.5, a: Math.PI - 0.07, r: [7.5, 7] },
  gare: { x: -14, z: -379, a: 0, r: [40, 12] },
  ferme: { x: 246, z: -330, a: 0.12, r: [42, 26] },
  bus: { x: 74, z: -16.2, a: -0.12, r: [3, 1.6] },
};

const LETTRES = "ABCDEFG", SEUILS = [70, 110, 180, 250, 330, 420], SEUILS_GES = [6, 11, 30, 50, 70, 100];
export const lettreDe = (v, seuils = SEUILS) => LETTRES[seuils.findIndex((s) => v <= s) < 0 ? 6 : seuils.findIndex((s) => v <= s)];

export function creerVillage() {
  const h = tirage(20270), entre = (a, b) => a + (b - a) * h(), un = (l) => l[Math.floor(h() * l.length)];
  const rues = TRACES.map((t) => { const pts = courbe(t.p); return { ...t, pts, c: longueurs(pts) }; });
  const parcelles = [], reserves = Object.values(LIEUX).map((l) => carre(l.x, l.z, l.r[0], l.r[1]));

  // Tronçons rangés par cases de 20 m : seuls les voisins sont mesurés
  const cases = new Map();
  for (const r of rues) for (let i = 1; i < r.pts.length; i++) {
    const [x, z] = r.pts[i], t = [r, r.pts[i - 1], r.pts[i]];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${Math.floor(x / 20) + a},${Math.floor(z / 20) + b}`; if (!cases.has(k)) cases.set(k, []); cases.get(k).push(t); }
  }
  const gene = (p, rue) => (cases.get(`${Math.floor(p[0] / 20)},${Math.floor(p[1] / 20)}`) || []).some(([r, a, b]) => distSegment(p, a, b) < r.l / 2 + (r === rue ? 0.7 : 1.7));
  function libre(q, rue) {
    const m = centre(q), bords = [m];
    q.forEach((a, i) => { const b = q[(i + 1) % 4]; for (const t of [0, 0.25, 0.5, 0.75]) bords.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); });
    if (bords.some((p) => gene(p, rue))) return false;
    if (parcelles.some((p) => Math.hypot(p.c[0] - m[0], p.c[1] - m[1]) < 75 && !separes(q, p.q)) || reserves.some((r) => !separes(q, r))) return false;
    if (m[1] > 130 && bords.some((p) => distCourbe(p, RIVIERE.pts) < RIVIERE.l / 2 + 13)) return false;
    return !(m[1] < -330 && bords.some((p) => distCourbe(p, RAIL.pts) < 16));
  }
  function lot(rue, d, cote, large, fond) {
    const bord = rue.l / 2 + 1.5, a = surCourbe(rue.pts, rue.c, d), b = surCourbe(rue.pts, rue.c, d + large);
    const pt = (s, e) => [s.x - s.tz * cote * e, s.z + s.tx * cote * e];
    return [pt(a, bord), pt(b, bord), pt(b, bord + fond), pt(a, bord + fond)]; // rue, rue, fond, fond
  }
  function poser(rue, d, cote, large, fond, sorte) {
    const q = lot(rue, d, cote, large, fond); if (!libre(q, rue)) return null;
    // Repère de la maison : face à la rue
    const mx = (q[0][0] + q[1][0]) / 2, mz = (q[0][1] + q[1][1]) / 2, m = surCourbe(rue.pts, rue.c, d + large / 2);
    const nx = m.x - mx, nz = m.z - mz, n = Math.hypot(nx, nz), p = { q, c: centre(q), rue: rue.nom, d, large, fond, aire: Math.round(aire(q)), mx, mz, a: Math.atan2(nx / n, nz / n), sorte };
    parcelles.push(p); return p;
  }

  // La parcelle de l'annonce d'abord : sa profondeur donne exactement 612 m²
  const lucioles = rues[4]; let fond = 28;
  for (let i = 0; i < 40; i++) fond += (ANNONCE.terrain - aire(lot(lucioles, 58, -1, 21, fond))) / 22;
  const visee = poser(lucioles, 58, -1, 21, fond, "annonce");

  for (const rue of rues) for (const cote of [1, -1]) {
    let d = 5; const total = rue.c.at(-1);
    while (d < total - 6) {
      const s = surCourbe(rue.pts, rue.c, d), loin = Math.hypot(s.x, s.z), bourg = loin < 105 && rue.l > 5;
      const large = bourg ? entre(8, 11.5) : entre(16.5, 25), profond = bourg ? entre(24, 34) : entre(24, 38); let ok = null;
      if (d + large < total + 2) for (const k of [1, 0.8, 0.62]) if ((ok = poser(rue, d, cote, large, profond * k, bourg ? "bourg" : "jardin"))) break;
      d += ok ? large : 3; if (ok && h() < (bourg ? 0.03 : 0.07)) d += entre(5, 16);
    }
  }

  /* ---------- Maisons et diagnostics fictifs ---------- */
  parcelles.forEach((p, i) => {
    p.id = i; const m = p.m = {};
    if (p === visee) Object.assign(m, { w: 9, d: 8, niveaux: 2, toit: "pignon", garage: 1, mur: 0, tuile: 0, recul: 7 });
    else if (p.sorte === "bourg") Object.assign(m, { w: p.large - 0.04, d: entre(8.5, 10.5), niveaux: h() < 0.86 ? 2 : 3, toit: "pignon", garage: 0, recul: 0.2 });
    else {
      const t = h(), place = p.large - 4;
      if (t < 0.4) Object.assign(m, { w: Math.min(place, entre(10.5, 15)), d: entre(8, 9.8), niveaux: 1, toit: h() < 0.45 ? "croupe" : "pignon" });
      else if (t < 0.85) Object.assign(m, { w: Math.min(place - 2, entre(8.4, 11)), d: entre(7.6, 9.2), niveaux: 2, toit: h() < 0.3 ? "croupe" : "pignon" });
      else Object.assign(m, { w: Math.min(place, entre(14, 18)), d: entre(6.6, 7.6), niveaux: 1, toit: "pignon", lucarnes: 1 });
      m.garage = p.large - m.w > 7 && h() < 0.75 ? 1 : 0; m.recul = Math.min(entre(4.5, 8), Math.max(3, p.fond - m.d - 5));
    }
    m.mur ??= Math.floor(h() * 7); m.tuile ??= Math.floor(h() * 6); m.volet = p === visee ? 1 : Math.floor(h() * 6);
    m.cote = p === visee ? 1 : h() < 0.5 ? 1 : -1; if (m.garage && p !== visee) m.dx = -m.cote * 1.7; else m.dx = p === visee ? -1.9 : 0;
    // Place du centre de la maison dans le village
    const e = m.recul + m.d / 2, s = Math.sin(p.a), c = Math.cos(p.a);
    m.x = p.mx - s * e + c * m.dx; m.z = p.mz - c * e - s * m.dx;
    const surface = Math.round(m.w * m.d * m.niveaux * 0.82 * (m.lucarnes ? 1.35 : 1));
    const annee = Math.round(p.sorte === "bourg" ? entre(1840, 1930) : entre(1935, 2021)), age = borner((2021 - annee) / 100, 0, 1);
    const conso = Math.round(borner(88 + age * 190 + entre(-55, 110), 48, 480)), ges = Math.round(borner(conso * entre(0.03, 0.24), 1, 110));
    p.dpe = { surface, conso, ges, annee, lettre: LETTRES[Math.max(LETTRES.indexOf(lettreDe(conso)), LETTRES.indexOf(lettreDe(ges, SEUILS_GES)))], cout: Math.round(surface * conso * entre(0.074, 0.104)) };
  });
  visee.dpe = { surface: 118, conso: 168, ges: 21, annee: 1974, lettre: "C", cout: 1768 };
  // Deux maisons ressemblantes, choisies loin de la première : le doute fait partie de la démonstration
  const loin = (x, z) => parcelles.filter((p) => p !== visee && p.sorte === "jardin" && p.m.niveaux === 2).sort((a, b) => Math.hypot(a.c[0] - x, a.c[1] - z) - Math.hypot(b.c[0] - x, b.c[1] - z))[0];
  const sosies = [loin(-215, -95), loin(150, 105)];
  sosies[0].dpe = { surface: 121, conso: 171, ges: 24, annee: 1982, lettre: "C", cout: 1902 };
  sosies[1].dpe = { surface: 113, conso: 164, ges: 19, annee: 1968, lettre: "C", cout: 1604 };
  for (const p of parcelles) if (p !== visee && !sosies.includes(p) && Math.abs(p.dpe.conso - 168) <= 6 && p.dpe.surface >= 109 && p.dpe.surface <= 127) p.dpe.conso += 15;

  /* ---------- Ventes voisines : assez semblables en surface et en terrain, puis ramenées au logement ---------- */
  const rang = (l) => LETTRES.indexOf(l), ventes = [];
  for (const p of parcelles) {
    if (p === visee || p.sorte !== "jardin" || Math.abs(Math.log(p.dpe.surface / 118)) > 0.35 || Math.abs(Math.log((p.aire + 50) / 662)) > 1.1 ) continue;
    const m = Math.hypot(p.m.x - visee.m.x, p.m.z - visee.m.z); if (m > 340 || m < 26 || h() > 0.17) continue;
    const m2 = Math.round((2140 + 330 * (h() + h() - 1) * 1.5 - 55 * (rang(p.dpe.lettre) - 2)) / 10) * 10;
    ventes.push({ p, m, m2: m2 + 55 * (rang(p.dpe.lettre) - 2), poids: Math.exp(-m / 420 - Math.log(p.dpe.surface / 118) ** 2 / 0.08) });
  }
  ventes.sort((a, b) => b.poids - a.poids);
  return { rues, parcelles, visee, sosies, ventes, h };
}

export function fourchette(ventes) {
  const t = [...ventes].sort((a, b) => a.m2 - b.m2), tot = t.reduce((s, v) => s + v.poids, 0);
  const q = (k) => { let c = 0; for (const v of t) { c += v.poids; if (c >= k * tot) return v.m2; } return t.at(-1).m2; };
  return { bas: q(0.25), milieu: q(0.5), haut: q(0.75) };
}

// Classement simplifié : le chiffre écarte, la lettre et les dépenses font avancer ou reculer.
// Renvoie 1 (en tête), entre 0 et 1 (possible, moins probable) ou 0 (écartée).
export function eclat(dpe, c) {
  if (c.surface && (dpe.surface < c.surface * 0.94 - 1 || dpe.surface > c.surface * 1.06 + 1)) return 0;
  if (c.conso && Math.abs(dpe.conso - c.conso) > Math.max(4, c.conso * 0.03)) return 0;
  let v = 1;
  if (c.lettre && dpe.lettre !== c.lettre) v *= 0.14;
  if (c.cout) { const e = Math.abs(dpe.cout - (c.cout[0] + c.cout[1]) / 2); v *= e <= 10 ? 1 : 0.34; }
  return v;
}

// Budget : barèmes publics de l'ancien, taux moyens relevés en décembre 2026
export const TAUX = { 15: 3.55, 20: 3.8, 25: 3.9 };
export function budget({ prix, apport, duree }) {
  let emol = 0, bas = 0;
  for (const [haut, t] of [[6500, 3.87], [17000, 1.596], [60000, 1.064], [Infinity, 0.799]]) { if (prix > bas) emol += ((Math.min(prix, haut) - bas) * t) / 100; bas = haut; }
  const frais = prix * (0.05 * 1.0237 + 0.012) + emol * 1.2 + prix * 0.001 + 1200, besoin = Math.max(0, prix + frais - apport);
  const emprunt = besoin / 0.985, i = TAUX[duree] / 1200, mois = (emprunt * i) / (1 - (1 + i) ** (-duree * 12)) + (emprunt * 0.003) / 12;
  return { frais, garantie: emprunt - besoin, emprunt, mois, total: prix + frais + emprunt - besoin };
}
