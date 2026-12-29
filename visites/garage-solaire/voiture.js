// Voiture électrique générique, 4,15 m, modélisée par sections : aucune marque, aucun modèle existant.
import * as THREE from "../../decouvrir/vendor/three.module.min.js";
import { Lot } from "./outils.js";

const AXE = 0.335, EMP = 1.29, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
const pont = (x) => { // hauteur du capot, de la ceinture puis du hayon
  if (x > 0.95) return mel(1.0, 0.8, ((x - 0.95) / 1.12) ** 1.7);
  return mel(1.0, 1.05, doux((0.95 - x) / 2.6));
};
const demi = (s) => s > 0.86 ? mel(0.79, 0.885, Math.sqrt(Math.max(0, 1 - ((s - 0.86) / 0.14) ** 2))) : 0.885 + 0.022 * Math.sin(Math.PI * borne((s - 0.05) / 0.75)) - 0.05 * (1 - doux(s / 0.2)) + 0.012 * doux((s - 0.6) / 0.08) * (1 - doux((s - 0.7) / 0.1));
const avant = (s) => 2.07 - 0.1 * (1 - doux(s / 0.28)) - 0.17 * borne((s - 0.55) / 0.45) ** 1.8;
const arriere = (s) => -2.06 + 0.1 * (1 - doux(s / 0.3)) + 0.12 * borne((s - 0.6) / 0.4) ** 1.6;
const puis = (v, e) => Math.sign(v) * Math.abs(v) ** e;

// angles répartis à pas constant le long du contour (demi-voiture, de l'avant vers l'arrière)
const NB = 230, ANGLES = (() => {
  const N = 6000, pts = [], cum = [0]; const p = (a) => [2.07 * puis(Math.cos(a), 0.44), 0.89 * puis(Math.sin(a), 0.5)];
  for (let i = 0; i <= N; i++) { pts.push(p((i / N) * Math.PI)); if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  const out = []; let j = 0; for (let k = 0; k <= NB; k++) { const c = (cum[N] * k) / NB; while (j < N && cum[j] < c) j++; out.push((j / N) * Math.PI); } return out;
})();
const angle = (u) => { const f = borne(u) * NB, i = Math.min(NB - 1, Math.floor(f)); return mel(ANGLES[i], ANGLES[i + 1], f - i); };
function flanc(u, s, cote = 1) {
  const a = angle(u), xa = avant(s), xr = arriere(s), c = (xa + xr) / 2, r = (xa - xr) / 2;
  const x = c + r * puis(Math.cos(a), 0.44), z = demi(s) * puis(Math.sin(a), 0.5);
  let bas = 0.2; for (const w of [EMP, -EMP]) { const d = Math.abs(x - w); if (d < 0.4 && z > 0.45) bas = Math.max(bas, AXE + Math.sqrt(0.16 - d * d)); }
  const haut = pont(x), y = bas + (haut - bas) * (s > 0.86 ? 0.86 + 0.14 * Math.sin(((s - 0.86) / 0.14) * Math.PI / 2) : s);
  return new THREE.Vector3(x, y, z * cote);
}
// habitacle : anneaux de la ceinture au toit
const vitre = (u, t, cote = 1) => {
  const a = angle(u), xa = mel(1.2, 0.22, t ** 0.92), xr = mel(-1.93, -1.6, t ** 1.6), c = (xa + xr) / 2, r = (xa - xr) / 2, x = c + r * puis(Math.cos(a), 0.5), z = mel(0.785, 0.6, t ** 1.15) * puis(Math.sin(a), 0.5);
  const k = borne((x + 1.6) / 1.8), toit = 1.485 + 0.055 * Math.sin(Math.PI * (0.25 + 0.5 * k));
  return new THREE.Vector3(x, mel(pont(x) - 0.02, toit, t), z * cote);
};
function nappe(f, us, ss, cote) { // surface paramétrée
  const pos = [], idx = [], n = ss.length; for (const u of us) for (const s of ss) { const p = f(u, s, cote); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; cote > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const suite = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mel(a, b, i / n)), US = suite(0, 1, NB);
const decolle = (f, e) => (u, s, c) => { const p = f(u, s, c), du = f(borne(u + 0.004), s, c).sub(f(borne(u - 0.004), s, c)), ds = f(u, borne(s + 0.01), c).sub(f(u, borne(s - 0.01), c)), n = ds.cross(du).normalize(); if (n.dot(new THREE.Vector3(p.x * 0.15, 0.1, p.z)) < 0) n.negate(); return p.addScaledVector(n, e); };
const uDe = (x) => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; flanc(m, 0.5).x > x ? a = m : b = m; } return (a + b) / 2; };

