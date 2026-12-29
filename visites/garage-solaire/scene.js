// Une maquette sous un héliodon : l'arceau que les architectes utilisent pour rejouer la course du soleil.
// Unités : mètres du garage. x = est, z = sud, y = haut. La lampe suit la vraie position du soleil à la latitude de Tours.
import * as THREE from "../../decouvrir/vendor/three.module.min.js";
import { Lot, hasard, texture, grain } from "./outils.js";
import { creerVoiture } from "./voiture.js";

const RAD = Math.PI / 180, LAT = 47.39 * RAD, R = 12.6, SOL = -0.4, BX = 27, TX = 13.6, TZ = 13;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
const POLICE = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif';
const TONS = { soleil: "#f7a80a", batterie: "#1f6fd1", borne: "#c8262e", encre: "#14171c", nuit: "#0f3a80", panneau: "#12397c", frais: "#8a9099", abo: "#4b525c", elec: "#8a929d" };

/** Direction du soleil : heure solaire, déclinaison en degrés. */
export function soleilVers(h, decl, v = new THREE.Vector3()) {
  const w = (h - 12) * 15 * RAD, d = decl * RAD;
  return v.set(-Math.cos(d) * Math.sin(w), Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(w), Math.sin(LAT) * Math.cos(d) * Math.cos(w) - Math.cos(LAT) * Math.sin(d));
}
export const demiJour = (decl) => Math.acos(borne(-Math.tan(LAT) * Math.tan(decl * RAD), -1, 1)) / RAD / 15;

/* Garage : largeur, profondeur, mur, pente à 35° */
const G = { l: 8.8, z0: -4.8, z1: 1.6, mur: 2.65, pente: 35 * RAD, deb: 0.42, bord: 0.32 }; G.zc = (G.z0 + G.z1) / 2; G.demi = (G.z1 - G.z0) / 2; G.faite = G.mur + G.demi * Math.tan(G.pente); G.rampe = (G.demi + G.deb) / Math.cos(G.pente);
const PAN = { l: 1.134, L: 1.95, jeu: 0.028 };

function matieres() {
  const r = hasard(7);
  const enduit = texture(512, 512, (x, l, h) => { x.fillStyle = "#808080"; x.fillRect(0, 0, l, h); grain(x, l, h, r, 5200, ["#5e5e5e", "#a6a6a6", "#929292", "#6c6c6c"], 1, 6, 0.5); }, { brut: true, rep: [0.5, 0.5] });
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, ...o });
  return { mat: std(), enduit: std({ bumpMap: enduit, bumpScale: 1.6, roughness: 0.95 }), tuile: std({ roughness: 0.8 }), metal: std({ metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide }), lisse: std({ roughness: 0.4 }), verre: new THREE.MeshPhysicalMaterial({ color: "#1a2630", roughness: 0.08, clearcoat: 1, envMapIntensity: 1.4 }) };
}

