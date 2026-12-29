// Fabrique de volumes : tout est empilé dans quelques maillages, avec le numéro de maison à chaque sommet.
// genre : 0 divers, 1 toit, 2 mur, 3 terrain, 4 voirie, 5 verdure, 6 eau, 7 inchangé par le plan
const cache = new Map();

export function creerFormes(THREE) {
  const teinte = (c) => { if (Array.isArray(c)) return c; if (!cache.has(c)) { const t = new THREE.Color(c); cache.set(c, [t.r, t.g, t.b]); } return cache.get(c); };

  class Masse {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.info = []; this.rang = []; this.idx = []; this.id = 1023; this.genre = 0; this.placer(0, 0, 0); }
    placer(x, z, a, y = 0) { this.x = x; this.z = z; this.y = y; this.s = Math.sin(a); this.c = Math.cos(a); return this; }
    // Une face plane, orientée vers « dehors » ; rang : distance le long de la pente, pour dessiner les tuiles
    face(pts, couleur, dehors, rang) {
      const [a, b, c] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((k) => k / l);
      const inverse = n[0] * dehors[0] + n[1] * dehors[1] + n[2] * dehors[2] < 0; if (inverse) n = n.map((k) => -k);
      const base = this.pos.length / 3, t = teinte(couleur);
      pts.forEach((p, i) => {
        this.pos.push(this.x + p[0] * this.c + p[2] * this.s, this.y + p[1], this.z - p[0] * this.s + p[2] * this.c);
        this.nor.push(n[0] * this.c + n[2] * this.s, n[1], -n[0] * this.s + n[2] * this.c);
        this.col.push(t[0], t[1], t[2]); this.info.push(this.id, this.genre); this.rang.push(rang ? rang[i] : 0);
      });
      for (let i = 1; i < pts.length - 1; i++) inverse ? this.idx.push(base, base + i + 1, base + i) : this.idx.push(base, base + i, base + i + 1);
      return this;
    }
    // Prisme droit sur une base convexe [[x, z], …]
    prisme(q, y0, y1, couleur, dessus = couleur, dessous = false) {
      const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cz = q.reduce((s, p) => s + p[1], 0) / q.length;
      q.forEach((a, i) => { const b = q[(i + 1) % q.length]; this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], couleur, [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz]); });
      this.face(q.map((p) => [p[0], y1, p[1]]), dessus, [0, 1, 0]);
      if (dessous) this.face(q.map((p) => [p[0], y0, p[1]]), couleur, [0, -1, 0]);
      return this;
    }
    boite(x, y, z, w, h, d, couleur, dessus, dessous) { return this.prisme([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], y, y + h, couleur, dessus, dessous); }
    tronc(x, y, z, r0, r1, h, n, couleur, dessus = couleur) {
      const p = (i, r, yy) => [x + Math.cos((i / n) * 6.2832) * r, yy, z + Math.sin((i / n) * 6.2832) * r];
      for (let i = 0; i < n; i++) { const m = p(i + 0.5, 1, 0); this.face(r1 > 0.01 ? [p(i, r0, y), p(i + 1, r0, y), p(i + 1, r1, y + h), p(i, r1, y + h)] : [p(i, r0, y), p(i + 1, r0, y), [x, y + h, z]], couleur, [m[0] - x, 0.2, m[2] - z]); }
      if (r1 > 0.01) this.face(Array.from({ length: n }, (_, i) => p(i, r1, y + h)), dessus, [0, 1, 0]);
      return this;
    }
    // Toit à deux pans, faîtage selon x, avec débord et épaisseur ; les pignons sont maçonnés
    pignon(x, y, z, w, d, h, couleur, mur, deb = 0.45) {
      const g = this.genre, e = 0.2, zb = d / 2 + deb, yb = y - (deb * h) / (d / 2), xb = w / 2 + deb * 0.7, L = Math.hypot(zb, h + (y - yb));
      this.genre = 1;
      for (const s of [1, -1]) {
        const a = [x - xb, y + h + e, z], b = [x + xb, y + h + e, z], c = [x + xb, yb + e, z + s * zb], f = [x - xb, yb + e, z + s * zb], bas = (p) => [p[0], p[1] - e, p[2]];
        this.face([a, b, c, f], couleur, [0, 1, s], [0, 0, L, L]).face([bas(a), bas(b), bas(c), bas(f)], couleur, [0, -1, -s * 0.2]).face([f, c, bas(c), bas(f)], couleur, [0, 0, s]);
        this.face([b, c, bas(c), bas(b)], couleur, [1, 0, 0]).face([a, f, bas(f), bas(a)], couleur, [-1, 0, 0]);
      }
      this.genre = 2;
      if (mur) for (const s of [1, -1]) this.face([[x + (s * w) / 2, y, z - d / 2], [x + (s * w) / 2, y, z + d / 2], [x + (s * w) / 2, y + h, z]], mur, [s, 0, 0]);
      this.genre = g; return this;
    }
    croupe(x, y, z, w, d, h, couleur, deb = 0.45) {
      const g = this.genre, X = w / 2 + deb, Z = d / 2 + deb, r = Math.max(0.3, X - Z), yb = y - 0.1, L = Math.hypot(Z, h); this.genre = 1;
      const A = [x - r, y + h, z], B = [x + r, y + h, z], c = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]].map(([i, j]) => [x + i, yb + 0.16, z + j]);
      this.face([A, B, c[2], c[3]], couleur, [0, 1, 1], [0, 0, L, L]).face([A, B, c[1], c[0]], couleur, [0, 1, -1], [0, 0, L, L]).face([B, c[1], c[2]], couleur, [1, 1, 0], [0, L, L]).face([A, c[0], c[3]], couleur, [-1, 1, 0], [0, L, L]);
      this.boite(x, yb, z, X * 2, 0.16, Z * 2, couleur, couleur, true); this.genre = g; return this;
    }
    ruban(pts, l, y, couleur) {
      const bord = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1, k = typeof l === "function" ? l(i / (pts.length - 1), p) : [l / 2, l / 2]; return [[p[0] - (dz / n) * k[0], y, p[1] + (dx / n) * k[0]], [p[0] + (dz / n) * k[1], y, p[1] - (dx / n) * k[1]]]; });
      for (let i = 1; i < bord.length; i++) this.face([bord[i - 1][0], bord[i][0], bord[i][1], bord[i - 1][1]], couleur, [0, 1, 0]);
      return this;
    }
    geometrie() {
      const g = new THREE.BufferGeometry(), f = (l, n) => new THREE.BufferAttribute(new Float32Array(l), n);
      g.setAttribute("position", f(this.pos, 3)); g.setAttribute("normal", f(this.nor, 3)); g.setAttribute("color", f(this.col, 3)); g.setAttribute("aInfo", f(this.info, 2)); g.setAttribute("aRang", f(this.rang, 1));
      g.setIndex(this.idx); return g;
    }
  }
  return { Masse, teinte };
}

