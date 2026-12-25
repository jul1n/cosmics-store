// Le hall : un mur courbe où les captures sont accrochées. Chaque œuvre a une masse, un crochet (un ressort) et bouscule ses voisines.
// Les places sont calculées à plat (x le long du mur, y en hauteur, z vers le visiteur), puis enroulées sur le mur.
import * as THREE from "./vendor/three.module.min.js";

const RAYON = 15, FOCALE = 26, TAN = Math.tan((FOCALE * Math.PI) / 360), ENCRE = "#151918", CITRON = "#c5f277";
const L = 1.7, HT = 1.1, TL = 0.66, TH = 1.34; // tableau d'ordinateur, tableau de téléphone
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, lisse = (t) => t * t * (3 - 2 * t);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hasard = (i) => ((i * 7919) % 13) / 13 - 0.5;

function rect(l, h, r) {
  const s = new THREE.Shape(), x = l / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
const bloc = (l, h, e, r, b = 0.02) => new THREE.ExtrudeGeometry(rect(l, h, r), { depth: e - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -e / 2 + b);
async function image(url) {
  let src = url;
  if (/\.svg(\?|$)/.test(url)) { const t = await (await fetch(url)).text(); src = URL.createObjectURL(new Blob([/<svg[^>]*\swidth=/.test(t) ? t : t.replace("<svg ", '<svg width="256" height="256" ')], { type: "image/svg+xml" })); }
  const i = new Image(); i.crossOrigin = "anonymous"; i.src = src; await i.decode(); return i;
}

export function creerScene(hote, { reduit, marges, surChoix, surDepot, surVise }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.toneMapping = THREE.NeutralToneMapping;
  const toile = rendu.domElement; toile.setAttribute("aria-hidden", "true");
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.5, 80);
  { const piece = new THREE.Scene(), pan = (c, f, x, y, z, ...d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(f), side: THREE.DoubleSide })); m.position.set(x, y, z); piece.add(m); };
    pan("#e4e6df", 0.8, 0, 0, 0, 20, 20, 20); pan("#ffffff", 5, 0, 9, 3, 12, 0.3, 3);
    const p = new THREE.PMREMGenerator(rendu); monde.environment = p.fromScene(piece, 0.03).texture; p.dispose(); }
  const lampe = new THREE.DirectionalLight("#fff8ea", 1.6); lampe.castShadow = true; lampe.shadow.mapSize.set(2048, 2048); lampe.shadow.radius = 4; lampe.shadow.bias = -0.0006; lampe.shadow.normalBias = 0.03; monde.add(lampe, lampe.target);
  const mat = (color, plus) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...plus });

  /* ---- Le bâtiment ---- */
  const mur = new THREE.Group(); mur.position.z = RAYON; monde.add(mur);
  const arc = (r, h, x0, x1) => new THREE.CylinderGeometry(r, r, h, Math.max(8, Math.ceil((x1 - x0) * 3)), 1, true, Math.PI - x1 / RAYON, (x1 - x0) / RAYON);
  const halo = document.createElement("canvas"); halo.width = 256; halo.height = 512;
  { const x = halo.getContext("2d"); x.fillStyle = "#d9dbd3"; x.fillRect(0, 0, 256, 512); const g = x.createRadialGradient(128, 120, 10, 128, 170, 300); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); for (const d of [-256, 0, 256]) { x.setTransform(1, 0, 0, 1.25, d, 0); x.fillStyle = g; x.fillRect(-256, 0, 768, 512); } }
  const lumiere = new THREE.CanvasTexture(halo); lumiere.colorSpace = THREE.SRGBColorSpace; lumiere.wrapS = THREE.RepeatWrapping; lumiere.repeat.x = 22;
  const platre = mat("#ffffff", { map: lumiere, roughness: 0.95, side: THREE.BackSide }), beton = mat("#c3c6bd", { roughness: 0.5 });
  const paroi = new THREE.Mesh(new THREE.CylinderGeometry(RAYON + 0.12, RAYON + 0.12, 1, 180, 1, true), platre), sol = new THREE.Mesh(new THREE.CircleGeometry(RAYON + 0.12, 96), beton), plinthe = new THREE.Mesh(new THREE.CylinderGeometry(RAYON + 0.05, RAYON + 0.05, 0.16, 180, 1, true), mat(ENCRE, { side: THREE.BackSide }));
  sol.rotation.x = -Math.PI / 2; paroi.receiveShadow = sol.receiveShadow = true; mur.add(paroi, sol, plinthe);
  const salle2 = new THREE.Mesh(new THREE.BufferGeometry(), mat("#a9c3cc", { roughness: 0.95, side: THREE.BackSide })); salle2.receiveShadow = true; mur.add(salle2);
  const portes = [-1, 1].map((cote) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BufferGeometry(), mat("#2b3330", { side: THREE.DoubleSide, roughness: 0.45 })), poignee = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 14), mat(CITRON)); m.castShadow = m.receiveShadow = poignee.castShadow = true; m.userData.porte = true; g.add(m, poignee); mur.add(g); return { g, m, poignee, cote }; });
  const socle = new THREE.Group(), socleM = new THREE.Mesh(bloc(4.6, 0.8, 1.5, 0.04), mat(CITRON, { roughness: 0.6 })); socleM.castShadow = socleM.receiveShadow = true; socleM.position.y = 0.4; socle.add(socleM); monde.add(socle);

  let W = 16, H = 10, ppu = 90, SOL = -4, S = 20, LP = 12, portrait = false, visible = true, img = 0, avant = 0;
  let dispo = null, ouvert = null, vedette = null, tenu = null, survol = null, vise = null, places = null, porteClic = 0, actif = null, qClic = 0, tour = 0, tourV = 0;
  const corps = new Map(), minis = new Map(), etiquettes = new Map(), liens = [];
  const but = { q1: 0, q2: 0, q3: 0, cote: 0, trajet: 0, porte: 0, mele: 0, mien: 0 }, e = { ...but };
  const vue = { px: 0, py: 0, x: 0, y: 0, pas: 0, pasV: 0, sur: 1, nuit: 0 };
  let nuit = 0, invite = null, invitee = false;

  /* ---- À plat <-> sur le mur ---- */
  const trajet = () => e.trajet * S + vue.pas;
  const enrouler = (x, y, z, o = V()) => { const a = (x - trajet()) / RAYON, r = RAYON - z; return o.set(r * Math.sin(a), y, RAYON - r * Math.cos(a)); };
  const derouler = (p) => V(Math.atan2(p.x, RAYON - p.z) * RAYON + trajet(), p.y, RAYON - Math.hypot(p.x, RAYON - p.z));

  const calque = document.createElement("div"); calque.className = "etiquettes"; calque.setAttribute("aria-hidden", "true");
  function etiquette(cle, texte, genre) {
    let t = etiquettes.get(cle); if (!t) { t = { el: document.createElement("span"), p: V() }; calque.append(t.el); etiquettes.set(cle, t); }
    if (t.texte !== texte || t.genre !== genre) { t.texte = texte; t.genre = genre; t.el.className = genre; t.el.textContent = texte; t.demi = 0; }
    t.vu = true; return t;
  }

  /* ---- Une œuvre ---- */
  const G = { cadre: bloc(L, HT, 0.13, 0.03), face: new THREE.PlaneGeometry(L - 0.09, HT - 0.09), cadreT: bloc(TL, TH, 0.1, 0.07), faceT: new THREE.PlaneGeometry(TL - 0.07, TH - 0.07) };
  const textures = new Map();
  function texture(a, vueNom) { // la vraie capture, sinon l'icône et le nom
    const k = a.cle + vueNom; if (textures.has(k)) return textures.get(k);
    const pc = vueNom === "pc", c = document.createElement("canvas"); c.width = pc ? 960 : 360; c.height = pc ? 600 : 766;
    const x = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; textures.set(k, t);
    const fond = () => { x.fillStyle = a.iconBg; x.fillRect(0, 0, c.width, c.height); }, fini = () => { t.needsUpdate = true; demander(); };
    fond();
    if (a.ecrans[pc ? "pc" : "mobile"]) image(a.ecrans[pc ? "pc" : "mobile"]).then((i) => { x.drawImage(i, 0, 0, c.width, c.height); fini(); }).catch(() => {});
    else {
      const texte = () => { x.fillStyle = ENCRE; x.textAlign = "center"; let n = pc ? 64 : 38; do x.font = `800 ${n--}px system-ui, sans-serif`; while (x.measureText(a.name).width > c.width * 0.86); x.fillText(a.name, c.width / 2, c.height * 0.74); };
      texte(); if (a.iconUrl) image(a.iconUrl).then((i) => { const n = pc ? 230 : 170; x.imageSmoothingQuality = "high"; x.drawImage(i, (c.width - n) / 2, c.height * 0.56 - n, n, n); fini(); }).catch(() => {});
    }
    return t;
  }
  const ecranM = (t) => new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  function creer(a, mini) {
    const g = new THREE.Group(), pc = new THREE.Group(), m = new THREE.Mesh(G.cadre, mat(a.principal ? a.accent : ENCRE)), f = new THREE.Mesh(G.face, ecranM(texture(a, "pc")));
    m.castShadow = true; m.userData.cle = a.cle; f.position.z = 0.0665; pc.add(m, f); g.add(pc); g.scale.setScalar(0.001); monde.add(g);
    return { app: a, cle: a.cle, g, pc, m, p: V(), v: V(), T: V(), s: 0.001, vs: 0, S: 1, r: V(), vr: V(), R: 0, X: 0, delai: 0, mini, w: V() };
  }
  function enTelephone(b, oui) {
    if (oui && !b.tel) { const m = new THREE.Mesh(G.cadreT, b.m.material), f = new THREE.Mesh(G.faceT, ecranM(texture(b.app, "tel"))); m.castShadow = true; m.userData.cle = b.cle; f.position.z = 0.052; b.tel = new THREE.Group(); b.tel.add(m, f); b.mt = m; b.g.add(b.tel); }
    b.pc.visible = !oui; if (b.tel) b.tel.visible = oui;
  }
  // Ce qui n'accompagne que l'œuvre regardée de près : son téléphone, et le dos du tableau.
  const main = new THREE.Group(), mainF = new THREE.Mesh(G.faceT, ecranM(null)), mainM = new THREE.Mesh(G.cadreT, mat("#1b211f")); mainF.position.z = 0.052; mainM.castShadow = true; main.add(mainM, mainF);
  const dosC = document.createElement("canvas"); dosC.width = 1200; dosC.height = 750; const dosT = new THREE.CanvasTexture(dosC); dosT.colorSpace = THREE.SRGBColorSpace; dosT.anisotropy = 8;
  const dos = new THREE.Mesh(G.face, ecranM(dosT)); dos.rotation.y = Math.PI; dos.position.z = -0.0665;
  function regarder(cle) {
    if (cle === actif) return; const b = corps.get(cle); if (!b) return; actif = cle; b.g.add(main, dos); mainF.material.map = texture(b.app, "tel"); mainF.material.needsUpdate = true;
    const x = dosC.getContext("2d"), a = b.app, o = a.brut; x.fillStyle = "#e6d3ae"; x.fillRect(0, 0, 1200, 750); x.strokeStyle = "#b99c68"; x.lineWidth = 26; x.strokeRect(13, 13, 1174, 724);
    x.fillStyle = "#fffdf6"; x.fillRect(70, 64, 1060, 622); x.fillStyle = ENCRE; x.font = "25px ui-monospace, Consolas, monospace"; x.textAlign = "left";
    JSON.stringify({ id: o.id, name: o.name, license: o.license, liveUrl: o.liveUrl, stack: o.stack, harness: { estimatedSizeKb: o.harness?.estimatedSizeKb, measured: o.harness?.measured } }, null, 2).split("\n").slice(0, 24).forEach((l, i) => x.fillText(l.slice(0, 74), 96, 98 + i * 25.2));
    dosT.needsUpdate = true;
  }

  function pas(b, dt) {
    if (b.delai > 0) { b.delai -= dt; return true; } if (b.elan > 0) b.elan -= dt;
    const K = b === tenu ? 260 : 44, C = 2 * Math.sqrt(K) * (b === tenu ? 0.9 : 0.62), T = b === tenu ? b.cible : b.T;
    b.v.x += ((T.x - b.p.x) * K - b.v.x * C) * dt; b.v.y += ((T.y - b.p.y) * K - b.v.y * C) * dt; b.v.z += ((T.z - b.p.z) * K - b.v.z * C) * dt; b.p.addScaledVector(b.v, dt);
    b.vs += ((b.S - b.s) * 90 - b.vs * 14) * dt; b.s = Math.max(0.001, b.s + b.vs * dt);
    const bx = b.X + borne(-b.v.y * 0.04, -0.6, 0.6), by = borne(b.v.x * 0.05, -0.7, 0.7), bz = b.R - borne(b.v.x * 0.02, -0.35, 0.35);
    b.vr.x += ((bx - b.r.x) * 34 - b.vr.x * 7) * dt; b.vr.y += ((by - b.r.y) * 34 - b.vr.y * 7) * dt; b.vr.z += ((bz - b.r.z) * 30 - b.vr.z * 4) * dt; b.r.addScaledVector(b.vr, dt);
    return b === tenu || b.v.lengthSq() > 3e-5 || b.p.distanceToSquared(T) > 3e-5 || Math.abs(b.S - b.s) > 2e-3 || Math.abs(b.vs) > 4e-3 || b.vr.lengthSq() > 2e-4 || Math.abs(b.r.y - by) > 3e-3 || Math.abs(b.r.z - bz) > 3e-3;
  }
  function chocs(l) { // seulement autour de l'œuvre tenue ou lancée : le mur au repos ne tremble pas
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j]; if (a !== tenu && b !== tenu && !(a.elan > 0) && !(b.elan > 0)) continue;
      const dx = b.p.x - a.p.x, dy = b.p.y - a.p.y, dz = b.p.z - a.p.z, min = (a.s + b.s) * 0.78, d = Math.hypot(dx * 0.8, dy * 1.2, dz); if (d >= min || d < 1e-5) continue;
      const ma = a === tenu ? 1e4 : a.s ** 3, mb = b === tenu ? 1e4 : b.s ** 3, J = ((min - d) * 9) / (ma + mb), nx = dx / d, ny = dy / d;
      a.v.x -= nx * J * mb; a.v.y -= ny * J * mb; b.v.x += nx * J * ma; b.v.y += ny * J * ma; b.vr.z -= nx * J * ma * 0.5; a.vr.z += nx * J * mb * 0.5;
    }
  }
  const poser = (b) => { b.p.copy(b.T); b.v.set(0, 0, 0); b.s = b.S; b.vs = 0; b.r.set(b.X, 0, b.R); b.vr.set(0, 0, 0); b.delai = 0; };

  /* ---- Accrochages : chacun rend { places, titres } ---- */
  function accrocher(paquets, mode, z) {
    const out = new Map(), titres = [], La = z.x1 - z.x0, Ha = z.y1 - z.y0, tel = mode === "telephone", cl = (tel ? TL : L) + 0.16, ch = (tel ? TH : HT) + 0.16, apps = paquets.flatMap((g) => g.apps);
    if (!apps.length) return { places: out, titres };
    if (mode === "salon" || mode === "poids") {
      const p = apps.map((a) => dispo.poids(a)), max = Math.max(...p), cote = mode === "poids" ? (i) => Math.cbrt(p[i] / max) * 2.5 : (i) => (apps[i].featuredRank ? 1.3 : 1), sous = mode === "poids" ? 26 / ppu : 0.02, mini = mode === "poids" ? 58 / ppu : 0;
      let u = 2.4, rs; const larg = (i) => Math.max(cote(i) * u * cl, mini);
      for (; u > 0.12; u *= 0.97) {
        rs = [{ l: 0, h: 0, i: [] }];
        // des rangées de longueurs voisines : on remplit jusqu'à la moyenne, pour le meilleur nombre de rangées
        const total = apps.reduce((s, _, i) => s + larg(i), 0), n = Math.max(1, Math.ceil(total / La - 0.02)), moy = total / n;
        apps.forEach((_, i) => { let r = rs.at(-1); if (r.i.length && (r.l + larg(i) > La || (rs.length < n && r.l + larg(i) * 0.5 > moy))) rs.push(r = { l: 0, h: 0, i: [] }); r.l += larg(i); r.h = Math.max(r.h, cote(i) * u * ch + sous); r.i.push(i); });
        if (rs.reduce((s, r) => s + r.h, 0) <= Ha) break;
      }
      const vide = (Ha - rs.reduce((s, r) => s + r.h, 0)) / (rs.length + 1); let y = z.y1 - vide;
      for (const r of rs) { const jeu = Math.min(0.5, (La - r.l) / (r.i.length + 1)); let x = (z.x0 + z.x1) / 2 - (r.l + jeu * (r.i.length - 1)) / 2; for (const i of r.i) { const l = larg(i), s = cote(i) * u; out.set(apps[i].cle, { x: x + l / 2, y: y - (r.h - sous) / 2, s, bas: s * HT / 2 }); x += l + jeu; } y -= r.h + vide; }
      return { places: out, titres };
    }
    const mini = Math.min(La * 0.47, 150 / ppu), titre = 32 / ppu; let u = 2.2, rs;
    for (; u > 0.15; u *= 0.97) {
      rs = [{ l: 0, h: 0, b: [] }];
      for (const g of paquets) { const n = g.apps.length, col = Math.min(n, Math.ceil(Math.sqrt(n * (tel ? 3.4 : 1.1)))), l = Math.max(col * cl * u, mini), h = Math.ceil(n / col) * ch * u + titre; let r = rs.at(-1); if (r.b.length && r.l + l + 0.5 > La) rs.push(r = { l: 0, h: 0, b: [] }); r.l += l + (r.b.length ? 0.5 : 0); r.h = Math.max(r.h, h); r.b.push({ g, col, l }); }
      if (rs.every((r) => r.l <= La) && rs.reduce((s, r) => s + r.h + 0.15, 0) <= Ha) break;
    }
    const vide = (Ha - rs.reduce((s, r) => s + r.h, 0)) / (rs.length + 1); let y = z.y1 - vide;
    for (const r of rs) {
      const jeu = Math.min(1, (La - r.l) / (r.b.length + 1)); let x = (z.x0 + z.x1) / 2 - (r.l + jeu * (r.b.length - 1)) / 2;
      for (const b of r.b) { const mx = x + b.l / 2, n = b.g.apps.length; titres.push([`${b.g.titre} · ${n}`, mx, y - titre * 0.45]); b.g.apps.forEach((a, i) => { const k = Math.floor(i / b.col), dans = Math.min(b.col, n - k * b.col); out.set(a.cle, { x: mx + (i % b.col - (dans - 1) / 2) * cl * u, y: y - titre - (k + 0.5) * ch * u, s: u }); }); x += b.l + jeu + 0.5; }
      y -= r.h + vide;
    }
    return { places: out, titres };
  }
  let zoneY1 = 4;
  function calculer() {
    if (!dispo) return; const hall = { x0: -W * 0.465, x1: W * 0.465, y0: SOL + (portrait ? 1.0 : 1.15), y1: zoneY1 };
    const p2 = { x0: S - LP / 2 + (portrait ? 0.4 : LP * 0.2), x1: S + LP / 2 - 0.4, y0: SOL + (portrait ? 2.6 : 1), y1: H / 2 - (portrait ? 1.7 : 1.9) };
    places = { seul: accrocher(dispo.seuls, dispo.mode, hall), mele: accrocher(dispo.meles, dispo.mode, hall), voisin: accrocher([{ apps: dispo.voisins }], "salon", p2) };
    for (const b of corps.values()) enTelephone(b, dispo.mode === "telephone" && Boolean(places.mele.places.get(b.cle)) && (b.app.principal || dispo.relie));
    viser();
  }
  function viser() { // la place de chacun, entre les deux accrochages
    if (!places) return; let i = 0, j = 0; const m = dispo.relie ? 1 : e.mele, exclus = dispo.exclus.length;
    for (const b of corps.values()) {
      const A = b.app.principal ? places.seul.places.get(b.cle) : places.voisin.places.get(b.cle), B = places.mele.places.get(b.cle) || A, k = lisse(borne(m * 1.35 - (b.app.principal ? 0 : (j++ % 5) * 0.07), 0, 1));
      if (!A) { b.T.set((i++ - (exclus - 1) / 2) * Math.min(0.75, (W * 0.8) / exclus), SOL + 0.3, 0.55); b.S = 0.5; b.X = -0.22; b.R = 0; continue; } // décrochée : au pied du mur
      b.T.set(mix(A.x, B.x, k), mix(A.y, B.y, k), b.app.principal ? 0 : Math.sin(k * Math.PI) * 3); b.S = mix(A.s, B.s, k); b.X = 0; b.R = 0; b.bas = (B.bas || 0);
    }
    const nb = minis.size, k = e.mien, ec = Math.min(L * 0.62 + 0.1, 4.2 / Math.max(1, nb)); let n = 0; for (const b of minis.values()) { b.T.set((n++ - (nb - 1) / 2) * ec, 0.8 + 0.31 * HT, 0.2 - (n % 2) * 0.12 * (ec < 1)); b.S = 0.62; b.X = -0.12; }
    if (reduit) for (const b of [...corps.values(), ...minis.values()]) if (b !== tenu) poser(b);
  }

  /* ---- Cadre ---- */
  function cadrer() {
    const l = hote.clientWidth, h = hote.clientHeight; if (!l || !h) return; const r = l / h, mg = marges(); portrait = r < 1.05;
    if (portrait) { W = 8; H = W / r; } else { H = 10; W = H * r; } ppu = l / W;
    SOL = -H / 2 + mg.bas / ppu + (portrait ? 0.95 : 0.8); zoneY1 = H / 2 - mg.haut / ppu - 0.2; LP = Math.min(13, W * 0.96); S = W / 2 + LP;
    camera.aspect = r; camera.updateProjectionMatrix(); rendu.setSize(l, h, false);
    const haut = H + 8; paroi.scale.y = haut; paroi.position.y = SOL + haut / 2; sol.position.y = SOL; plinthe.position.y = SOL + 0.08;
    salle2.geometry.dispose(); salle2.geometry = arc(RAYON + 0.08, haut, S - LP / 2, S + LP / 2); salle2.position.y = SOL + haut / 2;
    for (const p of portes) { p.m.geometry.dispose(); p.m.geometry = arc(RAYON - 0.42, haut, -LP / 4, LP / 4); p.m.position.y = SOL + haut / 2; const a = (-p.cote * (LP / 4 - 0.3)) / RAYON; p.poignee.position.set(Math.sin(a) * (RAYON - 0.55), SOL + 2.6, -Math.cos(a) * (RAYON - 0.55)); }
    lampe.position.set(-5, 13, 14); Object.assign(lampe.shadow.camera, { left: -W * 0.75, right: W * 0.75, top: H * 0.8, bottom: -H * 0.85, near: 1, far: 45 }); lampe.shadow.camera.updateProjectionMatrix();
    calculer(); demander();
  }

  /* ---- Boucle ---- */
  const tmp = V(), rot = new THREE.Quaternion(), rot2 = new THREE.Quaternion(), eul = new THREE.Euler();
  function ecrire() {
    for (const t of etiquettes.values()) t.vu = false;
    const pres = ouvert || e.q1 > 0.02, m = dispo?.relie ? 1 : e.mele;
    if (dispo && !pres && e.mien < 0.3) {
      for (const [t, x, y] of (m > 0.5 ? places.mele : places.seul).titres) etiquette("g:" + t, t, "groupe").p.copy(enrouler(x, y, 0.1));
      if (dispo.mode === "poids") for (const g of m > 0.5 ? dispo.meles : dispo.seuls) for (const a of g.apps) { const b = corps.get(a.cle); if (b !== tenu) etiquette("p:" + a.cle, dispo.ecrire(a), "poids").p.copy(enrouler(b.p.x, b.p.y - b.s * HT * 0.5 - 15 / ppu, b.p.z + 0.1)); }
      const q = tenu || corps.get(survol) || corps.get(vise) || corps.get(invite); if (q) etiquette("nom", q.cle === invite ? "Glissez-moi ou touchez-moi" : q.app.name, "nom").p.copy(q.w).add(tmp.set(0, -q.s * (q.tel?.visible ? TH : HT) * 0.55 - 16 / ppu, 0.6));
    }
    if (e.porte + porteClic > 0.45 && e.trajet > 0.4 && dispo.voisin) etiquette("voisin", dispo.voisin, "enseigne").p.copy(enrouler(S, H / 2 - (portrait ? 1.25 : 1.35), 0.2));
    if (!pres && e.trajet < 0.3) etiquette("socle", tenu ? "Lâchez ici" : minis.size ? `Votre magasin · ${minis.size}` : portrait ? "Posez une œuvre ici" : "Votre magasin : posez une œuvre ici", "socle").p.copy(socle.position).add(tmp.set(0, 0.4, 0.8));
    const l = hote.clientWidth, h = hote.clientHeight;
    for (const [k, t] of etiquettes) {
      if (!t.vu) { t.el.remove(); etiquettes.delete(k); continue; }
      tmp.copy(t.p).project(camera); const demi = t.demi || (t.demi = t.el.offsetWidth / 2 + 6), x = (tmp.x * 0.5 + 0.5) * l;
      t.el.hidden = k !== "nom" && (x < -40 || x > l + 40); t.el.style.transform = `translate(${(l > demi * 2 ? borne(x, demi, l - demi) : l / 2).toFixed(1)}px,${((0.5 - tmp.y * 0.5) * h).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  function dessiner(t) {
    img = 0; let dt = Math.min(0.05, (t - avant) / 1000); if (!(dt > 0)) dt = 0.016; avant = t; let bouge = false;
    const doux = reduit ? 1 : 1 - Math.exp(-dt * 9), vers = (o, c, b) => { const d = b - o[c]; if (Math.abs(d) < 6e-4) o[c] = b; else { o[c] += d * doux; bouge = true; } };
    const mele = e.mele; for (const k in but) vers(e, k, but[k]); if (mele !== e.mele) viser();
    vers(vue, "x", vue.px); vers(vue, "y", vue.py); vers(vue, "nuit", nuit); vers(vue, "sur", tenu ? (surSocle() ? 1.12 : 1.04) : 1);
    if (!geste?.mur) vers(vue, "pas", 0);
    const oq = ouvert ? 1 : 0; if (qClic !== oq) { qClic = reduit ? oq : borne(qClic + Math.sign(oq - qClic) * dt * 1.7, 0, 1); bouge = true; }
    const pc = lisse(borne(e.porte + porteClic, 0, 1)); for (const p of portes) p.g.rotation.y = -(S + p.cote * LP * (0.25 + 0.5 * pc)) / RAYON;
    mur.rotation.y = trajet() / RAYON;
    // le socle s'avance quand vient le tour de votre magasin
    const D = H / 2 / TAN, mi = lisse(e.mien), zs = mix(portrait ? 2.6 : 3.2, D * 0.42, mi), vh = (D - zs) * TAN, vw = vh * W / H, es = mix(portrait ? 0.78 : 0.86, Math.min(1.25, (vw * 2 * (portrait ? 0.9 : 0.46)) / 4.6), mi);
    socle.position.set(mix(0, portrait ? 0 : -vw * 0.46, mi) - trajet() * 1.4, mix(SOL, portrait ? vh * 0.12 : -vh * 0.62, mi), zs); socle.scale.setScalar(es * vue.sur); socle.rotation.y = mi * 0.22 + vue.x * 0.05; socle.visible = Math.abs(socle.position.x) < W;
    if (!reduit) { const n = Math.ceil(dt / 0.009), pt = dt / n, l = [...corps.values()].filter((b) => b.delai <= 0 && b.cle !== actifPres()); for (let i = 0; i < n; i++) { for (const b of corps.values()) if (pas(b, pt)) bouge = true; for (const b of minis.values()) if (pas(b, pt)) bouge = true; chocs(l); } } else if (tenu) tenu.p.copy(tenu.cible);
    if (!geste?.pivot && Math.abs(tour) > 1e-3) { const cible = Math.round(tour / Math.PI) * Math.PI; tour += (cible - tour) * doux * 0.7; if (Math.abs(cible - tour) > 1e-3) bouge = true; else tour = cible; }
    // l'œuvre regardée de près
    const cle = actifPres(), clic = ouvert === cle && ouvert !== null || (qClic > 0 && cle === dernier && !(e.q1 > 0.02)), q1 = clic ? lisse(qClic) : lisse(e.q1), q2 = clic ? lisse(borne(qClic * 2 - 1, 0, 1)) : lisse(e.q2), q3 = clic ? 0 : lisse(e.q3);
    if (cle) regarder(cle); main.visible = dos.visible = Boolean(cle) && q1 > 0.01;
    for (const b of corps.values()) {
      enrouler(b.p.x, b.p.y, b.p.z + 0.08, b.w); const a = (b.p.x - trajet()) / RAYON; b.g.position.copy(b.w); b.g.scale.setScalar(b.s); b.g.rotation.set(b.r.x, b.r.y - a, b.r.z);
      if (!cle && !tenu && (survol === b.cle || vise === b.cle || invite === b.cle)) { b.g.position.z += 0.9; b.g.scale.setScalar(b.s * 1.14); b.g.rotation.y += vue.x * 0.12; }
      if (b.cle === cle && q1 > 0) {
        const zf = D * 0.4, hv = (D - zf) * TAN, lv = hv * W / H, cote = clic ? -0.36 : e.cote * 0.34, s = portrait ? (lv * 1.62) / L : Math.min((lv * 1.04) / L, (hv * 1.42) / HT);
        tmp.set(portrait ? -0.06 * lv : cote * lv, portrait ? hv * (clic ? 0.36 : 0.32) : hv * 0.02, zf); b.g.position.lerp(tmp, q1); b.g.position.y += Math.sin(q1 * Math.PI) * 0.5; b.g.scale.setScalar(mix(b.s, s, q1));
        rot.copy(b.g.quaternion); rot2.setFromEuler(eul.set(-vue.y * 0.07, vue.x * 0.16 + q3 * Math.PI + tour * q1, 0)); b.g.quaternion.copy(rot.slerp(rot2, q1)); if (q3 > 0.01 && q1 > 0.99) b.g.quaternion.copy(rot2);
        const o = q2 * (1 - q3) * borne(Math.cos(tour) * 2, 0, 1); main.position.set(mix(0.3, portrait ? 0.66 : 0.8, o), mix(0, -0.16, o), o < 0.5 ? -0.12 - Math.sin(o * Math.PI) * 0.35 * 0 : mix(-0.12, 0.3, (o - 0.5) * 2)); if (o < 0.5) main.position.x = mix(0.3, 1.35, o * 2); else main.position.x = mix(1.35, portrait ? 0.62 : 0.8, (o - 0.5) * 2); main.rotation.y = -0.28 * Math.sin(o * Math.PI) - 0.14 * o; main.scale.setScalar(0.76); main.visible = o > 0.01; if (b.tel?.visible) b.pc.visible = true, b.tel.visible = false;
      } else if (dispo?.mode === "telephone" && b.tel && b.pc.visible && (b.app.principal || dispo.relie)) enTelephone(b, true);
      b.g.visible = b.s > 0.01;
    }
    for (const b of minis.values()) { socle.updateMatrixWorld(); b.g.position.copy(b.p); b.g.scale.setScalar(b.s); b.g.rotation.set(b.r.x, b.r.y, b.r.z); }
    for (const l of liens) { const a = corps.get(l.a), b = corps.get(l.b), m = dispo.relie ? 1 : e.mele; l.m.visible = Boolean(a && b && m > 0.6 && !cle && places.mele.places.has(l.a) && places.mele.places.has(l.b)); if (!l.m.visible) continue; const p = a.g.position.clone().add(tmp.set(0, a.s * HT * 0.5, 0.25)), q = b.g.position.clone().add(tmp.set(0, b.s * HT * 0.5, 0.25)); tmp.subVectors(q, p); l.m.position.copy(p).addScaledVector(tmp, 0.5); l.m.scale.set(1, tmp.length() * borne((m - 0.6) * 2.5, 0, 1), 1); l.m.quaternion.setFromUnitVectors(V(0, 1, 0), tmp.normalize()); }
    const baisse = mix(1, 0.62, Math.max(q1 || 0, mi * 0.5)); monde.environmentIntensity = mix(0.92, 0.2, vue.nuit) * baisse; lampe.intensity = mix(1.75, 0.75, vue.nuit) * baisse;
    camera.position.set(vue.x * 0.7, 0.5 - vue.y * 0.4, D); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    ecrire(); rendu.render(monde, camera); hote.dataset.repos = bouge ? "non" : "oui"; if (bouge) demander();
  }
  let dernier = null;
  const actifPres = () => ouvert || (e.q1 > 0.004 ? vedette : qClic > 0 ? dernier : null);
  const demander = () => { if (!img && visible && !document.hidden) { if (hote.dataset.repos === "oui") avant = performance.now() - 16; hote.dataset.repos = "non"; img = requestAnimationFrame(dessiner); } };

  /* ---- Souris et doigt ---- */
  const rayon = new THREE.Raycaster(), pt = new THREE.Vector2(); let geste = null;
  const pointer = (ev) => { const r = hote.getBoundingClientRect(); pt.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2); rayon.setFromCamera(pt, camera); };
  function toucher(ev) {
    pointer(ev); const pres = actifPres(), c = pres ? [corps.get(pres).m, mainM] : [...[...corps.values()].map((b) => (b.tel?.visible ? b.mt : b.m)), ...[...minis.values()].map((b) => b.m), ...portes.map((p) => p.m)];
    const o = rayon.intersectObjects(c, false)[0]?.object; if (!o) return null; return pres ? { pivot: true } : o.userData;
  }
  const surPlan = (z) => { const o = rayon.ray.origin, d = rayon.ray.direction; return o.clone().addScaledVector(d, (z - o.z) / d.z); };
  function surSocle() { const h = V(socle.position.x, socle.position.y + 0.8 * socle.scale.x, socle.position.z).project(camera), c = V(socle.position.x + 2.3 * socle.scale.x, socle.position.y, socle.position.z).project(camera); return Math.abs(pt.x - h.x) < (c.x - h.x) * 1.15 && pt.y < h.y + 0.2; }
  function saisir() { const b = geste?.cle && corps.get(geste.cle); if (!b) return; tenu = b; b.delai = 0; b.cible = derouler(surPlan(3)); hote.classList.add("tient"); demander(); }
  hote.addEventListener("pointerdown", (ev) => {
    if (ev.button || !ev.isPrimary) return; invite = null; const c = toucher(ev); geste = { ...c, x: ev.clientX, y: ev.clientY, dx: ev.clientX, id: ev.pointerId, tactile: ev.pointerType === "touch", t: ev.timeStamp };
    if (geste.tactile && geste.cle) geste.attente = setTimeout(() => { if (geste) saisir(); }, 170);
  });
  // Au doigt : un geste vertical fait défiler la page ; un appui bref puis un glissement décroche l'œuvre.
  hote.addEventListener("touchmove", (ev) => { if (tenu && ev.cancelable) ev.preventDefault(); }, { passive: false });
  addEventListener("pointermove", (ev) => {
    if (!visible) return;
    if (ev.pointerType !== "touch" && !reduit) { vue.px = (ev.clientX / innerWidth) * 2 - 1; vue.py = (ev.clientY / innerHeight) * 2 - 1; demander(); }
    if (!geste || ev.pointerId !== geste.id) {
      if (ev.pointerType === "touch" || ev.target !== toile) { if (survol) { survol = null; demander(); } return; }
      const c = toucher(ev), s = c?.cle || null; toile.style.cursor = c?.porte ? "pointer" : ""; if (s !== survol) { survol = s; if (s) invite = null; demander(); } return;
    }
    const mx = ev.clientX - geste.x, my = ev.clientY - geste.y;
    if (!geste.bouge && Math.hypot(mx, my) > 6) { geste.bouge = true; const plat = Math.abs(mx) > Math.abs(my) || !geste.tactile; if (!tenu && plat) { if (geste.cle && corps.has(geste.cle)) saisir(); else if (!geste.pivot && !geste.cle) geste.mur = true; } try { toile.setPointerCapture(ev.pointerId); } catch { /* geste fini */ } }
    if (!geste.bouge) return; pointer(ev); const dx = ev.clientX - geste.dx; geste.dx = ev.clientX;
    if (tenu) tenu.cible = derouler(surPlan(3)); else if (geste.pivot) tour += (dx / hote.clientWidth) * 6; else if (geste.mur) vue.pas = borne(vue.pas - (dx / ppu) * 1.2, -W * 0.5, S);
    if (reduit && tenu) tenu.p.copy(tenu.cible); demander();
  });
  function finir(ev) {
    if (!geste || ev.pointerId !== geste.id) return; const g = geste; geste = null; clearTimeout(g.attente); hote.classList.remove("tient");
    if (ev.type === "pointerup" && !g.bouge && ev.timeStamp - g.t < 600) { tenu = null; if (g.cle) surChoix(g.cle); else if (g.porte) porteClic = porteClic ? 0 : 1; else if (g.pivot) tour += Math.PI; else if (ouvert) surChoix(null); }
    if (tenu) { const b = tenu; tenu = null; if (ev.type === "pointerup") pointer(ev); if (ev.type === "pointerup" && surSocle()) surDepot(b.cle, b.w.clone()); else { b.v.multiplyScalar(1.4); b.elan = 0.9; } if (reduit) viser(); }
    survol = null; demander();
  }
  addEventListener("pointerup", finir); addEventListener("pointercancel", finir);

  hote.addEventListener("keydown", (ev) => {
    if (ev.target !== hote || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const l = (dispo.relie ? dispo.meles : dispo.seuls).flatMap((g) => g.apps.map((a) => a.cle)), i = l.indexOf(vise), sens = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (sens && l.length) { vise = l[i < 0 ? (sens > 0 ? 0 : l.length - 1) : (i + sens + l.length) % l.length]; if (ouvert) surChoix(vise); else surVise(vise); }
    else if (ev.key === "Enter" && vise) surChoix(ouvert === vise ? null : vise);
    else if (ev.key.toLowerCase() === "a" && vise) surDepot(vise, null);
    else if (ev.key.toLowerCase() === "r" && actifPres()) tour += Math.PI;
    else if (ev.key === "Escape" && ouvert) surChoix(null); else return;
    ev.preventDefault(); demander();
  });
  hote.addEventListener("blur", () => { vise = null; demander(); });
  hote.append(toile, calque);
  new ResizeObserver(cadrer).observe(hote);
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; demander(); }).observe(hote);
  document.addEventListener("visibilitychange", () => { avant = performance.now(); demander(); });

  return {
    /** { mode, seuls, meles, voisins, exclus, relie, voisin, poids(app), ecrire(app), liens } */
    disposer(d, vol) {
      dispo = d; const neufs = [], tous = [...d.seuls.flatMap((g) => g.apps), ...d.voisins, ...d.exclus];
      for (const a of tous) if (!corps.has(a.cle)) { const b = creer(a); corps.set(a.cle, b); neufs.push(b); }
      calculer();
      neufs.forEach((b, i) => { if (reduit) return poser(b); b.p.set(b.T.x * 0.6, b.T.y - 3, 9); b.delai = 0.05 + i * 0.045; b.r.set(-0.7, hasard(i + 1) * 3, hasard(i + 4) * 1.4); });
      for (const l of liens) monde.remove(l.m); liens.length = 0;
      for (const [a, b] of d.liens) { const m = new THREE.Mesh(lienG, lienM); m.visible = false; monde.add(m); liens.push({ a, b, m }); }
      if (!invitee) { invitee = true; invite = d.seuls[0]?.apps[1]?.cle; } else if (vol) invite = null;
      if (vol && !reduit) { let i = 0; for (const b of corps.values()) { b.delai = Math.min(0.45, i++ * 0.02); b.v.z += 9; b.r.y -= Math.PI * 2 * (i % 2 ? 1 : -1); } }
      demander();
    },
    vedette(cle) { vedette = cle; tour = 0; if (e.q1 > 0.004) { const b = corps.get(cle); regarder(cle); if (!reduit && b) b.vs += 2; } demander(); },
    ouvrir(cle) { ouvert = cle; if (cle) { dernier = cle; qClic = 0; } tour = 0; survol = null; demander(); },
    retourner() { tour += Math.PI; demander(); },
    defiler(n) { Object.assign(but, n); if (n.q1 > 0.05 || n.trajet > 0.05) invite = null; if (n.porte > 0.02) porteClic = 0; demander(); },
    panier(cles, depuis) {
      for (const [k, b] of minis) if (!cles.includes(k)) { socle.remove(b.g); minis.delete(k); }
      for (const k of cles) if (!minis.has(k) && corps.has(k)) { const o = corps.get(k), b = creer(o.app, true); socle.add(b.g); socle.updateMatrixWorld(); b.p.copy(socle.worldToLocal((depuis || o.w).clone())); b.s = o.s * 0.8; minis.set(k, b); }
      viser(); demander();
    },
    cadrer,
    theme(s) { nuit = s ? 1 : 0; demander(); },
    ou(cle) { const p = corps.get(cle)?.g.position.clone() || socle.position.clone().add(V(0, 0.7, 0)), r = hote.getBoundingClientRect(); p.project(camera); return [r.left + (p.x * 0.5 + 0.5) * r.width, r.top + (0.5 - p.y * 0.5) * r.height]; }, // pour les essais
  };
}
const lienG = new THREE.CylinderGeometry(0.035, 0.035, 1, 8), lienM = new THREE.MeshBasicMaterial({ color: "#1c6547" });