function toiture(versSud) { // pan de tuiles : ondes et recouvrements réels, une teinte par tuile
  const l = G.l + 2 * G.bord, nC = 38, nR = 15, sous = 6, r = hasard(versSud ? 31 : 77), pos = [], col = [], nor = [], c = new THREE.Color(), teintes = ["#9c5138", "#a55a40", "#914830", "#ad6a4e", "#86422d", "#a05c48"];
  const onde = (k) => 0.05 * Math.abs(Math.cos((k / sous) * Math.PI)) ** 1.4, pt = (i, k, v, y) => [-l / 2 + ((i + k / sous) * l) / nC, y + onde(k), v];
  for (let j = 0; j < nR; j++) { const v0 = (j * G.rampe) / nR, v1 = ((j + 1.12) * G.rampe) / nR; for (let i = 0; i < nC; i++) { c.set(teintes[Math.floor(r() * 6)]).multiplyScalar(0.9 + r() * 0.2); const dh = r() * 0.012;
    for (let k = 0; k < sous; k++) { const A = pt(i, k, v0, 0.02), B = pt(i, k + 1, v0, 0.02), C = pt(i, k, v1, 0.055 + dh), D = pt(i, k + 1, v1, 0.055 + dh), e = pt(i, k, v1, 0.01), f = pt(i, k + 1, v1, 0.01);
      for (const p of [A, C, B, B, C, D, C, e, D, D, e, f]) { pos.push(...p); col.push(c.r, c.g, c.b); } } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

function garage(m, geoToits, solaire) {
  const g = new THREE.Group(), mur = new Lot(), bois = new Lot(), met = new Lot(), vit = new Lot(), lis = new Lot(), CH = "#efeadd", BR = "#a5563c", BO = "#6d4a31", y1 = G.mur, X = G.l / 2;
  // murs, soubassement et chaînages de brique
  const pig = new THREE.Shape([[G.z0, 0], [G.z1, 0], [G.z1, y1], [G.zc, G.faite], [G.z0, y1]].map((p) => new THREE.Vector2(-p[0], p[1])));
  for (const s of [-1, 1]) { const e = new THREE.ExtrudeGeometry(pig, { depth: 0.22, bevelEnabled: false }); e.rotateY(Math.PI / 2); mur.add(e, CH, [s > 0 ? X - 0.22 : -X, 0, 0]); }
  mur.boite(G.l - 0.3, y1, 0.22, [0, y1 / 2, G.z0 + 0.11], CH);
  const O = [0.72, 3.72, 2.3]; // baie de la porte
  mur.boite(O[0] + X - 0.2, y1, 0.22, [(-X + 0.2 + O[0]) / 2, y1 / 2, G.z1 - 0.11], CH); mur.boite(X - O[1] - 0.2, y1, 0.22, [(O[1] + X - 0.2) / 2, y1 / 2, G.z1 - 0.11], CH); mur.boite(O[1] - O[0], y1 - O[2], 0.22, [(O[0] + O[1]) / 2, (y1 + O[2]) / 2, G.z1 - 0.11], CH);
  const r = hasard(5), brique = (l, h, p, pos) => { bois.boite(l, h, p, pos, new THREE.Color(BR).multiplyScalar(0.82 + r() * 0.36)); };
  for (let k = 0; k < 13; k++) { const y = 0.1 + k * 0.2, a = k % 2 ? 0.46 : 0.3, b = k % 2 ? 0.3 : 0.46; for (const s of [-1, 1]) for (const [z, d] of [[G.z1, 1], [G.z0, -1]]) { brique(a, 0.185, 0.05, [s * (X - a / 2 + 0.02), y, z + 0.012 * d]); brique(0.05, 0.185, b, [s * (X + 0.012), y, z - (b / 2 - 0.02) * d]); } }
  for (let k = 0; k < 13; k++) brique(0.225, 0.3, 0.05, [O[0] + 0.12 + k * 0.23, O[2] + 0.15, G.z1 + 0.012]);
  for (let k = 0; k < 11; k++) for (const x of [O[0] - 0.09, O[1] + 0.09]) brique(0.18, 0.2, 0.05, [x, 0.11 + k * 0.21, G.z1 + 0.012]);
  // porte sectionnelle en bois
  for (let k = 0; k < 6; k++) { bois.boite(O[1] - O[0], 0.375, 0.07, [(O[0] + O[1]) / 2, 0.19 + k * 0.383, G.z1 - 0.14], "#3f6d68"); for (let j = 0; j < 4; j++) bois.boite(0.62, 0.23, 0.02, [O[0] + 0.375 + j * 0.75, 0.19 + k * 0.383, G.z1 - 0.1], "#4a7b75"); }
  met.boite(0.3, 0.03, 0.05, [(O[0] + O[1]) / 2, 0.62, G.z1 - 0.07], "#cfd4d8");
  // fenêtre du pignon et lucarne
  for (const [z, y, l, h] of [[-1.6, 1.55, 1.1, 0.95], [G.zc, 3.75, 0.7, 0.6]]) { vit.boite(0.04, h, l, [X + 0.01, y, z], "#fff"); for (const [dy, dz, a, b] of [[h / 2, 0, 0.08, l + 0.16], [-h / 2, 0, 0.08, l + 0.16], [0, l / 2, h, 0.08], [0, -l / 2, h, 0.08], [0, 0, h, 0.045]]) bois.boite(0.07, a, b, [X + 0.03, y + dy, z + dz], "#f6f3ea"); bois.boite(0.16, 0.05, l + 0.3, [X + 0.07, y - h / 2 - 0.06, z], BR); }
  // charpente apparente, rives et gouttières
  for (const s of [-1, 1]) { const pan = (s2) => { const c = Math.cos(G.pente), si = Math.sin(G.pente), L = G.rampe / 2; bois.boite(0.05, 0.2, G.rampe + 0.05, [s * (X + G.bord - 0.02), G.faite - si * L - 0.04, G.zc + s2 * c * L], "#f3efe4", [s2 * G.pente, 0, 0]); }; pan(1); pan(-1); }
  for (let k = 0; k < 15; k++) { const x = -X + 0.1 + (k * (G.l - 0.2)) / 14; for (const s of [-1, 1]) bois.boite(0.08, 0.13, 0.62, [x, y1 - 0.23, (s > 0 ? G.z1 + 0.12 : G.z0 - 0.12)], BO, [s * G.pente, 0, 0]); }
  const bas = G.faite - G.rampe * Math.sin(G.pente);
  for (const s of [-1, 1]) { const z = G.zc + s * (G.demi + G.deb + 0.05), gt = new THREE.CylinderGeometry(0.075, 0.075, G.l + 2 * G.bord, 14, 1, true, 0, Math.PI); gt.rotateZ(-Math.PI / 2); met.add(gt, "#9aa3a8", [0, bas + 0.02, z]); met.tube([-X - 0.18, bas - 0.03, z], [-X - 0.1, bas - 0.35, (s > 0 ? G.z1 + 0.08 : G.z0 - 0.08)], 0.035, "#9aa3a8"); met.tube([-X - 0.1, bas - 0.35, (s > 0 ? G.z1 + 0.08 : G.z0 - 0.08)], [-X - 0.1, 0.05, (s > 0 ? G.z1 + 0.08 : G.z0 - 0.08)], 0.035, "#9aa3a8"); }
  for (let k = 0; k < 24; k++) { const f = new THREE.CylinderGeometry(0.105, 0.115, 0.44, 10, 1, false, 0, Math.PI); f.rotateZ(Math.PI / 2); mur.add(f, new THREE.Color("#9a5039").multiplyScalar(0.88 + r() * 0.2), [-X - G.bord + 0.2 + (k * (G.l + 2 * G.bord - 0.4)) / 23, G.faite + 0.045, G.zc]); }
  // dalle et borne murale
  mur.boite(4.6, 0.06, 3.9, [1.7, 0.03, 3.5], "#bdb8ab"); for (let k = 0; k < 4; k++) bois.boite(0.02, 0.004, 3.9, [0.25 + k * 1.1, 0.062, 3.5], "#8d897e");
  lis.boite(0.26, 0.4, 0.12, [0.28, 1.35, G.z1 + 0.07], "#f7f7f4"); lis.boite(0.17, 0.22, 0.02, [0.28, 1.4, G.z1 + 0.135], TONS.encre);
  // cuve à eau, bûches, banc
  const cu = new THREE.CylinderGeometry(0.33, 0.3, 0.95, 22); mur.add(cu, "#3c5a4c", [-X - 0.52, 0.48, G.z1 - 0.15]); for (const y of [0.2, 0.75]) { const c = new THREE.TorusGeometry(0.335, 0.014, 6, 28); c.rotateX(Math.PI / 2); met.add(c, "#8d9698", [-X - 0.52, y, G.z1 - 0.15]); }
  for (let k = 0; k < 24; k++) { const b = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 9); b.rotateZ(Math.PI / 2); bois.add(b, new THREE.Color(k % 3 ? "#8a6547" : "#a37c56").multiplyScalar(0.85 + r() * 0.3), [X + 0.32, 0.11 + Math.floor(k / 6) * 0.185, -4.2 + (k % 6) * 0.21 + (Math.floor(k / 6) % 2) * 0.1]); }
  if (!solaire) { lis.boite(0.42, 0.62, 0.16, [-0.55, 1.35, G.z1 + 0.08], "#d9dbd6"); lis.boite(0.22, 0.12, 0.02, [-0.55, 1.5, G.z1 + 0.165], "#a9c48b"); lis.boite(0.3, 0.02, 0.02, [-0.55, 1.28, G.z1 + 0.165], "#8b8f8a"); bois.tube([-0.55, 0, G.z1 + 0.06], [-0.55, 1.05, G.z1 + 0.06], 0.035, TONS.borne); lis.tube([-0.34, 1.35, G.z1 + 0.05], [0.16, 1.35, G.z1 + 0.05], 0.018, "#e8e8e4"); }
  g.add(mur.maille(m.enduit), bois.maille(m.mat), met.maille(m.metal), vit.maille(m.verre), lis.maille(m.lisse));
  const sud = new THREE.Group(), nord = new THREE.Group(); sud.position.set(0, G.faite, G.zc); sud.rotation.x = G.pente; nord.position.copy(sud.position); nord.rotation.set(G.pente, Math.PI, 0, "YXZ");
  for (const [o, i] of [[sud, 0], [nord, 1]]) { const t = new THREE.Mesh(geoToits[i], m.tuile); t.castShadow = t.receiveShadow = true; o.add(t); const f = new THREE.Mesh(new THREE.BoxGeometry(G.l + 2 * G.bord - 0.06, 0.05, G.rampe - 0.05), m.sousToit ||= new THREE.MeshStandardMaterial({ color: "#5d4331", roughness: 0.9 })); f.position.set(0, -0.03, G.rampe / 2); f.castShadow = true; o.add(f); g.add(o); }
  return { g, sud };
}

const ROUTE = new THREE.CatmullRomCurve3([[-1.4, 4.75], [1.6, 4.75], [5, 4.6], [7.4, 2.7], [8.1, -0.6], [7.7, -4], [5.7, -6.7], [1.8, -7.8], [-2.8, -7.7], [-6.2, -6.2], [-8, -3.2], [-8.1, 0.4], [-6.8, 3.3], [-4.2, 4.7]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
ROUTE.arcLengthDivisions = 600; const LONG = ROUTE.getLength();
const uPres = (x, z) => { let m = 1e9, u = 0; for (let i = 0; i < 1200; i++) { const p = ROUTE.getPointAt(i / 1200), d = Math.hypot(p.x - x, p.z - z); if (d < m) { m = d; u = i / 1200; } } return u; };
const U0 = uPres(1.75, 4.75), UB = uPres(8.1, -0.6);

function terrain(m, r0, avecRoute) {
  const r = hasard(avecRoute ? 11 : 12), N = 1024, e = N / (2 * r0), px = (v) => (v + r0) * e;
  const t = texture(N, N, (x) => {
    x.fillStyle = "#7d8f4c"; x.fillRect(0, 0, N, N); grain(x, N, N, r, 9000, ["#6c7f3e", "#8d9d58", "#74873f", "#9aa468", "#61743a"], 1, 5, 0.55);
    x.save(); x.beginPath(); x.moveTo(px(-12), px(6.9)); x.quadraticCurveTo(px(0), px(6.3), px(12), px(6.9)); x.lineTo(px(12), px(12)); x.lineTo(px(-12), px(12)); x.clip(); x.fillStyle = "#c2a04a"; x.fillRect(0, 0, N, N); grain(x, N, N, r, 7000, ["#d2b25c", "#ab8a3b", "#c9a851"], 1, 4, 0.6); x.strokeStyle = "#8f7433"; x.lineWidth = 3; x.globalAlpha = 0.45; for (let k = 0; k < 18; k++) { x.beginPath(); x.moveTo(px(-12), px(6.7 + k * 0.32)); x.lineTo(px(12), px(6.7 + k * 0.32)); x.stroke(); } x.restore();
    x.lineCap = "round"; x.strokeStyle = "#a99b7f"; x.globalAlpha = 0.35; x.lineWidth = 2.9 * e; const P = avecRoute ? ROUTE.getSpacedPoints(160) : [new THREE.Vector3(-3, 0, 4.75), new THREE.Vector3(3, 0, 4.75), new THREE.Vector3(5, 0, 6.4), new THREE.Vector3(5.6, 0, 11)]; const trace = () => { x.beginPath(); P.forEach((p, i) => x[i ? "lineTo" : "moveTo"](px(p.x), px(p.z))); x.stroke(); }; trace(); x.globalAlpha = 1;
    x.strokeStyle = "#b7ab93"; x.lineWidth = 2.25 * e; trace(); x.save(); const c = document.createElement("canvas"); c.width = c.height = N; const y = c.getContext("2d"); grain(y, N, N, r, 16000, ["#d2c8b2", "#978c76", "#c3b79f", "#8a806c"], 0.8, 2.4, 0.8); y.globalCompositeOperation = "destination-in"; y.lineCap = "round"; y.lineJoin = "round"; y.lineWidth = 2.25 * e; y.beginPath(); P.forEach((p, i) => y[i ? "lineTo" : "moveTo"](px(p.x), px(p.z))); y.stroke(); x.drawImage(c, 0, 0); x.restore();
    x.strokeStyle = "#8f8a5c"; x.globalAlpha = 0.5; x.lineWidth = 0.4 * e; trace(); x.globalAlpha = 1;
  });
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.98 }), g = new THREE.Group(), top = new THREE.Mesh(new THREE.CircleGeometry(r0, 96), mat); top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
  const cote = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, 0.42, 96, 1, true), new THREE.MeshStandardMaterial({ map: texture(1024, 64, (x, l, h) => { x.fillStyle = "#6b4a32"; x.fillRect(0, 0, l, h); grain(x, l, h, r, 1600, ["#7c5a3f", "#573a26", "#8c6a4b", "#a08a6e"], 1, 6, 0.6); x.fillStyle = "#6d8538"; x.fillRect(0, 0, l, 9); }), roughness: 1 })); cote.position.y = -0.21; cote.castShadow = true; g.add(top, cote);
  return { g, mat };
}