/* ---------- Une maison ---------- */
const MURS = ["#ddd6c8", "#cfc4b0", "#c9bfae", "#d8d3ca", "#b98a6c", "#c8a57e", "#bfb8ad"], TUILES = ["#965842", "#85503f", "#a0664a", "#4d5660", "#775041", "#5a5f66"], VOLETS = ["#5c7d86", "#3f6a72", "#7b3f38", "#8a8f86", "#5a7056", "#e4e2dc"];

export function batirMaison(S, V, p, soigne) {
  const m = p.m, mur = MURS[m.mur], tuile = TUILES[m.tuile], volet = VOLETS[m.volet], H = m.niveaux * 2.8 + (soigne ? 0.2 : 0), bourg = p.sorte === "bourg", hT = m.toit === "croupe" ? m.d * 0.3 : m.d * (bourg ? 0.42 : m.lucarnes ? 0.52 : 0.38);
  S.id = V.id = p.id; S.placer(m.x, m.z, p.a, 0.05); V.placer(m.x, m.z, p.a, 0.05);
  S.genre = 2; S.boite(0, 0, 0, m.w + (bourg ? 0 : 0.12), 0.45, m.d + 0.12, "#8f8a80"); S.boite(0, 0.45, 0, m.w, H - 0.45, m.d, mur);
  if (m.toit === "croupe") S.croupe(0, H, 0, m.w, m.d, hT, tuile); else S.pignon(0, H, 0, m.w, m.d, hT, tuile, mur, bourg ? 0.3 : 0.45);
  // Cheminée
  const cx = (m.w / 2 - 0.9) * -m.cote, cy = H + hT * 0.45; S.genre = 2;
  S.boite(cx, cy, -0.5, 0.75, hT * 0.55 + 1, 0.55, m.mur === 4 ? "#8a5a45" : "#a5705a", "#4a4541"); S.boite(cx, cy + hT * 0.55 + 1, -0.5, 0.95, 0.14, 0.75, "#8b867d");
  // Fenêtre : cadre, vitre, appui, volets
  const fen = (x, y, w, h, z, sens, avecVolets) => {
    const f = (e, x0, x1, y0, y1) => [[x0, y0, z + sens * e], [x1, y0, z + sens * e], [x1, y1, z + sens * e], [x0, y1, z + sens * e]], d = [0, 0, sens];
    S.genre = 2; S.face(f(0.03, x - w / 2 - 0.09, x + w / 2 + 0.09, y - 0.08, y + h + 0.08), "#ece9e2", d);
    V.face(f(0.05, x - w / 2, x + w / 2, y, y + h), "#2c3a44", d);
    S.face(f(0.065, x - 0.03, x + 0.03, y, y + h), "#ece9e2", d);
    if (soigne) { S.face(f(0.065, x - w / 2, x + w / 2, y + h * 0.62, y + h * 0.62 + 0.05), "#ece9e2", d); S.boite(x, y - 0.18, z + sens * 0.1, w + 0.3, 0.1, 0.26, "#bcb6aa"); }
    if (avecVolets) for (const s of [-1, 1]) { const a = x + s * (w / 2 + 0.12), b = a + s * w * 0.48; S.face(f(0.07, Math.min(a, b), Math.max(a, b), y - 0.04, y + h + 0.04), volet, d); if (soigne) for (let i = 1; i < 6; i++) S.face(f(0.08, Math.min(a, b) + 0.06, Math.max(a, b) - 0.06, y + (h * i) / 6, y + (h * i) / 6 + 0.04), "#2f525a", d); }
  };
  const flanc = (x, y, w, h, z) => { const s = Math.sign(x), f = (e, a, b, c, d) => [[x + s * e, c, a], [x + s * e, c, b], [x + s * e, d, b], [x + s * e, d, a]]; S.genre = 2; S.face(f(0.03, z - w / 2 - 0.09, z + w / 2 + 0.09, y - 0.08, y + h + 0.08), "#ece9e2", [s, 0, 0]); V.face(f(0.05, z - w / 2, z + w / 2, y, y + h), "#2c3a44", [s, 0, 0]); };
  const n = Math.max(2, Math.round(m.w / (bourg ? 2.9 : 3.1))), pas = m.w / n, porte = m.cote > 0 ? n - 1 : 0;
  for (let k = 0; k < m.niveaux; k++) for (let i = 0; i < n; i++) {
    const x = -m.w / 2 + pas * (i + 0.5), y = 0.95 + k * 2.8;
    if (k === 0 && i === porte) { S.genre = 2; S.face([[x - 0.62, 0.1, m.d / 2 + 0.04], [x + 0.62, 0.1, m.d / 2 + 0.04], [x + 0.62, 2.35, m.d / 2 + 0.04], [x - 0.62, 2.35, m.d / 2 + 0.04]], "#ece9e2", [0, 0, 1]); S.boite(x, 0.12, m.d / 2 + 0.03, 1, 2.1, 0.08, volet); V.face([[x - 0.25, 1.4, m.d / 2 + 0.09], [x + 0.25, 1.4, m.d / 2 + 0.09], [x + 0.25, 2, m.d / 2 + 0.09], [x - 0.25, 2, m.d / 2 + 0.09]], "#2c3a44", [0, 0, 1]); S.boite(x, 0, m.d / 2 + 0.55, 1.5, 0.16, 1.1, "#aaa49a"); if (!bourg) S.boite(x, 2.55, m.d / 2 + 0.5, 1.9, 0.12, 1.1, tuile); }
    else fen(x, y, 1.05, k === 0 || !bourg ? 1.25 : 1.4, m.d / 2, 1, pas > 2.4);
    if (k === 0 && !bourg && i === (n >> 1)) fen(x, 0.15, 2.1, 2.05, -m.d / 2, -1, false); else fen(x, y, 1, 1.2, -m.d / 2, -1, false);
  }
  if (!bourg) for (const s of [-1, 1]) { if (m.garage && s === m.cote) { if (m.niveaux > 1) flanc((s * m.w) / 2, 3.75, 1, 1.15, 0); } else for (let k = 0; k < m.niveaux; k++) flanc((s * m.w) / 2, 0.95 + k * 2.8, 1, 1.2, k ? 0 : 1.2); if (m.toit === "pignon" && hT > 2.6) flanc((s * m.w) / 2, H + 0.35, 0.7, 0.8, 0); }
  if (m.lucarnes) for (const x of [-m.w / 4, m.w / 4]) { S.genre = 2; S.boite(x, H + 0.4, m.d / 4 + 0.35, 1.5, 1.5, 1.7, mur); fen(x, H + 0.6, 0.9, 1.05, m.d / 4 + 1.2, 1, false); S.placer(m.x, m.z, p.a + Math.PI / 2, 0.05); S.pignon(-(m.d / 4 + 0.35), H + 1.9, x, 1.9, 1.5, 0.6, tuile, null, 0.18); S.placer(m.x, m.z, p.a, 0.05); }
  if (m.garage) {
    const gx = m.cote * (m.w / 2 + 1.7), z = m.d / 2 - 3; S.genre = 2; S.boite(gx, 0, z, 3.4, 2.5, 5.6, mur); S.pignon(gx, 2.5, z, 3.4, 5.6, 1.35, tuile, mur, 0.3);
    S.genre = 2; S.boite(gx, 0.08, z + 2.8, 2.5, 2.05, 0.1, "#d9d6cf"); for (let i = 1; i < 5; i++) S.boite(gx, 0.08 + i * 0.41, z + 2.86, 2.5, 0.035, 0.03, "#a9a59c");
  }
  S.id = V.id = 1023;
}

