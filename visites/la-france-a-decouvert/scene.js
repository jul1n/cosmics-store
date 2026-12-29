// La machine : un calculateur hydraulique de bureau. Les dépenses remplissent la cuve du déficit, les recettes la vident,
// et chaque fin d'année la vide dans celle de la dette. À gauche, un hémicycle de 577 chevilles.
// Unités libres. Le dessus du châssis est à y = 0, le visiteur est du côté z positif.
import * as THREE from "../../decouvrir/vendor/three.module.min.js";
import { REFORMES, SIEGES, MAJORITE } from "./modele.js";

export const TEINTES = { "R+": "#efb73e", "R-": "#f6dd9c", "D-": "#b4d3de", "D+": "#5b97b0" };
const VERT = "#55806c", VERT_FONCE = "#2f5344", IVOIRE = "#f1eadb", ENCRE = "#16332a", VIOLET = "#4a2f86", VERMILLON = "#dd4227", OCRE = "#b9661c", ACIER = "#c4c9c5", LAITON = "#c99c4b", BOIS = "#a8713f";
const POUR = new THREE.Color("#fbf6e9"), CONTRE = new THREE.Color("#2b1a3d"), ABST = new THREE.Color("#e8974a"), REPOS = new THREE.Color("#8fae9e");
const POLICE = '"Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow",system-ui,sans-serif';
const FOV = 24, borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, lisse = (t) => ((t = borne(t)), t * t * (3 - 2 * t)), part = (t, a, b) => borne((t - a) / (b - a));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---- Outils de géométrie ---- */
function forme(l, h, r) {
  const s = new THREE.Shape(), x = l / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
/** Bloc aux arêtes adoucies, centré ; l'arrondi `r` est dans le plan largeur × hauteur. */
const bloc = (l, h, e, r = 0.05, b = 0.02) => new THREE.ExtrudeGeometry(forme(l - b * 2, h - b * 2, Math.max(0.005, r - b)), { depth: e - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -e / 2 + b);
const dalle = (l, e, p, r = 0.05, b = 0.02) => bloc(l, p, e, r, b).rotateX(-Math.PI / 2);
const tour = (profil, n = 40) => new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), n);
function fusion(liste) {
  const g = new THREE.BufferGeometry(), pieces = liste.map((x) => (x.index ? x.toNonIndexed() : x));
  for (const [nom, n] of [["position", 3], ["normal", 3], ["uv", 2]]) {
    const t = new Float32Array(pieces.reduce((s, p) => s + p.attributes.position.count * n, 0)); let i = 0;
    for (const p of pieces) { t.set(p.attributes[nom].array.subarray(0, p.attributes.position.count * n), i); i += p.attributes.position.count * n; }
    g.setAttribute(nom, new THREE.BufferAttribute(t, n));
  }
  return g;
}
function conduite(points, r = 0.085, coude = 0.28) { // tuyau à coudes arrondis
  const c = new THREE.CurvePath(), P = points.map((p) => V(...p)); let a = P[0];
  for (let i = 1; i < P.length; i++) {
    if (i === P.length - 1) { c.add(new THREE.LineCurve3(a, P[i])); break; }
    const d1 = P[i].clone().sub(P[i - 1]).normalize(), d2 = P[i + 1].clone().sub(P[i]).normalize(), q1 = P[i].clone().addScaledVector(d1, -coude), q2 = P[i].clone().addScaledVector(d2, coude);
    c.add(new THREE.LineCurve3(a, q1)); c.add(new THREE.QuadraticBezierCurve3(q1, P[i], q2)); a = q2;
  }
  return new THREE.TubeGeometry(c, points.length * 26, r, 14);
}
function dessin(l, h, trace, anis = 8) {
  const c = document.createElement("canvas"); c.width = l; c.height = h; const x = c.getContext("2d"), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; t.refaire = (f = trace) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); f(x, l, h); t.needsUpdate = true; }; t.refaire(); return t;
}
function lignes(x, texte, largeur) {
  const r = [""]; for (const m of texte.split(" ")) { const essai = (r.at(-1) + " " + m).trim(); if (x.measureText(essai).width > largeur && r.at(-1)) r.push(m); else r[r.length - 1] = essai; } return r;
}

/* ---- Repères de la façade ---- */
const FOND = -2.95, CUVE = { x: 2.05, z: -2.05, r: 0.72, y: 1.75, h: 3.2, max: 12 }, DETTE = { x: 5.2, z: -1.95, r: 0.9, y: 1.55, h: 3.3, max: 150 }, TUBES = [{ x: -1.1, c: VERMILLON }, { x: 0.02, c: OCRE }], TUBE = { y: 1.65, h: 3.3, z: -2.6, r: 0.13 };
const HEMI = { x: -4.0, z: 1.05, r0: 1.15, pas: 0.155, rangs: 12, marche: 0.085 };
const CARTE = V(2.7, 0.05, 2.24), DOS = { l: 0.19, h: 0.95, p: 1.25 };