function arbres(m, liste) { // tronc et branches fixes, feuillage à part : il tombe en hiver
  const bois = new Lot(), feuilles = []; const r = hasard(3);
  for (const [x, z, h] of liste) {
    const bout = []; const pousse = (a, dir, L, e, n) => { const b = a.clone().addScaledVector(dir, L); bois.tube(a.toArray(), b.toArray(), e, "#6a5140", e * 0.66, 7); if (n === 0) { bout.push(b); return; } for (let k = 0; k < 3; k++) { const d = dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.35, r() - 0.5).multiplyScalar(1.45)).normalize(); pousse(b, d, L * (0.62 + r() * 0.18), e * 0.62, n - 1); } };
    pousse(new THREE.Vector3(x, 0, z), new THREE.Vector3(r() * 0.12 - 0.06, 1, r() * 0.12 - 0.06).normalize(), h * 0.38, 0.045 * h, 3);
    for (const b of bout) for (let k = 0; k < 2; k++) feuilles.push([b.x + (r() - 0.5) * 0.4, b.y + (r() - 0.4) * 0.3, b.z + (r() - 0.5) * 0.4, (0.16 + r() * 0.13) * h * 0.42, r()]);
  }
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), f = seen[k] ||= 0.72 + r() * 0.5; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }), f = new THREE.InstancedMesh(geo, mat, feuilles.length), o = new THREE.Object3D(), c = new THREE.Color(); f.castShadow = f.receiveShadow = true; f.frustumCulled = false;
  let vu = -1; const regler = (k) => { if (Math.abs(k - vu) < 0.004) return; vu = k; feuilles.forEach(([x, y, z, s, a], i) => { o.position.set(x, y, z); o.rotation.set(a * 6, a * 17, a * 3); o.scale.setScalar(Math.max(0.0001, s * doux(k * 1.5 - a * 0.5))); o.updateMatrix(); f.setMatrixAt(i, o.matrix); }); f.instanceMatrix.needsUpdate = true; };
  feuilles.forEach((q, i) => f.setColorAt(i, c.setHSL(0.225 + q[4] * 0.05, 0.36 + q[4] * 0.12, 0.27 + q[4] * 0.12))); regler(1);
  const g = new THREE.Group(); g.add(bois.maille(m.mat), f); return { g, regler, mat };
}

function epis(rayon) { // champ devant la route
  const r = hasard(21), pts = []; for (let k = 0; k < 13; k++) for (let x = -rayon; x < rayon; x += 0.19) { const z = 6.95 + k * 0.32; if (Math.hypot(x, z) < rayon - 0.15) pts.push([x + r() * 0.1, z + r() * 0.06, r()]); }
  const g = new THREE.ConeGeometry(0.055, 0.46, 5); g.translate(0, 0.23, 0); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.95 }), pts.length), o = new THREE.Object3D(), c = new THREE.Color();
  pts.forEach(([x, z, a], i) => { o.position.set(x, 0, z); o.rotation.set((a - 0.5) * 0.3, a * 6, (a - 0.5) * 0.3); o.scale.set(1, 0.7 + a * 0.6, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHSL(0.115 + a * 0.02, 0.5, 0.46 + a * 0.12)); }); m.castShadow = m.receiveShadow = true; return m;
}