/* ---------- Ce qui entoure la maison sur sa parcelle ---------- */
export function amenagerJardin(S, p, alea, arbres, soigne) {
  const m = p.m, q = p.q, bourg = p.sorte === "bourg", mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pt = (u, v) => mel(mel(q[0], q[1], u), mel(q[3], q[2], u), v), rang = (x, z) => [m.x + x * Math.cos(p.a) + z * Math.sin(p.a), m.z - x * Math.sin(p.a) + z * Math.cos(p.a)];
  const verts = ["#6f8f4e", "#7c9a57", "#668748", "#86a05f", "#77934f"]; S.placer(0, 0, 0); S.id = 1023;
  if (!soigne) { S.genre = 3; S.face(q.map((a) => [a[0], 0.04, a[1]]), verts[Math.floor(alea() * 5)], [0, 1, 0]); }
  // Allées : du trottoir à la porte et au garage
  const avant = m.d / 2, recul = m.recul, allee = (x0, x1, c) => { S.placer(m.x, m.z, p.a); S.genre = 4; S.face([[x0, 0.07, avant], [x1, 0.07, avant], [x1, 0.07, avant + recul], [x0, 0.07, avant + recul]], c, [0, 1, 0]); };
  if (!bourg) {
    const n = Math.max(2, Math.round(m.w / 3.1)), px = -m.w / 2 + (m.w / n) * ((m.cote > 0 ? n - 1 : 0) + 0.5); allee(px - 0.6, px + 0.6, "#b3a894");
    if (m.garage) { const gx = m.cote * (m.w / 2 + 1.7); allee(gx - 1.4, gx + 1.4, "#a39d92"); if (alea() < 0.5 || soigne) voiture(S, m.x + gx * Math.cos(p.a) + (avant + 3.2) * Math.sin(p.a), m.z - gx * Math.sin(p.a) + (avant + 3.2) * Math.cos(p.a), p.a + Math.PI / 2, ["#7d2f2b", "#3f5870", "#c9c9c4", "#2f3336", "#8b8f8d"][Math.floor(alea() * 5)]); }
    S.placer(m.x, m.z, p.a); S.genre = 4; S.boite(0, 0, -avant - 1.6, Math.min(m.w * 0.7, 6), 0.12, 3.2, "#b9ab95"); // terrasse
    if (alea() < 0.45 || soigne) { S.genre = 0; S.tronc(-1, 0.12, -avant - 1.7, 0.08, 0.08, 0.7, 6, "#6d6257"); S.tronc(-1, 0.78, -avant - 1.7, 0.75, 0.75, 0.06, 10, "#d9d4ca"); }
  }
  // Haies en bordure
  S.placer(0, 0, 0); S.genre = 5; const haie = (a, b, hh) => { const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1, ex = (-dz / n) * 0.38, ez = (dx / n) * 0.38; S.prisme([[a[0] + ex, a[1] + ez], [b[0] + ex, b[1] + ez], [b[0] - ex, b[1] - ez], [a[0] - ex, a[1] - ez]], 0, hh, "#43602f", "#567840"); };
  const v0 = Math.min(0.9, (recul + 1) / p.fond);
  if (soigne || alea() < 0.62) haie(pt(0.03, 0.975), pt(0.97, 0.975), 1.5);
  if (soigne || alea() < 0.45) haie(pt(0.025, bourg ? 0.45 : v0), pt(0.025, 0.95), 1.3); if (soigne || alea() < 0.45) haie(pt(0.975, bourg ? 0.45 : v0), pt(0.975, 0.95), 1.3);
  if (!bourg && alea() < 0.5 && !soigne) { S.genre = 2; const a = pt(0.02, 0.012), b = pt(0.3, 0.012); S.prisme([a, b, [b[0], b[1] + 0.25], [a[0], a[1] + 0.25]], 0, 0.8, "#c3baab"); }
  const fondLibre = p.fond - recul - m.d;
  if (!bourg && !soigne && fondLibre > 13 && alea() < 0.2) { const c = rang(1.5, -avant - 8.2); S.placer(c[0], c[1], p.a); S.genre = 4; S.boite(0, 0, 0, 8.6, 0.1, 5, "#cfc7b8"); S.genre = 6; S.face([[-3.6, 0.13, -1.8], [3.6, 0.13, -1.8], [3.6, 0.13, 1.8], [-3.6, 0.13, 1.8]], "#4fb0c4", [0, 1, 0]); }
  else if (fondLibre > 9 && (alea() < 0.35 || soigne)) { const c = pt(0.2, 0.86); S.placer(c[0], c[1], p.a); S.genre = 2; S.boite(0, 0, 0, 2.6, 1.9, 2, "#8a6f52"); S.pignon(0, 1.9, 0, 2.6, 2, 0.7, "#6b5a49", "#8a6f52", 0.2); }
  if (soigne) { // potager et massifs
    const c = pt(0.74, 0.8); S.placer(c[0], c[1], p.a); S.genre = 0; for (let i = -1; i < 2; i++) { S.boite(i * 1.5, 0, 0, 1, 0.22, 3.6, "#6a4d36"); for (let k = -3; k < 4; k++) S.tronc(i * 1.5, 0.2, k * 0.48, 0.26, 0.04, 0.34, 5, k % 2 ? "#6c9440" : "#8bab4c"); }
    S.placer(m.x, m.z, p.a); for (let i = 0; i < 7; i++) S.tronc(-m.w / 2 + 0.5 + i * 0.72, 0, avant + 0.7, 0.32, 0.12, 0.5, 6, ["#5d8138", "#b9566b", "#e0b04a"][i % 3]);
  }
  const nb = bourg ? (alea() < 0.5 ? 1 : 0) : Math.floor(alea() * 3.4); if (!soigne) for (let i = 0; i < nb; i++) { const c = pt(0.14 + alea() * 0.72, 0.9 - alea() * Math.max(0, (fondLibre - 7) / p.fond)); arbres.push([c[0], c[1], bourg ? 2.6 + alea() * 1.5 : 3.4 + alea() * 2.8, alea()]); }
  S.placer(0, 0, 0);
}
export function voiture(S, x, z, a, couleur) {
  const g = S.genre; S.placer(x, z, a); S.genre = 0; S.boite(0, 0.28, 0, 4, 0.55, 1.7, couleur); S.prisme([[-1.5, -0.72], [0.9, -0.72], [0.9, 0.72], [-1.5, 0.72]], 0.83, 1.4, "#26313a", couleur);
  for (const i of [-1.25, 1.25]) for (const k of [-0.8, 0.8]) S.boite(i, 0, k, 0.62, 0.6, 0.18, "#1d1f21"); S.genre = g; S.placer(0, 0, 0);
}