export function creerVoiture(env) {
  const g = new THREE.Group(), peinture = new THREE.MeshPhysicalMaterial({ color: "#0f3f95", metalness: 0.25, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06, vertexColors: true });
  const verre = new THREE.MeshPhysicalMaterial({ color: "#0b1118", roughness: 0.07, metalness: 0, clearcoat: 1, envMapIntensity: 1.5 }), sombre = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), clair = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.75 });
  const feux = new THREE.MeshStandardMaterial({ color: "#eef4fb", emissive: "#fff", emissiveIntensity: 0.25, roughness: 0.2 }), stop = new THREE.MeshStandardMaterial({ color: "#c01822", emissive: "#e01020", emissiveIntensity: 0.35, roughness: 0.25 });
  const caisse = new Lot(), noir = new Lot(), chrome = new Lot(), vitres = new Lot(), phares = new Lot(), arr = new Lot();
  const NO = "#15171a";
  for (const c of [1, -1]) {
    caisse.add(nappe(flanc, US, [...suite(0.1, 0.84, 16), ...suite(0.86, 1, 8)], c), "#fff");
    noir.add(nappe(flanc, US, [0, 0.05, 0.1], c), NO);
    caisse.add(nappe((u, k, s) => { const p = flanc(u, 1, s); p.z *= 1 - k; p.y += 0.035 * (1 - (1 - k) ** 2) * borne((2 - Math.abs(p.x)) / 0.5); return p; }, US, suite(0, 1, 8), c), "#fff");
    vitres.add(nappe(vitre, US, suite(0, 0.93, 12), c), "#fff");
    // pavillon peint, arrondi sur les bords
    caisse.add(nappe((u, k, s) => { const t = 0.93 + 0.07 * Math.min(1, k * 4), p = vitre(u, t, s), r = Math.max(0, k * 4 - 1) / 3; p.z *= 1 - r; p.x = mel(p.x, -0.65, r * 0.0); p.y += 0.03 * (1 - (1 - r) ** 2); return p; }, US, suite(0, 1, 14), c), "#fff");
    const V = decolle(vitre, 0.008), F = decolle(flanc, 0.006);
    caisse.add(nappe(V, suite(0.148, 0.172, 4), suite(0, 0.95, 10), c), "#fff"); // montant avant
    caisse.add(nappe((u, t, s) => V(u + (0.93 - t) * -0.05, t, s), suite(0.755, 0.845, 10), suite(0, 0.95, 10), c), "#fff"); // montant arrière
    noir.add(nappe(decolle(vitre, 0.004), suite(0.49, 0.508, 2), suite(0, 0.93, 6), c), "#050607");
    chrome.add(nappe(decolle(vitre, 0.007), suite(0.18, 0.77, 60), [0, 0.035], c), "#8e979f");
    for (const x of [0.92, -0.17, -1.12]) { const u = uDe(x); noir.add(nappe(decolle(flanc, 0.002), [u, u + 0.0022], suite(x < -1 ? 0.62 : 0.14, 0.97, 14), c), "#07142c"); }
    noir.add(nappe(decolle(flanc, 0.002), suite(uDe(0.92), uDe(-0.88), 40), [0.135, 0.143], c), "#07142c");
    phares.add(nappe(F, suite(0.055, 0.2, 18), suite(0.765, 0.815, 3), c), "#fff"); noir.add(nappe(decolle(flanc, 0.003), suite(0.045, 0.215, 18), suite(0.7, 0.835, 4), c), "#080b10");
    noir.add(nappe(F, suite(0, 0.12, 14), suite(0.13, 0.36, 4), c), NO); // entrée d'air
    arr.add(nappe(F, suite(0.845, 1, 20), suite(0.8, 0.85, 3), c), "#fff"); noir.add(nappe(decolle(flanc, 0.003), suite(0.835, 1, 20), suite(0.775, 0.875, 4), c), "#1a0508");
    noir.add(nappe(F, suite(0.9, 1, 12), suite(0.08, 0.3, 4), c), NO);
    for (const x of [0.02, -1.0]) { const p = flanc(uDe(x), 0.8, c); chrome.boite(0.2, 0.026, 0.03, [p.x, p.y, p.z + 0.012 * c], "#b9c2ca"); }
    // rétroviseur
    const b = new THREE.SphereGeometry(1, 20, 14); b.scale(0.075, 0.07, 0.115); caisse.add(b, "#fff", [0.74, 1.09, 0.985 * c]); noir.boite(0.05, 0.03, 0.14, [0.76, 1.03, 0.87 * c], NO);
    for (const w of [EMP, -EMP]) {
      const arc = new THREE.TorusGeometry(0.405, 0.024, 8, 48, Math.PI * 1.02); arc.rotateZ(-Math.PI * 0.01); arc.scale(1, 1, 1.5); noir.add(arc, NO, [w, AXE, 0.868 * c]);
    }
  }
  noir.boite(3.6, 0.5, 1.28, [0, 0.46, 0], "#08090b"); noir.boite(3.3, 0.06, 1.55, [0, 0.21, 0], "#0c0d10");
  for (const c of [1, -1]) noir.boite(1.62, 0.3, 0.5, [0, 0.4, 0.56 * c], "#08090b");
  noir.boite(0.52, 0.02, 0.05, [0.83, 1.005, 0.2], "#050607", [0, 0.12, 0]); noir.boite(0.52, 0.02, 0.05, [0.83, 1.005, -0.3], "#050607", [0, 0.12, 0]);
  chrome.boite(0.012, 0.11, 0.5, [2.085, 0.36, 0], "#dfe3e6"); chrome.boite(0.012, 0.11, 0.5, [-2.075, 0.62, 0], "#dfe3e6"); // plaques vierges
  const trappe = flanc(uDe(-1.62), 0.72, -1); noir.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), "#0a0c0f", [trappe.x, trappe.y, trappe.z], [Math.PI / 2, 0, 0]);
  const maille = (lot, mat) => { const m = lot.maille(mat); g.add(m); return m; };
  maille(caisse, peinture); maille(noir, sombre); maille(chrome, clair); const vm = maille(vitres, verre); vm.material = verre; maille(phares, feux); maille(arr, stop);
  // roues
  const pneu = new Lot(), jante = new Lot(), roues = [];
  const pr = [[0.215, -0.1], [0.3, -0.104], [0.325, -0.085], [0.335, -0.05], [0.335, 0.05], [0.325, 0.085], [0.3, 0.104], [0.215, 0.1]].map(([a, b]) => new THREE.Vector2(a, b));
  const lp = new THREE.LatheGeometry(pr, 48); lp.rotateX(Math.PI / 2); pneu.add(lp, "#17181a");
  const jr = [[0.222, -0.09], [0.225, 0.09], [0.212, 0.095], [0.2, 0.06], [0.195, -0.08]].map(([a, b]) => new THREE.Vector2(a, b)), lj = new THREE.LatheGeometry(jr, 40); lj.rotateX(Math.PI / 2); jante.add(lj, "#c8ced4");
  const disque = new THREE.CylinderGeometry(0.14, 0.14, 0.02, 32); disque.rotateX(Math.PI / 2); jante.add(disque, "#7b8288"); const fond = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32); fond.rotateX(Math.PI / 2); pneu.add(fond, "#0b0c0e", [0, 0, -0.03]);
  for (let i = 0; i < 5; i++) for (const d of [-0.13, 0.13]) { const a = (i / 5) * Math.PI * 2 + d; jante.boite(0.17, 0.028, 0.024, [Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0.074 - 0.012], "#d6dbe0", [0, 0, a - d * 0.55]); }
  const moyeu = new THREE.CylinderGeometry(0.045, 0.05, 0.035, 20); moyeu.rotateX(Math.PI / 2); jante.add(moyeu, "#a9b0b6", [0, 0, 0.07]);
  const gp = pneu.geometrie(), gj = jante.geometrie(), mj = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.34 });
  for (const x of [EMP, -EMP]) for (const c of [1, -1]) {
    const r = new THREE.Group(), t = new THREE.Group(); for (const [ge, m] of [[gp, sombre], [gj, mj]]) { const o = new THREE.Mesh(ge, m); o.castShadow = o.receiveShadow = true; t.add(o); }
    if (c < 0) t.rotation.y = Math.PI; r.add(t); r.position.set(x, AXE, 0.785 * c); r.userData = { x }; g.add(r); roues.push(r);
  }
  return { g, feux, stop, trappe, rouler: (a) => { for (const r of roues) r.rotation.z = -a; } };
}