function socle(r1, r2, gradue) {
  const g = new THREE.Group(), N = 2048, m = new THREE.MeshStandardMaterial({ roughness: 0.62, map: texture(N, N, (x) => {
    x.fillStyle = "#191d24"; x.fillRect(0, 0, N, N); if (!gradue) return; x.translate(N / 2, N / 2); const e = N / 2 / r2;
    for (let a = 0; a < 360; a += 5) { x.save(); x.rotate(a * RAD); x.fillStyle = a % 45 ? "#c9ced6" : "#ffcf1f"; const L = a % 45 ? (a % 15 ? 0.22 : 0.42) : 0.62; x.fillRect(-1.5 - (a % 45 ? 0 : 2), -(r1 + 0.16 + L) * e, a % 45 ? 3 : 7, L * e); x.restore(); }
    x.textAlign = "center"; x.textBaseline = "middle"; for (const [a, t] of [[0, "NORD"], [90, "EST"], [180, "SUD"], [270, "OUEST"]]) { x.save(); x.rotate(a * RAD); x.translate(0, -(r1 + 1.28) * e); if (a !== 0) x.rotate(Math.PI); if (a === 0) x.rotate(Math.PI); x.fillStyle = "#ffcf1f"; x.font = `700 ${0.72 * e}px ${POLICE}`; x.fillText(t, 0, 0); x.restore(); }
  }) });
  const c = new THREE.Mesh(new THREE.CircleGeometry(r2, 128), m); c.rotation.x = -Math.PI / 2; c.position.y = SOL; c.receiveShadow = true;
  const b = new THREE.Mesh(new THREE.CylinderGeometry(r2, r2 - 0.12, 0.5, 128, 1, true), new THREE.MeshStandardMaterial({ color: "#14171c", roughness: 0.5 })); b.position.y = SOL - 0.25; g.add(c, b); return g;
}