/* ---------- Bâtiments publics ---------- */
export function batirLieux(S, V, L) {
  const vitre = (x, y, z, w, h, d) => V.face([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], "#2c3a44", d), pierre = "#cfc3ab", ardoise = "#4a535d";
  const place = (l) => { S.placer(l.x, l.z, l.a); V.placer(l.x, l.z, l.a); S.id = V.id = 1022; };
  { // Église : clocher à l'ouest, nef, bas-côtés, contreforts, abside
    place(L.eglise); S.genre = 4; S.face([[-33, 0.05, -24], [33, 0.05, -24], [33, 0.05, 24], [-33, 0.05, 24]], "#b4ab9b", [0, 1, 0]); S.genre = 3; S.face([[-30, 0.08, -21], [31, 0.08, -21], [31, 0.08, -10], [-30, 0.08, -10]], "#6f8f4e", [0, 1, 0]);
    S.genre = 2; S.boite(5, 0, 0, 26, 9, 9, pierre); S.pignon(5, 9, 0, 26, 9, 5, ardoise, pierre, 0.35); for (const s of [-1, 1]) { S.genre = 2; S.boite(6, 0, s * 6, 20, 4.4, 3.2, pierre); S.genre = 1; S.face([[-4.3, 6.3, s * 4.5], [16.3, 6.3, s * 4.5], [16.3, 4.3, s * 7.9], [-4.3, 4.3, s * 7.9]], ardoise, [0, 1, s], [0, 0, 4, 4]); S.genre = 2; for (let i = 0; i < 6; i++) { S.boite(-3.6 + i * 3.9, 0, s * 7.8, 0.7, 3.9, 0.9, "#bdb098"); if (i < 5) { vitre(-1.65 + i * 3.9, 1.3, s * 7.62, 0.9, 2.1, [0, 0, s]); vitre(-1.65 + i * 3.9, 6.6, s * 4.53, 0.8, 1.6, [0, 0, s]); } } }
    S.tronc(18, 0, 0, 4.3, 4.3, 7.4, 10, pierre); S.genre = 1; S.tronc(18, 7.4, 0, 4.7, 0, 3.6, 10, ardoise); S.genre = 2;
    S.boite(-11, 0, 0, 7, 19, 7, pierre); for (const s of [-1, 1]) for (const k of [-1, 1]) S.boite(-11 + s * 3.5, 0, k * 3.5, 1.1, 13, 1.1, "#bdb098"); S.boite(-11, 14.2, 0, 7.5, 0.4, 7.5, "#b3a68d"); S.boite(-11, 19, 0, 7.7, 0.5, 7.7, "#b3a68d");
    for (const s of [-1, 1]) for (const x of [-12.4, -9.6]) S.face([[x - 0.6, 15.2, s * 3.54], [x + 0.6, 15.2, s * 3.54], [x + 0.6, 18, s * 3.54], [x - 0.6, 18, s * 3.54]], "#37322d", [0, 0, s]);
    S.genre = 1; S.tronc(-11, 19.5, 0, 5, 0, 15, 4, ardoise); S.genre = 0; S.boite(-11, 34, 0, 0.18, 2.6, 0.18, "#c9a24a"); S.boite(-11, 35.3, 0, 1.3, 0.18, 0.18, "#c9a24a"); vitre(-11, 10.4, 3.55, 2, 2, [0, 0, 1]);
    S.genre = 2; S.face([[-14.54, 0.1, -1.3], [-14.54, 0.1, 1.3], [-14.54, 4, 1.3], [-14.54, 4, -1.3]], "#5a4230", [-1, 0, 0]);
  }
  { // École : deux ailes, préau, cour, marelle, horloge
    place(L.ecole); S.genre = 4; S.face([[-30, 0.05, -26], [30, 0.05, -26], [30, 0.05, 26], [-30, 0.05, 26]], "#a9a49b", [0, 1, 0]); S.genre = 3; S.face([[-30, 0.08, 12], [30, 0.08, 12], [30, 0.08, 26], [-30, 0.08, 26]], "#7c9a57", [0, 1, 0]);
    const brique = "#b46a4f"; S.genre = 2; S.boite(0, 0, -17, 44, 6.4, 9, brique); S.pignon(0, 6.4, -17, 44, 9, 3, "#8c4a37", brique); S.genre = 2; S.boite(0, 0, -16.6, 9, 8.6, 10.4, "#d9cdb6"); S.placer(L.ecole.x, L.ecole.z, L.ecole.a); S.pignon(0, 8.6, -16.6, 9, 10.4, 2.6, "#8c4a37", "#d9cdb6");
    S.genre = 2; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) for (const y of [1, 4]) { const x = s * (6.6 + i * 3.4); S.face([[x - 1.1, y - 0.15, -12.46], [x + 1.1, y - 0.15, -12.46], [x + 1.1, y + 1.75, -12.46], [x - 1.1, y + 1.75, -12.46]], "#ece9e2", [0, 0, 1]); vitre(x, y, -12.43, 1.9, 1.6, [0, 0, 1]); vitre(x, y, -21.55, 1.9, 1.6, [0, 0, -1]); }
    S.tronc(0, 6.6, -11.4, 0.01, 0.01, 0.01, 4, "#fff"); S.genre = 0; S.face(Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3927) * 0.95, 6.7 + Math.sin(i * 0.3927) * 0.95, -11.36]), "#f4f1ea", [0, 0, 1]); S.boite(0, 6.7, -11.34, 0.1, 0.75, 0.04, "#222"); S.boite(0.28, 6.66, -11.34, 0.5, 0.1, 0.04, "#222"); S.boite(0, 0.1, -11.35, 2.4, 2.8, 0.1, "#3f6a72");
    S.genre = 2; for (let i = 0; i < 6; i++) S.boite(-27.4, 0, -8 + i * 3.4, 0.25, 3, 0.25, "#6d6257"); S.boite(-25.6, 3, 0.5, 4.6, 0.25, 19, "#8c4a37", "#8c4a37", true);
    S.genre = 0; ["#e5b53a", "#d1604b", "#4c8fb0"].forEach((c, i) => { for (let k = 0; k < 3; k++) S.boite(8 + k * 1.3, 0.05, 2 + i * 1.3, 1.1, 0.03, 1.1, c); }); S.boite(17, 0.05, 5, 0.1, 2.4, 0.1, "#777"); S.boite(20, 0.05, 5, 0.1, 2.4, 0.1, "#777"); S.boite(18.5, 2.4, 5, 3.1, 0.12, 0.12, "#777");
    S.genre = 2; S.boite(0, 0, 26, 60, 0.9, 0.3, "#c3baab"); S.boite(30, 0, 0, 0.3, 0.9, 52, "#c3baab"); S.boite(-30, 0, 0, 0.3, 0.9, 52, "#c3baab");
  }
  for (const [cle, store, croix] of [["boulangerie", "#c5873b"], ["pharmacie", "#3a8a5f", 1]]) { // Commerces sous un logement
    place(L[cle]); S.genre = 4; S.face([[-7.3, 0.05, -7], [7.3, 0.05, -7], [7.3, 0.05, 8], [-7.3, 0.05, 8]], "#b4ab9b", [0, 1, 0]); S.genre = 2; S.boite(0, 0, 0, 12, 6.2, 9, croix ? "#d8d3ca" : "#c8a57e"); S.pignon(0, 6.2, 0, 12, 9, 3.6, "#4d5660", croix ? "#d8d3ca" : "#c8a57e");
    S.genre = 0; S.boite(0, 0.1, 4.5, 11, 3, 0.16, store); vitre(-2.6, 0.6, 4.6, 4.6, 2, [0, 0, 1]); vitre(3, 0.6, 4.6, 4, 2, [0, 0, 1]); S.genre = 2; for (const x of [-4, 0, 4]) { S.face([[x - 0.65, 3.9, 4.53], [x + 0.65, 3.9, 4.53], [x + 0.65, 5.5, 4.53], [x - 0.65, 5.5, 4.53]], "#ece9e2", [0, 0, 1]); vitre(x, 4, 4.56, 1.1, 1.4, [0, 0, 1]); }
    S.genre = 0; for (let i = 0; i < 11; i++) S.face([[-5.5 + i, 3.1, 4.6], [-4.5 + i, 3.1, 4.6], [-4.5 + i, 2.5, 6.2], [-5.5 + i, 2.5, 6.2]], i % 2 ? "#efeae0" : store, [0, 1, 0.4]);
    if (croix) { S.boite(6.7, 3.9, 4, 0.3, 2, 0.6, "#34a56b"); S.boite(6.7, 4.6, 4, 0.3, 0.6, 2, "#34a56b"); } else { S.tronc(-6.4, 3.6, 4.6, 0.1, 0.55, 0.5, 8, "#d8a24b"); }
  }
  { // Gare : bâtiment voyageurs, quai, marquise
    place(L.gare); S.genre = 4; S.boite(4, 0, -7.4, 74, 0.7, 5, "#b9b2a5"); S.boite(4, 0.7, -9.6, 74, 0.02, 0.35, "#e9e2cf"); S.genre = 2; S.boite(0, 0, 0, 20, 7, 8, "#d8c9a9"); S.pignon(0, 7, 0, 20, 8, 3, "#8c4a37", "#d8c9a9"); S.genre = 2; S.boite(14, 0, 0, 8, 4, 7, "#d8c9a9"); S.pignon(14, 4, 0, 8, 7, 2, "#8c4a37", "#d8c9a9");
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { vitre(-8 + i * 4, 1, s * 4.05, 1.5, 2.3, [0, 0, s]); vitre(-8 + i * 4, 4.5, s * 4.05, 1.3, 1.6, [0, 0, s]); } S.genre = 0; S.boite(4, 3.9, -6.6, 40, 0.2, 4.2, "#5e6f78", "#6d808a", true); for (let i = 0; i < 6; i++) S.boite(-14 + i * 7.2, 0.7, -7.6, 0.2, 3.2, 0.2, "#42525c");
  }
  { // Ferme : corps de logis, grange, hangar, silo, bottes de paille
    place(L.ferme); S.genre = 4; S.face([[-38, 0.05, -22], [38, 0.05, -22], [38, 0.05, 24], [-38, 0.05, 24]], "#a5977d", [0, 1, 0]); S.genre = 2; S.boite(-24, 0, 6, 8, 5, 19, "#c2ad8c"); S.placer(L.ferme.x, L.ferme.z, L.ferme.a + Math.PI / 2); S.pignon(-6, 5, -24, 19, 8, 3.4, "#8c4a37", "#c2ad8c"); place(L.ferme);
    S.genre = 2; S.boite(4, 0, -13, 34, 6.4, 13, "#a08562"); S.pignon(4, 6.4, -13, 34, 13, 4.6, "#6a6f73", "#a08562"); S.genre = 0; S.boite(4, 0.1, -6.4, 6, 5, 0.15, "#5b4632"); S.boite(-6, 0.1, -6.4, 3, 2.6, 0.15, "#5b4632"); S.boite(14, 0.1, -6.4, 3, 2.6, 0.15, "#5b4632");
    S.tronc(29, 0, -12, 3.1, 3.1, 11, 14, "#c4c9cb"); S.tronc(29, 11, -12, 3.3, 0, 2, 14, "#9fa6a9"); for (let i = 0; i < 7; i++) S.tronc(18 + (i % 4) * 2.6 + (i > 3 ? 1.3 : 0), i > 3 ? 1.9 : 0, 12, 1.2, 1.2, 1.9, 10, "#d2ac55", "#dfbf6d"); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) if (s < 0) { V.placer(L.ferme.x, L.ferme.z, L.ferme.a + Math.PI / 2); vitre(-13 + i * 3.4, 1, -19.95, 1.1, 1.4, [0, 0, 1]); V.placer(L.ferme.x, L.ferme.z, L.ferme.a); }
  }
  { place(L.bus); S.genre = 0; S.boite(0, 0.05, 0.6, 3.6, 2.4, 0.08, "#9fb7c0"); S.boite(0, 2.45, 0, 4, 0.12, 1.7, "#2f6f87", "#3b839d", true); S.boite(-1.8, 0.05, -0.6, 0.1, 2.4, 0.1, "#40515a"); S.boite(1.8, 0.05, -0.6, 0.1, 2.4, 0.1, "#40515a"); S.boite(0, 0.5, 0.3, 2.6, 0.1, 0.45, "#8a6f52"); }
  S.id = V.id = 1023; S.placer(0, 0, 0); V.placer(0, 0, 0);
}