export function creerScene(hote, { reduit, surChoix, surSurvol }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.toneMapping = THREE.NeutralToneMapping; rendu.toneMappingExposure = 1; rendu.localClippingEnabled = true;
  const toile = rendu.domElement; toile.setAttribute("aria-hidden", "true"); hote.append(toile);
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120), machine = new THREE.Group(); monde.add(machine);
  { // un atelier clair : trois panneaux lumineux pour les reflets de l'émail et du verre
    const s = new THREE.Scene(), pan = (c, f, x, y, z, ...d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    pan("#eadfd6", 0.8, 0, 0, 0, 22, 22, 22); pan("#fff6ec", 6, -7, 7, 5, 3, 6, 4); pan("#ffffff", 4, 5, 9.5, 2, 7, 0.2, 3); pan("#fff1e4", 3, 10, 2, 5, 0.2, 9, 1.6);
    const p = new THREE.PMREMGenerator(rendu); monde.environment = p.fromScene(s, 0.02).texture; monde.environmentIntensity = 0.95; p.dispose();
  }
  const soleil = new THREE.DirectionalLight("#fff3e2", 2.7); soleil.position.set(-7, 13, 9); soleil.target.position.set(0, 0, 0); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 3.5; soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.03;
  Object.assign(soleil.shadow.camera, { left: -11, right: 11, top: 10, bottom: -9, near: 2, far: 36 }); monde.add(soleil, soleil.target);

  const mat = (color, plus) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...plus });
  const M = {
    vert: mat(VERT, { roughness: 0.34 }), fonce: mat(VERT_FONCE, { roughness: 0.6 }), ivoire: mat(IVOIRE, { roughness: 0.4 }), acier: mat(ACIER, { metalness: 1, roughness: 0.28 }), laiton: mat(LAITON, { metalness: 1, roughness: 0.3 }), bois: mat(BOIS, { roughness: 0.55 }), noir: mat("#1b211e", { roughness: 0.6 }), rouge: mat(VERMILLON, { roughness: 0.3 }),
    recettes: mat(TEINTES["R+"], { roughness: 0.35 }), depenses: mat(TEINTES["D+"], { roughness: 0.35 }), violet: mat(VIOLET, { roughness: 0.18 }), papier: mat("#fffaf0", { roughness: 0.9 }),
    verre: new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, envMapIntensity: 2.4, specularIntensity: 1, depthWrite: false, side: THREE.DoubleSide }),
  };
  const poser = (g, m, x = 0, y = 0, z = 0, parent = machine) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = m !== M.verre; o.receiveShadow = m !== M.verre; parent.add(o); return o; };
  const plaque = (l, h, tex, x, y, z, parent = machine, plus) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(l, h), mat("#ffffff", { map: tex, roughness: 0.45, ...plus })); o.position.set(x, y, z); o.receiveShadow = true; parent.add(o); return o; };

  /* ---- Sol et châssis ---- */
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ color: "#5a1f14", opacity: 0.34 })); sol.rotation.x = -Math.PI / 2; sol.position.y = -1.92; sol.receiveShadow = true; monde.add(sol);
  { const t = dessin(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, "rgba(90,31,20,.62)"); g.addColorStop(0.62, "rgba(90,31,20,.34)"); g.addColorStop(1, "rgba(90,31,20,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 9.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(0, -1.915, 0.05); monde.add(o); }
  // Le châssis est fait de quatre pièces : le tiroir coulisse vraiment dedans.
  const TIR = { x: 3.4, l: 4.9, h: 1.24, y: -0.86 };
  poser(dalle(14.2, 0.2, 7.1, 0.35), M.vert, 0, -0.1, 0);
  poser(dalle(14.2, 0.16, 7.1, 0.35), M.fonce, 0, -1.62, 0);
  poser(bloc(8.0, 1.36, 6.9, 0.04), M.vert, -3.1, -0.87, 0);
  poser(bloc(1.1, 1.36, 6.9, 0.04), M.vert, 6.5, -0.87, 0);
  poser(bloc(5.0, 1.36, 3.2, 0.04), M.fonce, 3.4, -0.87, -1.8);
  poser(bloc(14.0, 0.05, 0.05, 0.01, 0.005), M.acier, 0, -0.235, 3.46);
  for (const x of [-6.3, 6.3]) for (const z of [-2.8, 2.8]) poser(tour([[0, 0], [0.34, 0], [0.38, 0.06], [0.3, 0.24], [0, 0.24]]), M.noir, x, -1.92, z);
  for (const x of [-6.85, 6.85]) for (const z of [-3.2, 3.2]) { poser(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 20), M.acier, x, 0.02, z); poser(new THREE.BoxGeometry(0.11, 0.012, 0.016), M.noir, x, 0.041, z).rotation.y = x + z; }

  /* ---- Tiroir ---- */
  const tiroir = new THREE.Group(); machine.add(tiroir);
  poser(bloc(TIR.l, TIR.h, 0.14, 0.07), M.vert, TIR.x, TIR.y, 3.46, tiroir);
  for (const [l, h, e, x, y, z] of [[TIR.l - 0.2, 0.05, 1.9, 0, -0.52, 2.45], [0.05, 0.8, 1.9, -2.32, -0.15, 2.45], [0.05, 0.8, 1.9, 2.32, -0.15, 2.45], [TIR.l - 0.2, 0.8, 0.05, 0, -0.15, 1.52]]) poser(new THREE.BoxGeometry(l, h, e), M.fonce, TIR.x + x, TIR.y + y, z, tiroir);
  { const t = dessin(640, 150, (x) => { x.fillStyle = "#fbf4e4"; x.fillRect(0, 0, 640, 150); x.fillStyle = ENCRE; x.font = `600 78px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("17 réformes", 320, 80); });
    poser(bloc(1.62, 0.48, 0.04, 0.05, 0.012), M.acier, TIR.x, TIR.y + 0.22, 3.545, tiroir); plaque(1.46, 0.342, t, TIR.x, TIR.y + 0.22, 3.569, tiroir);
    const poignee = conduite([[-0.6, 0, 0], [-0.6, 0, 0.26], [0.6, 0, 0.26], [0.6, 0, 0]], 0.05, 0.12); poser(poignee, M.acier, TIR.x, TIR.y - 0.27, 3.52, tiroir); }

  /* ---- Rouleaux chiffrés ---- */
  const bandeChiffres = (fond, encre, L) => dessin(L, 1280, (x) => { x.fillStyle = fond; x.fillRect(0, 0, L, 1280); x.fillStyle = encre; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `600 112px ${POLICE}`; for (let i = 0; i < 10; i++) x.fillText(String(i), L / 2, 1280 - (i + 0.5) * 128 + 6); x.fillStyle = "rgba(0,0,0,.14)"; for (let i = 0; i < 10; i++) x.fillRect(0, i * 128 - 1, L, 2); });
  const gRouleau = (l, r) => { const g = new THREE.CylinderGeometry(r, r, l, 60, 1, true), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 1 - u.getY(i), u.getX(i)); return g.rotateZ(Math.PI / 2); };
  function compteur(n, l, r, texture, parent, x, y, z, incline = 0) {
    const g = new THREE.Group(), geo = gRouleau(l * 0.93, r), m = mat("#ffffff", { map: texture, roughness: 0.5 }), roues = [];
    for (let i = 0; i < n; i++) { const o = new THREE.Mesh(geo, m); o.position.x = (i - (n - 1) / 2) * l; g.add(o); roues.push(o); }
    g.position.set(x, y, z); g.rotation.x = incline; parent.add(g); let avant = null;
    return (v) => { v = Math.max(0, v); if (v === avant) return; avant = v; for (let i = 0; i < n; i++) { const p = 10 ** (n - 1 - i), q = v / p, bas = Math.floor(q), reste = q - bas, tourne = i === n - 1 ? reste : borne((reste - (1 - 1 / p)) * p); roues[i].rotation.x = angle((bas % 10) + tourne); } };
  }
  const angle = (chiffre) => Math.PI / 10 + chiffre * (Math.PI / 5); // le chiffre voulu face au visiteur
  const chiffresClairs = bandeChiffres("#f6eedd", ENCRE, 100), chiffresSombres = bandeChiffres("#1d2a25", "#f6eedd", 124);
  // Façade avant : l'année en cours, et les cinq budgets.
  poser(bloc(3.5, 1.1, 0.1, 0.12), M.fonce, -4.6, -0.87, 3.44); poser(bloc(2.2, 0.86, 0.1, 0.06), M.noir, -4.6, -0.87, 3.46);
  const annee = compteur(4, 0.48, 0.92, chiffresClairs, machine, -4.6, -0.87, 2.66);
  poser(bloc(2.72, 0.05, 0.08, 0.02, 0.01), M.acier, -4.6, -0.43, 3.52); poser(bloc(2.72, 0.05, 0.08, 0.02, 0.01), M.acier, -4.6, -1.31, 3.52);
  const voyants = [0, 1, 2, 3, 4].map((i) => { const x = -2.35 + i * 0.56; poser(tour([[0.13, 0], [0.16, 0.02], [0.16, 0.06], [0.11, 0.07]], 28).rotateX(Math.PI / 2), M.acier, x, -0.72, 3.45); const o = poser(new THREE.SphereGeometry(0.105, 24, 16), mat("#33453d", { roughness: 0.25, emissive: "#ffb03a", emissiveIntensity: 0 }), x, -0.72, 3.48); return o; });
  plaque(2.9, 0.34, dessin(1160, 136, (x) => { x.fillStyle = VERT; x.fillRect(0, 0, 1160, 136); x.fillStyle = "#f6eedd"; x.font = `600 76px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; for (let i = 0; i < 5; i++) x.fillText(String(2027 + i), 132 + i * 224, 72); }), -1.23, -1.08, 3.456, machine, { roughness: 0.34 });

  /* ---- Façade ---- */
  const PX = 290, FL = 8.5, FH = 6.55, FX = 2.5, FY = 0.2 + FH / 2;
  poser(bloc(FL + 0.36, FH + 0.3, 0.3, 0.5, 0.05), M.vert, FX, FY + 0.03, FOND - 0.22);
  const imprime = dessin(Math.round(FL * PX), Math.round(FH * PX), (x) => {
    const X = (u) => (u - FX + FL / 2) * PX, Y = (v) => (FY + FH / 2 - v) * PX;
    const police = (n, p = 600) => { x.font = `${p} ${n * PX}px ${POLICE}`; }, ecrire = (t, u, v, a = "center") => { x.textAlign = a; x.fillText(t, X(u), Y(v)); };
    x.fillStyle = IVOIRE; x.fillRect(0, 0, 9999, 9999); x.textBaseline = "middle"; x.fillStyle = ENCRE; x.strokeStyle = ENCRE; x.lineCap = "butt";
    const trait = (u1, v1, u2, v2, e) => { x.lineWidth = e * PX; x.beginPath(); x.moveTo(X(u1), Y(v1)); x.lineTo(X(u2), Y(v2)); x.stroke(); };
    // climat
    police(0.3); ecrire("Climat social", -0.54, 5.95); police(0.22); ecrire("rue", -1.1, 5.42); ecrire("syndicats", -0.06, 5.42);
    for (let i = 0; i <= 100; i += 5) { const v = TUBE.y + (i / 100) * TUBE.h, g = i % 25 === 0; trait(-0.88, v, g ? -0.72 : -0.8, v, g ? 0.022 : 0.012); if (g) { police(0.19); ecrire(String(i), -0.5, v); } }
    x.fillStyle = x.strokeStyle = VERMILLON; trait(-1.45, TUBE.y + 0.95 * TUBE.h, -0.74, TUBE.y + 0.95 * TUBE.h, 0.035); x.fillStyle = x.strokeStyle = ENCRE;
    // déficit
    police(0.42, 700); ecrire("Déficit", 2.48, 5.64, "left"); police(0.2); ecrire("% du PIB", 2.98, 5.3, "left");
    for (let i = 0; i <= 12; i++) { const v = CUVE.y + (i / 12) * CUVE.h, g = i % 3 === 0; trait(2.86, v, g ? 3.12 : 3.0, v, g ? 0.026 : 0.014); if (g) { police(0.27); ecrire(String(i), 3.3, v); } }
    // dette
    police(0.42, 700); ecrire("Dette", 5.2, 5.64); police(0.2); ecrire("% du PIB", 5.2, 5.3);
    for (let i = 0; i <= 150; i += 10) { const v = DETTE.y + (i / 150) * DETTE.h, g = i % 50 === 0; trait(4.12, v, g ? 3.92 : 4.02, v, g ? 0.024 : 0.013); if (g) { police(0.2); ecrire(String(i), 3.86, v, "right"); } }
    x.strokeStyle = VERMILLON; trait(4.14, DETTE.y + (140 / 150) * DETTE.h, 3.8, DETTE.y + (140 / 150) * DETTE.h, 0.035); x.strokeStyle = ENCRE;
    // conduites
    police(0.23); ecrire("dépenses", 5.2, 6.4); ecrire("recettes", 0.85, 2.72);
    x.globalAlpha = 0.35; trait(0.42, 1.5, 0.42, 6.2, 0.01); x.globalAlpha = 1;
  });
  { const g = new THREE.ShapeGeometry(forme(FL, FH, 0.4), 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / FL + 0.5, p.getY(i) / FH + 0.5); const o = new THREE.Mesh(g, mat("#ffffff", { map: imprime, roughness: 0.38 })); o.position.set(FX, FY, FOND - 0.06); o.receiveShadow = true; machine.add(o); }
  for (const x of [-1.5, 6.5]) for (const y of [0.45, 6.45]) poser(new THREE.SphereGeometry(0.075, 16, 10, 0, 7, 0, 1.4).rotateX(Math.PI / 2), M.acier, x, y, FOND - 0.06);
  for (const x of [-1.3, 6.3]) poser(bloc(0.3, 0.7, 0.6, 0.05), M.vert, x, 0.32, FOND - 0.35);

  /* ---- Cuves et tubes ---- */
  function cuve({ x, y, z, r, h }, matiere) {
    poser(tour([[r - 0.03, 0], [r - 0.03, h], [r, h], [r, 0]], 56), M.verre, x, y, z);
    for (const [v, s] of [[y, -1], [y + h, 1]]) { const c = poser(tour([[0, 0], [r + 0.1, 0], [r + 0.12, 0.03], [r + 0.12, 0.1], [r + 0.02, 0.14], [r * 0.45, 0.2], [0.14, 0.24], [0, 0.24]], 56), M.acier, x, v, z); if (s < 0) c.rotation.x = Math.PI; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3, b = poser(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6), M.laiton, x + Math.cos(a) * (r + 0.065), v + s * 0.12, z + Math.sin(a) * (r + 0.065)); b.castShadow = false; } }
    for (const a of [0.5, 2.6]) poser(new THREE.CylinderGeometry(0.025, 0.025, h, 10), M.acier, x + Math.cos(a) * (r + 0.065), y + h / 2, z - Math.sin(a) * (r + 0.065));
    const eau = poser(new THREE.CylinderGeometry(r - 0.045, r - 0.045, 1, 48).translate(0, 0.5, 0), matiere, x, y, z), menisque = poser(new THREE.TorusGeometry(r - 0.05, 0.018, 8, 48).rotateX(Math.PI / 2), mat("#8d74cf", { roughness: 0.2 }), x, y, z);
    menisque.castShadow = false; eau.castShadow = true; return (t) => { t = borne(t); eau.scale.y = Math.max(0.004, t * h); menisque.position.y = y + Math.max(0.004, t * h); };
  }
  const niveauDeficit = cuve(CUVE, M.violet), niveauDette = cuve(DETTE, M.violet);
  const niveauxTubes = TUBES.map(({ x, c }) => {
    const m = mat(c, { roughness: 0.2 }), { y, h, z, r } = TUBE;
    poser(tour([[r - 0.02, -0.1], [r - 0.02, h + 0.06], [r * 0.7, h + 0.16], [0, h + 0.2]], 28), M.verre, x, y, z); poser(new THREE.SphereGeometry(0.27, 32, 24), m, x, y - 0.27, z); poser(new THREE.SphereGeometry(0.3, 32, 24), M.verre, x, y - 0.27, z);
    for (const v of [y - 0.02, y + h + 0.02]) poser(new THREE.TorusGeometry(r + 0.03, 0.03, 10, 28).rotateX(Math.PI / 2), M.acier, x, v, z), poser(new THREE.BoxGeometry(0.06, 0.06, 0.42), M.acier, x, v, z - 0.24);
    const o = poser(new THREE.CylinderGeometry(r - 0.03, r - 0.03, 1, 24).translate(0, 0.5, 0), m, x, y, z); return (t) => (o.scale.y = Math.max(0.004, borne(t) * h));
  });
  // Conduites : les dépenses arrivent par le haut, les recettes sortent par le bas, la fin d'année passe dans la dette.
  poser(conduite([[6.62, 0, -2.3], [6.62, 6.1, -2.3], [CUVE.x, 6.1, -2.3], [CUVE.x, 5.15, -2.3]], 0.1, 0.34), M.depenses);
  poser(conduite([[1.45, 2.1, CUVE.z], [0.95, 2.1, CUVE.z], [0.95, 0, CUVE.z]], 0.1, 0.3), M.recettes);
  poser(conduite([[2.7, 2.05, CUVE.z], [4.4, 2.05, CUVE.z]], 0.08), M.acier);
  for (const [x, y, z, axe] of [[6.62, 0.06, -2.3, 0], [0.95, 0.06, CUVE.z, 0], [CUVE.x, 5.3, -2.3, 0], [1.3, 2.1, CUVE.z, 1], [2.86, 2.05, CUVE.z, 1], [4.2, 2.05, CUVE.z, 1]]) { const b = poser(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 24), M.acier, x, y, z); if (axe) b.rotation.z = Math.PI / 2; }
  const volant = (x, y, z, m, r = 0.3) => {
    const g = new THREE.Group(); g.position.set(x, y, z); machine.add(g); poser(new THREE.TorusGeometry(r, 0.042, 12, 44), m, 0, 0, 0.34, g); poser(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 20).rotateX(Math.PI / 2), M.acier, 0, 0, 0.34, g);
    for (let i = 0; i < 5; i++) poser(new THREE.CylinderGeometry(0.022, 0.022, r, 8).translate(0, r / 2, 0), m, 0, 0, 0.34, g).rotation.z = (i / 5) * Math.PI * 2;
    poser(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 12).rotateX(Math.PI / 2), M.acier, x, y, z + 0.17); poser(new THREE.SphereGeometry(0.17, 24, 16), M.acier, x, y, z); return g;
  };
  const vanneD = volant(3.95, 6.1, -2.3, M.depenses, 0.34), vanneR = volant(0.95, 1.6, CUVE.z, M.recettes, 0.3), vanneA = volant(3.55, 2.05, CUVE.z, M.rouge, 0.24);
  const jet = poser(new THREE.CylinderGeometry(0.05, 0.075, 1, 16).translate(0, -0.5, 0), M.violet, CUVE.x, 4.93, CUVE.z), jetFin = poser(new THREE.CylinderGeometry(0.05, 0.06, 1, 16).translate(0, -0.5, 0), M.violet, DETTE.x - 0.5, 4.7, DETTE.z);
  jetFin.visible = false;
  // La bague de l'objectif
  const bague = new THREE.Group(); machine.add(bague);
  poser(new THREE.TorusGeometry(CUVE.r + 0.05, 0.045, 12, 60).rotateX(Math.PI / 2), M.laiton, CUVE.x, 0, CUVE.z, bague);
  poser(bloc(1.02, 0.34, 0.05, 0.05, 0.012), M.laiton, CUVE.x - 0.02, -0.02, CUVE.z + CUVE.r + 0.1, bague); plaque(0.94, 0.27, dessin(376, 108, (x) => { x.fillStyle = "#fff8e6"; x.fillRect(0, 0, 376, 108); x.fillStyle = ENCRE; x.font = `600 62px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("objectif 3 %", 188, 58, 350); }), CUVE.x - 0.02, -0.02, CUVE.z + CUVE.r + 0.129, bague);

  /* ---- Dossiers ---- */
  const gChemise = fusion([bloc(0.022, DOS.h, DOS.p, 0.004, 0.003).translate(-DOS.l / 2 + 0.011, 0, 0), bloc(0.022, DOS.h, DOS.p, 0.004, 0.003).translate(DOS.l / 2 - 0.011, 0, 0), bloc(DOS.l, DOS.h, 0.03, 0.02, 0.008).translate(0, 0, DOS.p / 2 - 0.015)]);
  const gPages = new THREE.BoxGeometry(DOS.l - 0.05, DOS.h - 0.07, DOS.p - 0.08).translate(0, -0.01, -0.01), gDos = new THREE.PlaneGeometry(DOS.l - 0.03, DOS.h - 0.05), gOnglet = bloc(0.02, 0.16, 0.34, 0.02, 0.004);
  const matType = Object.fromEntries(Object.entries(TEINTES).map(([k, c]) => [k, mat(c, { roughness: 0.75 })])), PAS = 0.262;
  const peigne = (x, n, nom, m) => {
    const l = n * PAS + 0.14; poser(dalle(l, 0.14, 1.34, 0.05), M.fonce, x, 0.07, -0.42); for (let i = 0; i <= n; i++) poser(new THREE.BoxGeometry(0.03, 0.42, 1.16), M.acier, x + (i - n / 2) * PAS, 0.32, -0.42).castShadow = i % 2 === 0;
    poser(bloc(l, 0.24, 0.06, 0.03, 0.012), m, x, 0.15, 0.29); const t = dessin(Math.round(l * 260), 62, (c, L, H) => { c.fillStyle = "#fff"; c.fillRect(0, 0, L, H); c.fillStyle = ENCRE; c.font = `600 46px ${POLICE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(nom, L / 2, H / 2 + 2); }); plaque(l - 0.08, 0.19, t, x, 0.15, 0.321).material.color.set(m.color);
  };
  peigne(1.55, 11, "recettes", matType["R+"]); peigne(4.75, 6, "dépenses", matType["D-"]);
  let nR = 0, nD = 0; const court = { tva: "TVA +1 pt", isf: "ISF climat", ferie: "Jour férié", superprofits: "Superprofits", carbone: "Taxe carbone", fraude: "Fraude fiscale", flat: "Flat tax", supertva: "TVA unique", patrimoine: "Patrimoine", niches: "Niches soc.", cotisations: "Zéro cotis.", retraites: "Retraites", chomage: "Chômage", defense: "Défense", desendettement: "Désendet.", indice: "Pt d’indice", smic: "SMIC" };
  const dossiers = REFORMES.map((r, i) => {
    const g = new THREE.Group(), m = matType[r.type]; machine.add(g); poser(gChemise, m, 0, 0, 0, g); poser(gPages, M.papier, 0, 0, 0, g).castShadow = false; poser(gOnglet, m, 0, DOS.h / 2 + 0.06, 0.38 - (i % 4) * 0.3, g);
    const t = dessin(384, 64, (x) => { x.fillStyle = TEINTES[r.type]; x.fillRect(0, 0, 384, 64); x.fillStyle = "#fffaf0"; x.fillRect(12, 7, 360, 50); x.fillStyle = ENCRE; x.textBaseline = "middle"; x.font = `600 45px ${POLICE}`; x.textAlign = "left"; x.fillText(court[r.id], 24, 34, 236); x.textAlign = "right"; x.fillText((r.md > 0 ? "+" : r.md < 0 ? "−" : "") + String(Math.abs(r.md)).replace(".", ","), 360, 34); });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(DOS.h - 0.05, DOS.l - 0.02).rotateZ(Math.PI / 2), mat("#ffffff", { map: t, roughness: 0.8 })); e.position.z = DOS.p / 2 + 0.004; g.add(e);
    const cible = new THREE.Mesh(new THREE.BoxGeometry(PAS, DOS.h + 0.25, DOS.p), new THREE.MeshBasicMaterial({ visible: false })); cible.userData.i = i; g.add(cible);
    const R = r.type[0] === "R", k = R ? nR++ : nD++;
    return { r, g, cible, rang: V(TIR.x + (i - 8) * PAS, TIR.y + 0.005, 2.5), place: V(R ? 1.55 + (k - 5) * PAS : 4.75 + (k - 2.5) * PAS, 0.63, -0.42), p: 0, but: 0, leve: 0, glisse: null };
  });

  /* ---- Hémicycle ---- */
  const secteur = (a, b, h, e = 0.012) => { const s = new THREE.Shape(); s.absarc(0, 0, b, 0, Math.PI, false); s.absarc(0, 0, a, Math.PI, 0, true); return new THREE.ExtrudeGeometry(s, { depth: h - e, bevelEnabled: true, bevelThickness: e, bevelSize: e / 2, bevelSegments: 1, curveSegments: 64 }).rotateX(-Math.PI / 2); };
  const { r0, pas, rangs, marche } = HEMI, hemi = new THREE.Group(); hemi.position.set(HEMI.x, 0, HEMI.z); machine.add(hemi);
  poser(dalle(6.7, 0.06, 5.2, 0.3), M.fonce, 0, 0.02, -0.45, hemi);
  for (let i = 0; i < rangs; i++) poser(secteur(r0 + (i - 0.5) * pas, i === rangs - 1 ? r0 + (i + 0.55) * pas : r0 + (rangs - 0.45) * pas, (i + 1) * marche), i % 2 ? M.vert : mat("#4c7562", { roughness: 0.5 }), 0, 0.04, 0, hemi);
  poser(secteur(r0 + (rangs - 0.4) * pas, r0 + (rangs - 0.4) * pas + 0.1, rangs * marche + 0.34), M.bois, 0, 0.04, 0, hemi); poser(secteur(r0 + (rangs - 0.4) * pas - 0.02, r0 + (rangs - 0.4) * pas + 0.12, 0.05), M.laiton, 0, rangs * marche + 0.38, 0, hemi);
  // Les 7 premiers rangs comptent exactement 289 sièges : la majorité absolue. Les 5 suivants, 288.
  const RM = 7, compte = (() => { const n = []; const partage = (a, b, total) => { const l = []; for (let i = a; i < b; i++) l.push(Math.PI * (r0 + i * pas) - 0.6); const s = l.reduce((x, y) => x + y, 0), q = l.map((x) => Math.round((x / s) * total)); q[q.length - 1] += total - q.reduce((x, y) => x + y, 0); n.push(...q); }; partage(0, RM, MAJORITE); partage(RM, rangs, SIEGES - MAJORITE); return n; })();
  const sieges = [];
  compte.forEach((n, i) => {
    const r = r0 + i * pas, allee = 0.1 / Math.sqrt(r), libre = Math.PI - 5 * allee - 0.06, rang = [];
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, a = 0.03 + u * libre + Math.floor(u * 6) * allee; rang.push(V(r * Math.cos(a), 0.04 + (i + 1) * marche, -r * Math.sin(a))); }
    rang.sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.x - b.x); sieges.push(...rang); // du centre vers les bords : aucun côté n'a de sens politique
  });
  const chevilles = new THREE.InstancedMesh(tour([[0, 0.17], [0.026, 0.165], [0.043, 0.145], [0.046, 0.12], [0.036, 0.095], [0.034, -0.1], [0, -0.1]], 14), mat("#ffffff", { roughness: 0.38 }), SIEGES); chevilles.castShadow = chevilles.receiveShadow = true; chevilles.frustumCulled = false; hemi.add(chevilles);
  { const r = r0 + (RM - 0.5) * pas, m = poser(new THREE.TorusGeometry(r, 0.022, 8, 90, Math.PI).rotateX(-Math.PI / 2), M.laiton, 0, 0.045 + RM * marche + marche, 0, hemi); m.castShadow = false; }
  const repere = poser(bloc(0.56, 0.24, 0.04, 0.04, 0.01), M.laiton, r0 + (RM - 0.5) * pas, 0.22, 0.05, hemi); plaque(0.5, 0.18, dessin(200, 72, (x) => { x.fillStyle = "#fff8e6"; x.fillRect(0, 0, 200, 72); x.fillStyle = ENCRE; x.font = `600 58px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("289", 100, 39); }), 0, 0, 0.022, repere);
  // La tribune, et le texte posé dessus
  poser(secteur(0.02, 0.72, 0.16), M.bois, 0, 0.04, 0.12, hemi); poser(bloc(0.9, 0.36, 0.3, 0.03), M.bois, 0, 0.36, 0.02, hemi); poser(bloc(1.0, 0.05, 0.42, 0.02, 0.01), M.laiton, 0, 0.56, 0.02, hemi);
  // Pupitre des voix
  const pupitre = new THREE.Group(); pupitre.position.set(-0.35, 0.08, 1.45); pupitre.rotation.x = -0.5; hemi.add(pupitre);
  poser(bloc(4.5, 1.0, 0.5, 0.1), M.vert, 0, 0.18, -0.12, pupitre);
  const texVoix = dessin(1160, 100, () => {}), voix = [0, 1, 2].map((i) => { const x = (i - 1) * 1.44; poser(bloc(1.04, 0.5, 0.03, 0.05, 0.01), M.noir, x, 0.09, 0.14, pupitre); poser(bloc(1.12, 0.035, 0.06, 0.01, 0.005), M.acier, x, 0.345, 0.16, pupitre); poser(bloc(1.12, 0.035, 0.06, 0.01, 0.005), M.acier, x, -0.165, 0.16, pupitre); return compteur(3, 0.31, 0.48, chiffresSombres, pupitre, x, 0.09, -0.3); });
  plaque(4.3, 0.24, texVoix, 0, 0.5, 0.131, pupitre, { roughness: 0.34 });
  const legendes = { vote: ["pour", "abstention", "contre"], motion: ["pour la motion", "seuil", "ne la votent pas"] }; let modeVoix = "";
  const legender = (m) => { if (m === modeVoix) return; modeVoix = m; texVoix.refaire((x, l, h) => { x.fillStyle = VERT; x.fillRect(0, 0, l, h); x.fillStyle = "#f8f1e0"; x.font = `600 60px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; legendes[m].forEach((t, i) => x.fillText(t, l / 2 + (i - 1) * 388, h / 2 + 3, 380)); }); };
  legender("vote");

  /* ---- Levier du 49.3 ---- */
  const lev = new THREE.Group(); lev.position.set(-0.3, 0, 2.15); machine.add(lev);
  poser(dalle(1.1, 0.12, 1.7, 0.1), M.ivoire, 0, 0.06, 0, lev); { const p = plaque(0.8, 0.36, dessin(320, 144, (x) => { x.fillStyle = IVOIRE; x.fillRect(0, 0, 320, 144); x.fillStyle = ENCRE; x.font = `700 128px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("49.3", 160, 80); }), 0, 0.124, 0.6, lev); p.rotation.x = -Math.PI / 2; }
  for (const x of [-0.2, 0.2]) poser(bloc(0.06, 0.46, 0.5, 0.12, 0.012).rotateY(0), M.acier, x, 0.32, -0.2, lev);
  const bras = new THREE.Group(); bras.position.set(0, 0.4, -0.2); lev.add(bras); poser(new THREE.CylinderGeometry(0.09, 0.09, 0.44, 24).rotateZ(Math.PI / 2), M.noir, 0, 0, 0, bras); poser(new THREE.CylinderGeometry(0.045, 0.06, 1.1, 16).translate(0, 0.55, 0), M.acier, 0, 0, 0, bras); poser(new THREE.SphereGeometry(0.17, 32, 24), M.rouge, 0, 1.18, 0, bras);
  const temoins = [0, 1, 2].map((i) => poser(new THREE.SphereGeometry(0.06, 20, 12), mat("#3d4a43", { emissive: VERMILLON, emissiveIntensity: 0, roughness: 0.3 }), (i - 1) * 0.26, 0.13, 0.28, lev));

  /* ---- Carte de crise ---- */
  const CL = 2.42, CH = 2.3, texCarte = dessin(1008, 958, () => {}), carte = new THREE.Group(); machine.add(carte);
  poser(dalle(CL, 0.05, CH, 0.12, 0.012), mat("#fffaf0", { roughness: 0.7 }), 0, 0, 0, carte);
  const imp = (y, tex, retourne) => { const g = new THREE.ShapeGeometry(forme(CL - 0.05, CH - 0.05, 0.1), 8), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (CL - 0.05) + 0.5, p.getY(i) / (CH - 0.05) + 0.5); const o = new THREE.Mesh(g, mat("#ffffff", { map: tex, roughness: 0.7 })); o.rotation.x = retourne ? Math.PI / 2 : -Math.PI / 2; o.position.y = y; o.receiveShadow = true; carte.add(o); };
  imp(0.027, texCarte); imp(-0.027, dessin(420, 490, (x) => { x.fillStyle = VERMILLON; x.fillRect(0, 0, 420, 490); x.strokeStyle = "#f7c9b8"; x.lineWidth = 7; for (let i = -10; i < 22; i++) { x.beginPath(); x.moveTo(i * 44, 0); x.lineTo(i * 44 + 490, 490); x.stroke(); } x.fillStyle = VERMILLON; x.beginPath(); x.arc(210, 245, 88, 0, 7); x.fill(); x.fillStyle = "#fffaf0"; x.font = `700 130px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 210, 254); }), true);
  const pion = poser(tour([[0, 0], [0.19, 0], [0.2, 0.03], [0.2, 0.09], [0.17, 0.12], [0.1, 0.13], [0.07, 0.24], [0.11, 0.3], [0.12, 0.36], [0.08, 0.43], [0, 0.45]], 32), M.vert, 0, 0.03, 0, carte);
  let crise = null;
  const peindreCarte = (c) => texCarte.refaire((x, l, h) => {
    x.fillStyle = "#fffaf0"; x.fillRect(0, 0, l, h); x.fillStyle = VERMILLON; x.fillRect(0, 0, l, 96); x.fillStyle = "#fffaf0"; x.textBaseline = "middle"; x.font = `600 58px ${POLICE}`; x.textAlign = "left"; x.fillText("Crise", 44, 50);
    x.fillStyle = ENCRE; x.font = `700 112px ${POLICE}`; x.fillText(c.nom, 44, 178, l - 88); x.font = `600 64px ${POLICE}`; x.fillText(c.cout ? `coût immédiat : ${c.cout} Md€` : "pas de coût immédiat", 44, 290);
    c.choix.forEach((o, i) => { const y = 366 + i * 288; x.strokeStyle = ENCRE; x.lineWidth = 5; x.strokeRect(44, y, l - 88, 258); x.fillStyle = ENCRE; x.font = `600 80px ${POLICE}`; lignes(x, o.nom, 620).forEach((t, k, a) => x.fillText(t, 78, y + 132 + (k - (a.length - 1) / 2) * 84)); });
  });

  /* ---- Bilan imprimé et tampon ---- */
  const imprimante = poser(bloc(2.9, 0.22, 0.42, 0.08), M.vert, 2.95, 0.11, 0.86); poser(bloc(2.5, 0.05, 0.06, 0.02, 0.006), M.noir, 0, -0.06, 0.2, imprimante); poser(bloc(2.6, 0.03, 0.05, 0.01, 0.005), M.acier, 0, -0.015, 0.215, imprimante);
  const PL = 2.3, PH = 2.3, texBilan = dessin(1012, 1012, () => {}), coupe = new THREE.Plane(V(0, 0, 1), -1.08);
  const bilan = poser(new THREE.PlaneGeometry(PL, PH), mat("#ffffff", { map: texBilan, roughness: 0.9, clippingPlanes: [coupe], clipShadows: true }), 2.95, 0.03, 0); bilan.rotation.x = -Math.PI / 2; bilan.castShadow = false;
  const texMarque = dessin(512, 300, () => {}), marque = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.68), new THREE.MeshBasicMaterial({ map: texMarque, transparent: true, depthWrite: false, toneMapped: false })); marque.rotation.set(-Math.PI / 2, 0, 0.13); marque.position.set(3.32, 0.036, 2.98); machine.add(marque);
  const boite = V(5.6, 0, 1.75); poser(dalle(1.5, 0.14, 1.0, 0.1), M.acier, boite.x, 0.07, boite.z); poser(dalle(1.3, 0.04, 0.8, 0.06, 0.01), mat("#5b2130", { roughness: 0.95 }), boite.x, 0.145, boite.z);
  const tampon = new THREE.Group(); machine.add(tampon); poser(dalle(1.2, 0.1, 0.7, 0.05), M.noir, 0, 0.05, 0, tampon); poser(dalle(1.24, 0.14, 0.74, 0.06), M.bois, 0, 0.17, 0, tampon);
  poser(tour([[0, 0], [0.16, 0], [0.15, 0.06], [0.085, 0.16], [0.075, 0.4], [0.13, 0.55], [0.21, 0.68], [0.22, 0.82], [0.15, 0.95], [0, 0.99]], 40), M.rouge, 0, 0.23, 0, tampon);
  const peindreBilan = (f, titre) => {
    texBilan.refaire((x, l, h) => {
      x.fillStyle = "#fffaf0"; x.fillRect(0, 0, l, h); x.fillStyle = "#d9cdb8"; for (let i = 0; i < 24; i++) for (const c of [26, l - 26]) { x.beginPath(); x.arc(c, 24 + i * 44, 8, 0, 7); x.fill(); }
      x.fillStyle = ENCRE; x.textBaseline = "middle"; x.textAlign = "left"; x.font = `700 76px ${POLICE}`; lignes(x, titre, l - 150).forEach((t, i) => x.fillText(t, 74, 84 + i * 78)); const y0 = 250;
      f.lignes.forEach((g, i) => { const y = y0 + i * 124, W = l - 150; x.font = `600 52px ${POLICE}`; x.textAlign = "left"; x.fillText(g.nom, 74, y); x.textAlign = "right"; x.fillText(`${g.points} / ${g.max}`, l - 74, y); x.fillStyle = "#e4d9c4"; x.fillRect(74, y + 36, (W * g.max) / 50, 26); x.fillStyle = VIOLET; x.fillRect(74, y + 36, (W * g.points) / 50, 26); x.fillStyle = ENCRE; });
    });
    texMarque.refaire((x) => { x.strokeStyle = x.fillStyle = "#b72c1c"; x.globalAlpha = 0.92; x.lineWidth = 14; x.beginPath(); x.roundRect(14, 14, 484, 272, 26); x.stroke(); x.font = `700 176px ${POLICE}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(f.total), f.total > 9 ? 170 : 150, 158); x.font = `600 84px ${POLICE}`; x.fillText("/ 100", 372, 178); });
    demander();
  };

  /* ---- État affiché ---- */
  const T = { deficit: 5.68, dette: 108.6, rue: 20, syndicats: 15, annee: 2027, objectif: 12, vanD: 0, vanR: 0, transfert: 0, tiroir: 0, levier: 0, temoins: 0, carte: 0, choix: 0, bilan: 0, tampon: 0, pour: 0, abst: 0, contre: 0, balayage: 0 }, A = { ...T };
  let camCible = 0, cam = 0, voteEtat = { pour: 0, abst: 0, contre: 0, motion: false }, L = 0, H = 0, visible = true, image = 0, avant = 0, perdu = false, survol = -1, tenu = null, forcer = true;
  const mObj = new THREE.Object3D(), coul = new THREE.Color(); let cleSieges = "";

  // Cadrages : cible, azimut, hauteur (degrés), largeur et hauteur à montrer ; puis la variante des écrans étroits.
  const VUES = [
    { t: [0.15, 1.95, 0], az: -21, el: 19, l: 15.3, h: 10.2 },
    { t: [3.75, 3.4, -2], az: -10, el: 8, l: 6.0, h: 6.7, m: { t: [2.95, 3.3, -2], l: 5.6, h: 6.1 } },
    { t: [2.75, 1.15, 0.7], az: -7, el: 30, l: 9, h: 9.2, m: { t: [2.7, 1.3, 0.6], l: 8.7, h: 9.9 } },
    { t: [-4.05, 0.3, 0.85], az: 0, el: 47, l: 6.8, h: 5.4, m: { l: 6.5, h: 5 } },
    { t: [-3.15, 0.45, 0.9], az: 15, el: 42, l: 8.7, h: 6.2, m: { t: [-3, 0.45, 0.9], l: 8, h: 5.4 } },
    { t: [0.45, 1.75, 0.3], az: -17, el: 13, l: 15.2, h: 9.4, m: { t: [0.35, 1.8, 0.3], l: 14.6, h: 9.4 } },
    { t: [2.6, 1.95, 0], az: 9, el: 32, l: 9.4, h: 10.2, m: { t: [2.6, 1.85, 0.1], l: 8.6, h: 9.6 } },
    { t: [3.5, 0.15, 1.75], az: -8, el: 52, l: 5.6, h: 4.6, m: { t: [3.4, 0.1, 1.8], l: 5.0, h: 4 } },
    { t: [0.35, 1.9, 0], az: 19, el: 17, l: 15.8, h: 10.2 },
  ];
  function cadrer() {
    const etroit = L < 860, i = Math.floor(cam), f = lisse(part(cam - i, 0.12, 0.88)), lire = (v) => { const m = etroit ? { ...v, ...v.m } : v; return [...m.t, m.az, m.el, m.l, m.h]; }, a = lire(VUES[borne(i, 0, 8)]), b = lire(VUES[borne(i + 1, 0, 8)]), v = a.map((x, k) => mix(x, b[k], f));
    const libre = etroit ? { x: 0.02, y: 0.09, l: 0.96, h: 0.89 } : { x: L > 1700 ? 0.36 : 0.4, y: 0.07, l: L > 1700 ? 0.61 : 0.58, h: 0.9 };
    const tan = Math.tan((FOV * Math.PI) / 360), d = Math.max(v[6] / (2 * tan * libre.h), v[5] / (2 * tan * (L / H) * libre.l)), az = (v[3] * Math.PI) / 180, el = (v[4] * Math.PI) / 180;
    camera.position.set(v[0] + Math.sin(az) * Math.cos(el) * d, v[1] + Math.sin(el) * d, v[2] + Math.cos(az) * Math.cos(el) * d); camera.lookAt(v[0], v[1], v[2]);
    camera.setViewOffset(L, H, (0.5 - libre.x - libre.l / 2) * L, (0.5 - libre.y - libre.h / 2) * H, L, H);
  }

  function peindreSieges() {
    const cle = [A.balayage, voteEtat.pour, voteEtat.abst, voteEtat.motion].join(); if (cle === cleSieges) return; cleSieges = cle;
    const front = A.balayage * (SIEGES + 60), { pour, abst, motion } = voteEtat;
    for (let i = 0; i < SIEGES; i++) {
      const k = lisse((front - i) / 60), camp = i < pour ? 0 : motion ? 3 : i < pour + abst ? 1 : 2, haut = [0.1, 0.035, -0.045, 0][camp];
      mObj.position.copy(sieges[i]); mObj.position.y += 0.02 + haut * k + Math.sin(k * Math.PI) * 0.05; mObj.updateMatrix(); chevilles.setMatrixAt(i, mObj.matrix);
      chevilles.setColorAt(i, coul.copy(REPOS).lerp([POUR, ABST, CONTRE, REPOS][camp], k));
    }
    chevilles.instanceMatrix.needsUpdate = true; chevilles.instanceColor.needsUpdate = true;
  }

  function dessiner(t) {
    image = 0; if (!visible || perdu || document.hidden || !L) { avant = 0; return; }
    const dt = avant ? Math.min(0.05, (t - avant) / 1000) : 1 / 60; avant = t; const k = reduit() || forcer ? 1 : 1 - Math.exp(-dt * 9), kc = reduit() || forcer ? 1 : 1 - Math.exp(-dt * 7); let bouge = false;
    for (const n in T) { const d = T[n] - A[n], fin = Math.abs(d) < (n === "dette" || n === "annee" || n === "rue" || n === "syndicats" || n === "pour" || n === "contre" || n === "abst" ? 0.01 : 0.0006); if (fin) A[n] = T[n]; else { A[n] += d * k; bouge = true; } }
    if (Math.abs(camCible - cam) < 0.0004) cam = camCible; else { cam += (camCible - cam) * kc; bouge = true; }
    for (const d of dossiers) {
      if (Math.abs(d.but - d.p) < 0.0008) d.p = d.but; else { d.p += (d.but - d.p) * (reduit() || forcer ? 1 : 1 - Math.exp(-dt * 6)); bouge = true; }
      const vise = d.r === dossiers[survol]?.r && !d.glisse ? 1 : 0; if (Math.abs(vise - d.leve) < 0.002) d.leve = vise; else { d.leve += (vise - d.leve) * k; bouge = true; }
      const zt = d.rang.z + A.tiroir * 1.72, a = lisse(part(d.p, 0, 0.32)), b = lisse(part(d.p, 0.2, 0.84)), c = lisse(part(d.p, 0.72, 1)), haut = 1.75;
      if (d.glisse) d.g.position.lerp(d.glisse, reduit() ? 1 : 1 - Math.exp(-dt * 20)), (bouge ||= d.g.position.distanceTo(d.glisse) > 0.004);
      else d.g.position.set(mix(d.rang.x, d.place.x, b), mix(mix(d.rang.y, haut, a), d.place.y, c) + d.leve * 0.24, mix(zt, d.place.z, b));
      d.g.rotation.x = d.glisse ? 0 : Math.sin(b * Math.PI) * 0.22;
    }
    forcer = false;
    tiroir.position.z = A.tiroir * 1.72; niveauDeficit(A.deficit / CUVE.max); niveauDette(A.dette / DETTE.max); niveauxTubes[0](A.rue / 100); niveauxTubes[1](A.syndicats / 100);
    const surface = CUVE.y + borne(A.deficit / CUVE.max) * CUVE.h; jet.scale.y = Math.max(0.01, 4.93 - surface); jet.visible = A.transfert < 0.5;
    jetFin.visible = false; vanneD.rotation.z = -A.vanD * 0.08; vanneR.rotation.z = -A.vanR * 0.08; vanneA.rotation.z = -A.transfert * 3;
    bague.position.y = CUVE.y + (A.objectif / CUVE.max) * CUVE.h; annee(A.annee); voyants.forEach((v, i) => { const e = borne(A.annee - 2027 - i + 1); v.material.emissiveIntensity = e * 0.9; v.material.color.set("#33453d").lerp(coul.set("#ffc566"), e); });
    bras.rotation.x = mix(-0.62, 0.7, lisse(A.levier)); temoins.forEach((o, i) => (o.material.emissiveIntensity = borne(A.temoins - i) * 1.2));
    peindreSieges(); legender(voteEtat.motion ? "motion" : "vote"); voix[0](Math.round(A.pour)); voix[1](Math.round(A.abst)); voix[2](Math.round(A.contre));
    { // chute : la carte tombe en tournoyant, touche, puis s'aplatit
      const p = A.carte, q = 1 - (1 - p) ** 1.0, r = 1 - lisse(part(q, 0, 0.92)); carte.visible = p > 0.002; pion.visible = p > 0.96; carte.position.set(CARTE.x + Math.sin(r * 5) * 0.5 * r, CARTE.y + 7.4 * r ** 1.3, CARTE.z - r * 1.2); carte.rotation.set(r * 5.2, -0.09 + r * 1.4, Math.sin(r * 6.5) * 0.6); pion.position.set(0.88, 0.03, mix(0.04, 0.73, A.choix)); pion.position.y += Math.sin(A.choix * Math.PI) * 0.5; }
    bilan.position.z = 1.09 + PH * (A.bilan - 0.5); bilan.visible = A.bilan > 0.003;
    { const p = A.tampon, a = lisse(part(p, 0, 0.42)), b = lisse(part(p, 0.42, 0.62)), c = lisse(part(p, 0.7, 1)), x = mix(boite.x, 3.32, a), z = mix(boite.z, 2.98, a), y = 0.165 + Math.sin(a * Math.PI * 0.5) * 1.5 * (1 - b) - b * 0.125;
      tampon.position.set(mix(x, boite.x, c), y + Math.sin(c * Math.PI) * 1.7 + c * 0.125, mix(z, boite.z, c)); tampon.rotation.y = 0.13 * a * (1 - c); marque.visible = p > 0.6; }
    cadrer(); rendu.render(monde, camera);
    if (bouge) demander(); else avant = 0;
  }
  function demander() { if (!image && visible && !perdu) image = requestAnimationFrame(dessiner); }

  function taille() { const l = hote.clientWidth, h = hote.clientHeight; if (!l || !h || (l === L && h === H)) return; L = l; H = h; rendu.setPixelRatio(Math.min(devicePixelRatio || 1, l < 860 ? 2 : 1.75)); rendu.setSize(l, h, false); camera.aspect = l / h; demander(); }
  new ResizeObserver(taille).observe(hote); taille();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; avant = 0; demander(); }).observe(hote);
  document.addEventListener("visibilitychange", () => { avant = 0; demander(); });
  toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; }); toile.addEventListener("webglcontextrestored", () => { perdu = false; cleSieges = ""; demander(); });

  /* ---- Saisir un dossier ---- */
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2(), planTenu = new THREE.Plane(), P = V(0, 0, 0);
  let actif = false;
  const vise = (e) => { const b = toile.getBoundingClientRect(); souris.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); rayon.setFromCamera(souris, camera); };
  const toucher = (e) => { if (!actif) return -1; vise(e); const c = rayon.intersectObjects(dossiers.map((d) => d.cible), false)[0]; return c ? c.object.userData.i : -1; };
  const survoler = (i, e) => { if (i !== survol) { survol = i; toile.style.cursor = i < 0 ? "" : "grab"; demander(); } surSurvol(i < 0 ? null : dossiers[i].r, e); };
  toile.addEventListener("pointermove", (e) => {
    if (tenu) { if (!tenu.bouge && Math.hypot(e.clientX - tenu.x, e.clientY - tenu.y) < 6) return; if (e.pointerType !== "mouse") return; tenu.bouge = true; vise(e); if (rayon.ray.intersectPlane(planTenu, P)) { tenu.d.glisse = P.clone(); toile.style.cursor = "grabbing"; surSurvol(null); demander(); } return; }
    if (e.pointerType === "mouse") survoler(toucher(e), e);
  });
  toile.addEventListener("pointerleave", () => !tenu && survoler(-1));
  toile.addEventListener("pointerdown", (e) => { if (e.button) return; const i = toucher(e); if (i < 0) return; tenu = { d: dossiers[i], x: e.clientX, y: e.clientY, bouge: false }; if (e.pointerType === "mouse") { toile.setPointerCapture(e.pointerId); planTenu.setFromNormalAndCoplanarPoint(camera.getWorldDirection(V(0, 0, 0)).negate(), V(dossiers[i].g.position.x, 1.2, 1.2)); } });
  const lacher = (e, annule) => {
    if (!tenu) return; const { d, bouge: b, x, y } = tenu; tenu = null; toile.style.cursor = "";
    if (annule) { d.glisse = null; return demander(); }
    if (!b) { if (Math.hypot(e.clientX - x, e.clientY - y) < 10) surChoix(d.r.id); return; }
    const ecart = (p) => { const q = p.clone().project(camera); return Math.hypot((q.x - souris.x) * L, (q.y - souris.y) * H); }, versPeigne = ecart(d.place) < ecart(V(d.rang.x, d.rang.y + 0.4, d.rang.z + A.tiroir * 1.72));
    d.glisse = null; surChoix(d.r.id, versPeigne); survoler(-1); demander();
  };
  toile.addEventListener("pointerup", (e) => lacher(e)); toile.addEventListener("pointercancel", (e) => lacher(e, true));

  return {
    maj(etat, vue, { voteEtat: v, poses, saisie }) { Object.assign(T, etat); camCible = vue; if (v) { voteEtat = v; } dossiers.forEach((d) => (d.but = poses[d.r.id] || 0)); actif = saisie; if (!saisie && survol >= 0) survoler(-1); demander(); },
    crise(c) { if (c !== crise) { crise = c; peindreCarte(c); demander(); } }, bilan: peindreBilan,
    net() { forcer = true; demander(); }, toile,
  };
}