export function creerScene(hote, { calme = false, surTrame } = {}) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }), el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.toneMapping = THREE.NeutralToneMapping; rendu.toneMappingExposure = 1; hote.append(el);
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 260), m = matieres();
  // éclairage d'atelier pour les reflets
  { const s = new THREE.Scene(), b = (c, i, p, t) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...t), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); o.position.set(...p); s.add(o); }; s.background = new THREE.Color("#8b8a80"); b("#fff", 5, [0, 9, 2], [9, 0.2, 5]); b("#cfe0ff", 2.2, [-10, 4, 0], [0.2, 5, 9]); b("#ffe3a0", 2.6, [10, 3, 4], [0.2, 4, 8]); b("#fff", 1.6, [0, 4, 11], [14, 2, 0.2]); b("#3b3428", 1, [0, -6, 0], [40, 0.2, 40]); const pm = new THREE.PMREMGenerator(rendu); monde.environment = pm.fromScene(s, 0.05).texture; pm.dispose(); }
  const ciel = new THREE.HemisphereLight("#dfe9ff", "#a08a5a", 1), soleil = new THREE.DirectionalLight("#fff", 3); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.normalBias = 0.035; soleil.shadow.bias = -0.0006; soleil.shadow.radius = 2.2;
  monde.add(ciel, soleil, soleil.target);

  /* ---- Maquette A : le solaire, sur son plateau tournant ---- */
  const A = new THREE.Group(), toits = [toiture(true), toiture(false)], gA = garage(m, toits, true), tA = terrain(m, 11, true);
  A.add(tA.g, gA.g); const champ = epis(11); A.add(champ);
  const bois = arbres(m, [[-9.6, -3.9, 2.9], [-7.9, -7.6, 3.3], [-3.6, -9.6, 3], [1.6, -10, 3.4], [6.6, -8.4, 3.1], [9.6, -4.6, 2.7], [-5.9, -3.6, 2.1]]); A.add(bois.g);
  { const cl = new Lot(); for (let a = 128; a <= 236; a += 4) { const p = (d) => [Math.sin(d * RAD) * 10.75, 0, Math.cos(d * RAD) * 10.75], q = p(a), n = p(a + 4); cl.boite(0.08, 0.8, 0.08, [q[0], 0.4, q[2]], "#8d7354"); if (a < 236) for (const y of [0.35, 0.66]) cl.tube([q[0], y, q[2]], [n[0], y, n[2]], 0.022, "#a08561", 0.022, 6); } A.add(cl.maille(m.mat)); }
  const solaire = new THREE.Group(); monde.add(solaire); solaire.add(A, socle(11, 13.4, true)); // s'abaisse quand on passe à l'autre solution

  /* panneaux : palette, vol, toit */
  const MAX = 14, cellules = texture(384, 640, (x, l, h) => { x.fillStyle = "#c7ced8"; x.fillRect(0, 0, l, h); const nx = 6, ny = 22, a = (l - 16) / nx, b = (h - 24) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const y = 8 + j * b + (j >= ny / 2 ? 8 : 0); x.fillStyle = (i + j) % 2 ? "#0f2c61" : "#102f69"; x.fillRect(8 + i * a + 1.2, y + 1, a - 2.4, b - 2); x.strokeStyle = "#5f7fb580"; x.lineWidth = 1; for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(8 + i * a + (k * a) / 5, y); x.lineTo(8 + i * a + (k * a) / 5, y + b); x.stroke(); } } });
  const gCadre = new THREE.BoxGeometry(PAN.l, 0.04, PAN.L), gFace = new THREE.PlaneGeometry(PAN.l - 0.03, PAN.L - 0.03); gFace.rotateX(-Math.PI / 2); gFace.translate(0, 0.0215, 0);
  const cadres = new THREE.InstancedMesh(gCadre, new THREE.MeshStandardMaterial({ color: "#1b1f26", metalness: 0.7, roughness: 0.4 }), MAX), faces = new THREE.InstancedMesh(gFace, new THREE.MeshPhysicalMaterial({ map: cellules, roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }), MAX);
  cadres.castShadow = true; faces.receiveShadow = cadres.receiveShadow = true; cadres.frustumCulled = faces.frustumCulled = false; A.add(cadres, faces);
  const PALX = -5.95, PALZ = -0.4; { const p = new Lot(); for (const z of [-0.8, 0, 0.8]) p.boite(1.2, 0.09, 0.14, [PALX, 0.06, PALZ + z], "#a98255"); for (let k = 0; k < 7; k++) p.boite(0.13, 0.03, 1.95, [PALX - 0.54 + k * 0.18, 0.12, PALZ], "#bd9663"); A.add(p.maille(m.mat)); }
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.045), new THREE.MeshStandardMaterial({ color: "#c4cad0", metalness: 0.8, roughness: 0.35 }), 4); rails.castShadow = true; rails.frustumCulled = false; gA.sud.add(rails); gA.sud.updateMatrix();
  const qToit = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), G.pente), qPlat = new THREE.Quaternion(), O = new THREE.Object3D(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), pas = PAN.l + PAN.jeu;
  function poserPanneaux(nf, pose) { // nf : taille visée ; pose : nombre de panneaux déjà en place, le reste dort sur la palette
    const n = Math.round(nf), r1 = Math.ceil(n / 2), x0 = -((nf / 2 + 0.25 - 1) * pas) / 2;
    for (let i = 0; i < MAX; i++) {
      const r = i < r1 ? 0 : 1, c = r ? i - r1 : i, t = i < n ? doux((pose - i) / 1.7) : 0;
      V.set(PALX, 0.17 + (MAX - 1 - i) * 0.047, PALZ); V2.set(x0 + c * pas, 0.17, 0.32 + PAN.L / 2 + r * (PAN.L + 0.05)).applyMatrix4(gA.sud.matrix);
      O.position.lerpVectors(V, V2, t); O.position.y += Math.sin(Math.PI * t) * 2.6; O.quaternion.slerpQuaternions(qPlat, qToit, doux(t * 1.2)); O.scale.setScalar(1); O.updateMatrix(); cadres.setMatrixAt(i, O.matrix); faces.setMatrixAt(i, O.matrix);
    }
    cadres.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = true;
    for (let j = 0; j < 4; j++) { const r = j >> 1, nb = Math.max(0, Math.min(pose < 0.2 ? 0 : pose + 0.6, n) - (r ? r1 : 0)), l = Math.min(nb, r ? n - r1 : r1) * pas; O.position.set(x0 - pas / 2 + l / 2, 0.115, 0.32 + r * (PAN.L + 0.05) + (j % 2 ? 1.5 : 0.45)); O.quaternion.identity(); O.scale.set(Math.max(0.001, l), 1, 1); O.updateMatrix(); rails.setMatrixAt(j, O.matrix); } rails.instanceMatrix.needsUpdate = true;
  }

  /* batterie fixe : une armoire dont la vitre montre le niveau */
  const bat = new THREE.Group(); bat.position.set(-1.75, 0.06, G.z1 + 0.3); A.add(bat); const corpsB = new THREE.Group(); bat.add(corpsB);
  { const b = new Lot(); b.boite(1.5, 0.1, 0.62, [0, 0.0, 0], "#a9a59a"); A.userData.dalleBat = b.maille(m.mat); bat.add(A.userData.dalleBat);
    const c = new Lot(); c.boite(1.06, 2.02, 0.5, [0, 1.06, 0], "#eceeec"); c.boite(1.1, 0.05, 0.54, [0, 2.09, 0], "#c9cdcd"); for (let k = 0; k < 5; k++) c.boite(0.012, 0.03, 0.34, [0.535, 0.3 + k * 0.06, 0], "#9aa0a0"); corpsB.add(c.maille(m.lisse)); const f = new Lot(); f.boite(0.78, 1.56, 0.03, [0, 1.08, 0.25], "#1a1f27"); corpsB.add(f.maille(m.lisse)); }
  const jauge = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1, 0.03), new THREE.MeshStandardMaterial({ color: "#2f8bff", emissive: "#1f78f0", emissiveIntensity: 0.9, roughness: 0.4 })); jauge.position.z = 0.262; corpsB.add(jauge);
  { const t = new Lot(); for (let k = 1; k < 10; k++) t.boite(k % 5 ? 0.12 : 0.24, 0.012, 0.012, [0.33 - (k % 5 ? 0.06 : 0.12), 0.36 + k * 0.144, 0.282], "#e9eef5"); corpsB.add(t.maille(m.lisse, false)); }
  const ond = new Lot(); ond.boite(0.62, 0.42, 0.18, [0, 0, 0], "#f3f4f2"); ond.boite(0.2, 0.09, 0.01, [0.12, 0.06, 0.095], TONS.encre); ond.tube([0.2, 0.2, 0], [0.2, 0.75, 0], 0.022, "#303640"); ond.tube([0.31, 0, -0.03], [1.15, 0, -0.03], 0.018, "#303640"); const onduleur = ond.maille(m.lisse); onduleur.position.set(-0.75, 1.55, G.z1 + 0.1); A.add(onduleur);

  /* voitures et câbles */
  const v1 = creerVoiture(), v2 = creerVoiture(); A.add(v1.g);
  const cableDe = (a, b) => { const c = new THREE.CatmullRomCurve3([a, V.lerpVectors(a, b, 0.12).clone().add(new THREE.Vector3(0, -0.75, 0.12)), new THREE.Vector3(mel(a.x, b.x, 0.45), 0.09, mel(a.z, b.z, 0.4)), new THREE.Vector3(mel(a.x, b.x, 0.8), 0.14, mel(a.z, b.z, 0.72)), b]); const o = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.022, 8), new THREE.MeshStandardMaterial({ color: "#ff7a1a", roughness: 0.5, emissive: "#ff5a00", emissiveIntensity: 0 })); o.castShadow = true; return o; };
  const garee = (g) => { const p = ROUTE.getPointAt(U0); g.position.set(p.x, 0.06, p.z - 0.15); }; const tr = v1.trappe; const pGare = ROUTE.getPointAt(U0); const cable = cableDe(new THREE.Vector3(0.28, 1.2, G.z1 + 0.13), new THREE.Vector3(pGare.x + tr.x, tr.y + 0.06, pGare.z - 0.15 + tr.z - 0.03)); A.add(cable);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.025, 0.012), new THREE.MeshStandardMaterial({ color: "#111", emissive: "#38e08a", emissiveIntensity: 1 })); led.position.set(0.28, 1.22, G.z1 + 0.135); A.add(led);

  /* borne publique, sur le bord de la route */
  const pub = new THREE.Group(); { const b = new Lot(); b.boite(0.9, 0.12, 0.8, [0, 0.06, 0], "#b7b3a8"); b.boite(0.5, 1.9, 0.36, [0, 1.05, 0], "#f4f4f1"); b.boite(0.52, 0.5, 0.38, [0, 1.76, 0], TONS.borne); b.boite(0.3, 0.24, 0.02, [0, 1.36, 0.19], TONS.encre); b.tube([0.27, 1.25, 0], [0.36, 0.5, 0.12], 0.025, "#22262c"); pub.add(b.maille(m.lisse)); pub.position.set(9.75, 0, -0.55); pub.rotation.y = -Math.PI / 2; A.add(pub); }

  /* ---- Héliodon ---- */
  const H = new THREE.Group(); monde.add(H); const matRail = new THREE.MeshStandardMaterial({ color: "#2a3038", metalness: 0.7, roughness: 0.35, transparent: true }), matFin = matRail.clone(), matHeure = new THREE.MeshStandardMaterial({ color: "#fff6da", roughness: 0.5, transparent: true });
  const surRail = (h, d, r = R) => soleilVers(h, d).multiplyScalar(r).add(new THREE.Vector3(0, SOL, 0));
  const ptsRail = (d, n = 90) => { const j = demiJour(d); return Array.from({ length: n + 1 }, (_, i) => surRail(12 - j + (2 * j * i) / n, d)); };
  for (const d of [23.44, 0, -23.44]) { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsRail(d)), 140, 0.045, 8), matFin); t.castShadow = false; H.add(t); }
  const perles = new Lot(); for (const d of [23.44, 0, -23.44]) { const j = demiJour(d); for (let h = 4; h <= 20; h++) if (Math.abs(h - 12) < j) perles.add(new THREE.SphereGeometry(h % 6 ? 0.085 : 0.15, 12, 8), "#fff", surRail(h, d).toArray()); } H.add(perles.maille(matHeure, false));
  const chiffres = []; for (const d of [23.44, -23.44]) for (const h of d > 0 ? [6, 8, 10, 12, 14, 16, 18] : [9, 12, 15]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(128, 64, (x) => { x.font = `700 44px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = TONS.encre; x.fillText(h + " h", 64, 34); }), transparent: true, depthWrite: false })); s.position.copy(surRail(h, d, R + 0.75)); s.scale.set(1.5, 0.75, 1); H.add(s); chiffres.push(s); }
  let arc = null, arcDecl = 99; const arceau = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: "#14171c", metalness: 0.6, roughness: 0.3 })); H.add(arceau);
  const lampe = new THREE.Group(), amp = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 20), new THREE.MeshBasicMaterial({ color: "#fffbe8" })), coque = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 40), new THREE.MeshStandardMaterial({ color: "#14171c", metalness: 0.5, roughness: 0.4 })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, "#ffffffee"); g.addColorStop(0.3, "#fffbe888"); g.addColorStop(1, "#fffbe800"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false }));
  halo.scale.setScalar(4.6); lampe.add(amp, coque, halo); H.add(lampe); const prise = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); lampe.add(prise);

  /* nuages de coton */
  const nuages = new THREE.Group(); { const r = hasard(9), mt = new THREE.MeshStandardMaterial({ color: "#f4f4f1", roughness: 1 }), g = new THREE.IcosahedronGeometry(1, 3); for (const [x, y, z, s] of [[-3.4, 7.7, 0.6, 1], [3.6, 8.3, -2, 1.15], [0.6, 7.3, 3.4, 0.8]]) { const n = new THREE.Group(); n.position.set(x, y, z); n.userData.s = s; for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(g, mt); b.position.set((k - 4) * 0.42 + r() * 0.2, r() * 0.35 - Math.abs(k - 4) * 0.05, r() * 0.8 - 0.4); b.scale.setScalar(0.55 + r() * 0.35 - Math.abs(k - 4) * 0.06); n.add(b); } const f = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 9, 5), matRail); f.position.y = 4.6; n.add(f); nuages.add(n); } monde.add(nuages); }

  /* douze mois en relief, sur le bord gradué */
  const mois = new THREE.Group(), LET = "JFMAMJJASOND", barres = []; solaire.add(mois);
  for (let i = 0; i < 12; i++) { const a = (-46 + (i * 92) / 11) * RAD, g = new THREE.Group(); g.position.set(Math.sin(a) * 12.05, SOL, Math.cos(a) * 12.05); g.rotation.y = a; const s = ["soleil", "batterie", "borne"].map((k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1, 0.62), new THREE.MeshStandardMaterial({ color: TONS[k], roughness: 0.55 })); b.castShadow = b.receiveShadow = true; g.add(b); return b; });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), new THREE.MeshBasicMaterial({ map: texture(96, 96, (x) => { x.font = `700 78px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#ffcf1f"; x.fillText(LET[i], 48, 52); }), transparent: true })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.02, 0.86); g.add(l); mois.add(g); barres.push({ s, l }); }
  const cacheSud = new THREE.Mesh(new THREE.RingGeometry(11.05, 13.38, 80, 1, -Math.PI / 2 - 50 * RAD, 100 * RAD), new THREE.MeshStandardMaterial({ color: "#191d24", roughness: 0.62 })); cacheSud.rotation.x = -Math.PI / 2; cacheSud.position.y = SOL + 0.008; cacheSud.receiveShadow = true; mois.add(cacheSud);

  /* ---- Maquette B : le compteur, sans panneau ni batterie ---- */
  const B = new THREE.Group(); B.position.x = BX; const gB = garage(m, toits, false), tB = terrain(m, 9.6, false); B.add(tB.g, gB.g, socle(9.6, 10.6, false)); const boisB = arbres(m, [[-7.6, -4.6, 2.9], [-3.6, -7.8, 3.2], [2, -8.2, 3], [6.4, -6.4, 2.8]]); B.add(boisB.g); garee(v2.g); B.add(v2.g); B.add(cableDe(new THREE.Vector3(0.28, 1.2, G.z1 + 0.13), new THREE.Vector3(pGare.x + tr.x, tr.y + 0.06, pGare.z - 0.15 + tr.z - 0.03)));
  // tranchée : du mur du garage à la limite du terrain, puis le long du réseau prolongé
  const NT = 34, chemin = [], r9 = hasard(41); { const p = [[-0.55, 1.75], [-0.9, 3.2], [-3.2, 3.6], [-5.6, 3.6], [-9.4, 3.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)), c = new THREE.CatmullRomCurve3(p, false, "centripetal"); for (let i = 0; i <= NT; i++) chemin.push(c.getPointAt(1 - i / NT)); }
  const fosse = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: "#3a2517", roughness: 1 }), NT), motte = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: "#7a5539", roughness: 1 }), NT * 6), gaine = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#e0262e", roughness: 0.45 }), NT);
  for (const o of [fosse, motte, gaine]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; B.add(o); } const alea = Array.from({ length: NT * 6 }, () => [r9(), r9(), r9()]); let creuse = -1;
  function creuser(k) { if (Math.abs(k - creuse) < 0.002) return; creuse = k; for (let i = 0; i < NT; i++) { const a = chemin[i], b = chemin[i + 1], t = borne(k * NT - i), an = -Math.atan2(b.z - a.z, b.x - a.x), L = a.distanceTo(b); O.position.lerpVectors(a, b, 0.5); O.position.y = 0.012; O.rotation.set(0, an, 0); O.scale.set(L * 1.15 * t, t ? 1 : 0, t ? 1 : 0); O.updateMatrix(); fosse.setMatrixAt(i, O.matrix); const t2 = borne(k * NT - i - 3); O.position.y = 0.07; O.scale.set(L * 1.04 * t2, t2, t2); O.updateMatrix(); gaine.setMatrixAt(i, O.matrix);
    for (let j = 0; j < 6; j++) { const [x, y, z] = alea[i * 6 + j], s = (0.12 + x * 0.13) * t; O.position.lerpVectors(a, b, (j % 3) / 3 + y * 0.3); const c = j < 3 ? 1 : -1, ox = -(b.z - a.z) / L, oz = (b.x - a.x) / L; O.position.x += ox * c * (0.36 + z * 0.14); O.position.z += oz * c * (0.36 + z * 0.14); O.position.y = 0.03; O.rotation.set(x * 6, y * 6, z * 6); O.scale.set(s, s * 0.75, s); O.updateMatrix(); motte.setMatrixAt(i * 6 + j, O.matrix); } } for (const o of [fosse, motte, gaine]) o.instanceMatrix.needsUpdate = true; }
  const coffret = new THREE.Group(); { const b = new Lot(); b.boite(0.75, 1.15, 0.36, [0, 0.62, 0], "#e6e2d4"); b.boite(0.62, 0.86, 0.02, [0, 0.66, 0.185], "#d3cfc0"); b.boite(0.85, 0.08, 0.46, [0, 1.22, 0], "#cbc6b6"); b.boite(0.05, 0.12, 0.03, [0.22, 0.7, 0.2], TONS.encre); coffret.add(b.maille(m.lisse)); coffret.position.set(-8.9, 0, 2.55); B.add(coffret); }
  // bande de terrain télescopique et ligne du réseau
  const bande = new THREE.Group(); B.add(bande); bande.position.set(-9.3, 0, 3.6); const mTerre = new THREE.MeshStandardMaterial({ color: "#6b4a32", roughness: 1 }), tHerbe = texture(256, 256, (x, l, h) => { x.fillStyle = "#7d8f4c"; x.fillRect(0, 0, l, h); grain(x, l, h, hasard(8), 1500, ["#6c7f3e", "#8d9d58", "#9aa468"], 1, 5, 0.6); }), mHerbe = new THREE.MeshStandardMaterial({ map: tHerbe, roughness: 1 });
  const NB = 15, plaques = Array.from({ length: NB }, (_, i) => { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 2.6), [mTerre, mTerre, mHerbe, mTerre, mTerre, mTerre]); p.position.y = -0.21; p.castShadow = p.receiveShadow = true; const f = new THREE.Mesh(fosse.geometry, fosse.material), c = new THREE.Mesh(gaine.geometry, gaine.material); f.position.y = 0.012; f.scale.x = 0.62; c.position.y = 0.07; c.scale.x = 0.6; f.receiveShadow = c.receiveShadow = c.castShadow = true; g.add(p, f, c); for (let j = 0; j < 6; j++) { const o = new THREE.Mesh(motte.geometry, motte.material), [x, y, z] = alea[(i * 7 + j) % alea.length]; o.position.set(-0.25 + (j % 3) * 0.22 + x * 0.05, 0.03, (j < 3 ? 1 : -1) * (0.4 + y * 0.12)); o.scale.set(0.15 + z * 0.08, 0.11, 0.15 + x * 0.08); o.castShadow = true; g.add(o); } bande.add(g); return g; });
  const ligne = new THREE.Group(); bande.add(ligne); { const b = new Lot(), pot = (z) => { b.tube([0, 0, z], [0, 6, z], 0.13, "#7b5f47", 0.09, 12); b.boite(0.1, 0.12, 1.5, [0, 5.6, z], "#69503c"); for (const d of [-0.6, 0, 0.6]) b.add(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 10), "#dfe6ea", [0, 5.75, z + d]); }; pot(-2.6); pot(2.4); b.boite(0.42, 0.6, 0.42, [0.22, 4.7, 2.4], "#8b949a"); b.tube([0.08, 4.4, 2.4], [0.13, 0, 2.3], 0.03, "#2a2e34"); for (const d of [-0.6, 0, 0.6]) for (let k = 0; k < 14; k++) { const f = (q) => [0, 5.84 - Math.sin(Math.PI * q) * 0.35, mel(-2.6 + d, 2.4 + d, q)]; b.tube(f(k / 14), f((k + 1) / 14), 0.014, "#20242a", 0.014, 5); } ligne.add(b.maille(m.mat)); const s = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 7), [mTerre, mTerre, mHerbe, mTerre, mTerre, mTerre]); s.position.set(0, -0.21, 0); s.receiveShadow = s.castShadow = true; ligne.add(s); }
  monde.add(B);

  /* ---- Les deux dépenses ---- */
  const T = new THREE.Group(); T.position.set(TX, 0, TZ); monde.add(T); { const s = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 4.4), new THREE.MeshStandardMaterial({ color: "#14171c", roughness: 0.55 })); s.position.y = SOL - 0.25; s.receiveShadow = true; T.add(s); }
  const EUR = 0.0002, tour = (x, cles) => { const g = new THREE.Group(); g.position.set(x, SOL, 0); T.add(g); return cles.map((c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1, 2.2), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); o.castShadow = o.receiveShadow = true; g.add(o); return o; }); };
  const tS = tour(-2.1, [TONS.panneau, TONS.batterie, TONS.frais, TONS.borne]), tE = tour(2.1, [TONS.encre, TONS.abo, TONS.elec]);
  const empiler = (blocs, vals, k) => { let y = 0; blocs.forEach((b, i) => { const h = vals[i] * EUR * k; b.visible = h > 0.004; b.scale.y = Math.max(0.001, h); b.position.y = y + h / 2; y += h; }); return y; };

  /* ---- État, cadrage et rendu ---- */
  let E = null, cible = null, cas = null, L = 1, HH = 1, etroit = false, trame = 0, avant = 0, visible = true, perdu = false; const dir = new THREE.Vector3(), lum = new THREE.Color(), tmp = new THREE.Vector3(), jaune = new THREE.Color(), JOUR = new THREE.Color("#fff4dc"), BAS = new THREE.Color("#ff9a42"), HERBE = new THREE.Color("#fff"), GEL = new THREE.Color("#c6bfae"), CHAUME = new THREE.Color("#9c8a68");
  function dessiner(e) {
    soleilVers(e.h, e.decl, dir); const haut = Math.asin(borne(dir.y, -1, 1)) / RAD, j = doux((haut + 1.5) / 9), clar = mel(0.12, 1, e.clair);
    soleil.intensity = 3.5 * j * clar; lum.copy(BAS).lerp(JOUR, doux(haut / 24)); soleil.color.copy(lum); ciel.intensity = mel(0.42, 1.15, j) * mel(1.25, 1, e.clair); ciel.color.set("#7f9ad6").lerp(jaune.set("#eaf0ff"), j); monde.environmentIntensity = mel(0.18, 0.5, j);
    const fx = e.cx > 20 ? BX : e.tours > 0.2 ? TX : 0, large = e.tours > 0.2 ? 27 : e.bande > 0.5 && e.cx > 20 ? 17 : 13.5; soleil.target.position.set(fx, 0, e.tours > 0.2 ? 3 : 0); soleil.position.copy(dir).multiplyScalar(40); soleil.position.y = Math.max(1.5, soleil.position.y); soleil.position.add(soleil.target.position); const sc = soleil.shadow.camera; if (sc.right !== large) { Object.assign(sc, { left: -large, right: large, top: large, bottom: -large, near: 5, far: 85 }); sc.updateProjectionMatrix(); }
    solaire.position.y = -30 * doux((e.cx - 11) / 11) * (1 - doux(e.tours * 1.5));
    // héliodon
    H.visible = e.rail > 0.01; matRail.opacity = e.rail; matFin.opacity = e.rail * 0.55; matHeure.opacity = e.rail; for (const c of chiffres) { c.material.opacity = e.chiffres * e.rail; c.visible = e.chiffres > 0.01; }
    if (Math.abs(e.decl - arcDecl) > 0.05) { arcDecl = e.decl; arceau.geometry.dispose(); arceau.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsRail(e.decl, 60)), 90, 0.085, 10); }
    lampe.position.copy(dir).multiplyScalar(R); lampe.position.y += SOL; coque.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), dir); lampe.visible = haut > -2.5; halo.material.opacity = j * mel(0.35, 1, e.clair); amp.material.color.set(haut < 12 ? "#ffd9a0" : "#fffbe8");
    // plateau, saison
    A.rotation.y = -e.pan * RAD; bois.regler(1 - e.hiver); tA.mat.color.copy(HERBE).lerp(GEL, e.hiver); champ.material.color.copy(HERBE).lerp(CHAUME, e.hiver); champ.scale.y = mel(1, 0.3, e.hiver); champ.visible = e.barres < 0.5;
    nuages.visible = e.nuages > 0.02; nuages.children.forEach((n, i) => n.scale.setScalar(Math.max(0.001, n.userData.s * doux(e.nuages * 1.8 - i * 0.35))));
    poserPanneaux(e.np, e.pose);
    corpsB.scale.setScalar(Math.max(0.001, doux(e.batt))); corpsB.visible = e.batt > 0.01; onduleur.scale.copy(corpsB.scale); onduleur.visible = corpsB.visible; const t = borne(e.taille / 15, 0.35, 1); corpsB.scale.y *= mel(0.55, 1, t); jauge.scale.y = Math.max(0.001, e.niv * 1.44); jauge.position.y = 0.36 + e.niv * 0.72;
    // voiture
    const u = (((U0 + e.route) % 1) + 1) % 1, f = Math.abs(e.route - Math.round(e.route)) * LONG, pos = ROUTE.getPointAt(u, tmp), tan = ROUTE.getTangentAt(u, V2), g = doux(1 - f / 2.5); v1.g.position.set(pos.x, mel(0.01, 0.06, doux(1 - Math.max(0, f - 1.6) / 0.6)), pos.z - 0.15 * g); v1.g.rotation.y = -Math.atan2(tan.z, tan.x); v1.rouler((e.route * LONG) / 0.335); v1.feux.emissiveIntensity = mel(2.4, 0.25, j); v1.stop.emissiveIntensity = mel(1.4, 0.35, j);
    const br = f < 0.05 ? 1 : 0; cable.visible = br > 0 && e.cable > 0.5; led.material.emissiveIntensity = e.charge > 0.02 && cable.visible ? 2.5 : 0.12; cable.material.emissiveIntensity = e.charge > 0.02 ? 0.55 : 0; led.visible = e.cable > 0.5;
    pub.scale.setScalar(Math.max(0.001, doux(e.publique))); pub.visible = e.publique > 0.01;
    // mois
    mois.visible = e.barres > 0.01; if (cas && mois.visible) barres.forEach((b, i) => { const k = doux(e.barres * 1.6) * doux(e.mois - i + 1); let y = 0; b.s.forEach((o, q) => { const h = (cas.mois[i][q] / cas.jour) * 3.5 * k; o.scale.y = Math.max(0.001, h); o.position.y = y + h / 2; o.visible = h > 0.012; y += h; o.material.emissive.set(Math.abs(e.mois - i) < 0.5 ? "#222" : "#000"); }); });
    // compteur et tranchée
    B.visible = e.cx > 9; T.visible = e.tours > 0.01; if (B.visible) { creuser(e.fosse); const n = e.bande * NB; plaques.forEach((p, i) => { p.visible = i < n - 0.01; p.position.x = -0.3 - 0.6 * i - 0.6 * Math.min(0, n - i - 1); }); ligne.position.x = -0.6 * n - 0.75; }
    if (cas && T.visible) { const a = borne(e.an, 0, 25), i = Math.min(24, Math.floor(a)), q = a - i, c = cas.cout, v = (t) => mel(t[i], t[i + 1], q); T.userData.s = empiler(tS, [cas.coutPanneaux, cas.coutBatterie, v(c.entretien), v(c.bornes)], doux(e.tours)); T.userData.e = empiler(tE, [e.racc, v(c.abo), v(c.elec)], doux(e.tours)); T.scale.setScalar(1); }
    cadrer(e); rendu.render(monde, camera); surTrame?.(e, reperes(e));
  }
  function cadrer(e) {
    const as = L / HH, tv = Math.tan((camera.fov * RAD) / 2), part = etroit ? 1 : 0.6, d = Math.max(e.larg / (2 * tv * as * part), e.htr / (2 * tv * (etroit ? 0.94 : 0.9))), a = (e.az + e.orbite) * RAD, el = (etroit ? e.el + 2 : e.el) * RAD;
    camera.position.set(e.cx + Math.sin(a) * Math.cos(el) * d, e.cy + Math.sin(el) * d, e.cz + Math.cos(a) * Math.cos(el) * d); camera.lookAt(e.cx, e.cy, e.cz); camera.near = Math.max(1, d - 60); camera.far = d + 90; camera.aspect = as; if (etroit) camera.clearViewOffset(); else camera.setViewOffset(L, HH, -L * 0.2, 0, L, HH); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  const ecran = (v) => { v.project(camera); return { x: ((v.x + 1) / 2) * L, y: ((1 - v.y) / 2) * HH, vu: v.z < 1 }; };
  function reperes(e) {
    const A1 = (x, y, z) => ecran(new THREE.Vector3(x, y, z).applyAxisAngle(tmp.set(0, 1, 0), A.rotation.y));
    return { lampe: ecran(lampe.position.clone().add(tmp.set(0, 1.0, 0))), batterie: A1(-1.75, 2.45 * mel(0.55, 1, borne(e.taille / 15, 0.35, 1)) + 0.1, G.z1 + 0.5), toit: A1(-2.6, G.faite + 0.2, G.zc), voiture: A1(v1.g.position.x, 1.75, v1.g.position.z), publique: A1(9.75, 2.4, -0.55), coffret: ecran(new THREE.Vector3(BX - 8.9, 1.5, 2.55)), reseau: ecran(new THREE.Vector3(BX - 9.3 + ligne.position.x, 6.3, 3.6)), compteur: ecran(new THREE.Vector3(BX - 0.55, 1.9, G.z1 + 0.2)), tourS: ecran(new THREE.Vector3(TX - 2.1, SOL + (T.userData.s || 0) + 0.25, TZ)), tourE: ecran(new THREE.Vector3(TX + 2.1, SOL + (T.userData.e || 0) + 0.25, TZ)) };
  }
  const demander = () => { if (!trame && visible && !perdu && cible) trame = requestAnimationFrame(boucle); };
  function boucle(t) {
    trame = 0; if (perdu || !visible) return; const dt = Math.min(0.05, (t - avant) / 1000 || 0.016); avant = t; let bouge = false;
    if (!E || calme) E = { ...cible }; else for (const k in cible) { const v = { h: 9, clair: 7, route: 5, niv: 9, orbite: 6, np: 9, an: 9 }[k] || 4.2, d = cible[k] - E[k]; if (Math.abs(d) > Math.max(6e-4, Math.abs(cible[k]) * 1e-4)) { E[k] += d * (1 - Math.exp(-dt * v)); bouge = true; } else E[k] = cible[k]; }
    if (!calme && cible.saut) E = { ...cible, saut: 0 }; dessiner(E); if (bouge) demander(); else avant = 0;
  }
  const taille = () => { L = hote.clientWidth || 1; HH = hote.clientHeight || 1; etroit = L < 860; rendu.setPixelRatio(Math.min(devicePixelRatio || 1, etroit ? 2 : 1.75)); rendu.setSize(L, HH, false); demander(); };
  new ResizeObserver(taille).observe(hote); taille();
  el.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; hote.classList.add("perdu"); }); el.addEventListener("webglcontextrestored", () => { perdu = false; hote.classList.remove("perdu"); demander(); });

  /* ---- Pointage ---- */
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  const viser = (x, y) => { const r = el.getBoundingClientRect(); pt.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(pt, camera); };
  return {
    el, borneRoute: (UB - U0 + 1) % 1,
    aller(e, c) { cible = e; cas = c; demander(); },
    montrer(v) { visible = v; if (v) demander(); },
    surLampe(x, y) { if (!lampe.visible) return false; viser(x, y); return ray.intersectObject(prise).length > 0; },
    heureSous(x, y, decl) { // heure de l'arceau la plus proche du pointeur, à l'écran
      const r = el.getBoundingClientRect(), j = demiJour(decl); let m = 1e9, h = 12; for (let i = 0; i <= 140; i++) { const q = 12 - j + (2 * j * i) / 140, p = ecran(surRail(q, decl)), d = Math.hypot(p.x - (x - r.left), p.y - (y - r.top)); if (d < m) { m = d; h = q; } } return h; },
    get etat() { return E; }, rendu,
  };
}
