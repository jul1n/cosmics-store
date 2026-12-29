// Chef d'orchestre : le défilement donne une abscisse p (étape + avancement), la scène en déduit tout son état.
import { THREE, borne, mel, doux, entre, mat } from "./outils.js";
import { creerBarrage, voute, BELVEDERE, H } from "./barrage.js";
import { creerGalerie, lieu, cap, POSTES, RG, L2 } from "./galerie.js";
import { creerTirage, creerAppareil, creerTrepied, creerTechnicien, ECRAN } from "./objets.js";
const V = THREE.Vector3, Q = THREE.Quaternion, D2R = Math.PI / 180;

const v = (x, y, z) => new V(x, y, z);
/** Vues fixes qui garnissent la galerie : position, cible, focale en mm, heure. */
const VUES = [
  { titre: "Première lumière", note: "Attendre que le soleil passe la crête.", libre: [0, 0], f: 32, h: 9.75 },
  { titre: "Cinq passes ouvertes", note: "Se placer dans l’axe de la rivière.", pos: v(24, 26, 158), cible: v(-6, 66, 10), f: 26, h: 16.8 },
  { titre: "Route de crête", note: "Suivre la courbe jusqu’à la rive.", crete: -0.66, f: 28, h: 7.1 },
  { titre: "Le lac, le soir", note: "Tourner le dos au soleil couchant.", pos: v(-150, 152, -330), cible: v(20, 78, 40), f: 34, h: 18.6 },
  { titre: "Veille de nuit", note: "Pose longue, appareil au sol.", pos: v(48, 46, 205), cible: v(-6, 62, 10), f: 30, h: 21.6 },
  { titre: "Tournée sur la passerelle", note: "", pos: v(6, 71, 92), cible: v(-24, 64.2, 20), f: 70, h: 15.6 },
  { titre: "Déversement", note: "", pos: v(30, 121, 74), cible: v(-6, 58, 34), f: 24, h: 12.4 },
  { titre: "Relevé de mesures", note: "", dedans: true, f: 30, h: 12 },
  { titre: "Au pied, l’usine", note: "", pos: v(14, 34, 168), cible: v(-46, 14, 84), f: 42, h: 17.6 },
  { titre: "Courbes", note: "", pos: v(118, 84, 150), cible: v(-30, 66, 0), f: 45, h: 9.6, nb: 1 },
  { titre: "Brume sur la retenue", note: "", pos: v(150, 185, 260), cible: v(-60, 90, -260), f: 40, h: 6.5 },
  { titre: "Fond de vallée", note: "", pos: v(30, 116, -40), cible: v(60, 118, -900), f: 30, h: 17.2 },
  { titre: "Joints et coulures", note: "", pos: v(66, 74, 92), cible: v(26, 78, 20), f: 60, h: 8.6, nb: 1 },
];
const LIEUX = "Vallée imaginaire";
export const NOTES = [[8.4, 7.8], [7.1, 9.3], [9.1, 8.2], [6.8, 7.4], [8.6, 9.2]];
export const MAX = 5, ETAPES = 9;

export function creerScene(hote, { reduit, surTirages, surOrdre, surCadre, surVoile, surVue }) {
  const leger = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  rendu.debug.checkShaderErrors = false; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true"); hote.append(el);
  let dpr = Math.min(devicePixelRatio || 1, leger ? 1.5 : 1.75), W = 1, Hh = 1;
  const ext = creerBarrage(rendu, { leger });

  /* ---- Laboratoire : rendu d'une vue, développement en sRGB ---- */
  const LP = leger ? 720 : 1080, HP = LP * 2 / 3, hdr = new THREE.WebGLRenderTarget(LP, HP, { type: THREE.HalfFloatType, samples: 4 });
  const papier = () => new THREE.WebGLRenderTarget(LP, HP, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  const bain = new THREE.ShaderMaterial({ toneMapped: false, depthTest: false, depthWrite: false, uniforms: { t: { value: hdr.texture }, expo: { value: 1 }, nb: { value: 0 }, direct: { value: 0 } }, vertexShader: "varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `uniform sampler2D t; uniform float expo,nb,direct; varying vec2 vU; vec3 odt(vec3 v){ vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.4329510)+.238081; return a/b; }
    void main(){ vec3 c=texture2D(t,vU).rgb; if(direct>.5){ gl_FragColor=vec4(c,1.); return; }
      const mat3 A=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777)), B=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
      c=clamp(B*odt(A*(c*expo/.6)),0.,1.); float g=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(smoothstep(.0,.92,pow(g,.92))),nb);
      gl_FragColor=vec4(mix(1.055*pow(c,vec3(.41666))-.055,c*12.92,step(c,vec3(.0031308))),1.); }` });
  const cuve = new THREE.Scene(), oeil = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bain); q.frustumCulled = false; cuve.add(q); }
  const photos = VUES.map((d, i) => ({ ...d, cible3: papier(), rang: i })); photos.forEach((p) => { p.tex = p.cible3.texture; });
  const ecran = papier(), petit = new THREE.WebGLRenderTarget(168, 112, { depthBuffer: false }), pixels = new Uint8Array(168 * 112 * 4);

  /* ---- Belvédère : trépied, appareil ---- */
  const T = v(BELVEDERE.x - 2.72, BELVEDERE.y, BELVEDERE.z - 4.9), O = v(T.x, T.y + 1.555, T.z), visee0 = v(-4, 64, 18).sub(O).normalize();
  const lacet0 = Math.atan2(-visee0.x, -visee0.z), tangage0 = Math.asin(visee0.y);
  const trepied = creerTrepied(); trepied.position.copy(T); trepied.scale.setScalar(1.0); const appareil = creerAppareil(ecran.texture); appareil.position.copy(O); appareil.rotation.order = "YXZ"; ext.monde.add(trepied, appareil);
  const equipe = [[-0.33, 0.6, 0.1], [-0.36, 0.3, 0.05], [-0.24, 0.75, 0.2]].map(([a, bras, penche], i) => { const t = creerTechnicien({ bras, penche, casque: [0xf1efe8, 0xe2b21c, 0xf1efe8][i] }), p = voute(a, 62, 1, 0.75); t.position.copy(p); t.rotation.y = -a + [Math.PI - 0.4, 0.9, Math.PI + 0.3][i]; ext.monde.add(t); return t; });
  const fpv = (mm) => 2 * Math.atan(12 / mm); // champ vertical d'un capteur 36 × 24
  const reglage = { lacet: 0, tangage: 0, f: 32, h: 9.75 };
  const orienter = (l, t, q = new Q()) => q.setFromEuler(new THREE.Euler(tangage0 + t * D2R, lacet0 - l * D2R, 0, "YXZ"));

  const int = creerGalerie(photos, { leger, titres: { fiche: VUES.slice(0, 5).map((p) => [p.titre, LIEUX, p.note]) } });
  const camP = new THREE.PerspectiveCamera(40, 1.5, 0.5, 6500);
  function developper(d, dest) {
    const h0 = ext.heure; let monde = ext.monde; camP.fov = fpv(d.f) / D2R; camP.near = 0.5;
    const vus = [trepied.visible, appareil.visible, tirE.visible]; trepied.visible = appareil.visible = tirE.visible = false;
    if (d.dedans) { monde = int.monde; int.equipe.visible = true; lieu(22.6, -0.75, 1.55, camP.position); camP.up.set(0, 1, 0); camP.lookAt(lieu(28, 0.55, 1.35)); int.eclairer(28.6); int.spot.intensity = 0; camP.near = 0.05; }
    else {
      ext.reglerHeure(d.h);
      if (d.libre) { camP.position.copy(O); orienter(d.libre[0], d.libre[1], camP.quaternion); }
      else if (d.crete) { camP.position.copy(voute(d.crete, 106.9, 0, -0.2 - 4)); camP.position.y = 107.2; const c = voute(d.crete + 0.42, 105.2, 0, -4); camP.up.set(0, 1, 0); camP.lookAt(c); }
      else { camP.position.copy(d.pos); camP.up.set(0, 1, 0); camP.lookAt(d.cible); }
    }
    camP.updateProjectionMatrix(); camP.updateMatrixWorld(); const av = rendu.getRenderTarget(); if (!d.dedans) { ext.suivre(camP); ext.matHalo.uniforms.ech.value = HP; ext.reflechir(camP); }
    rendu.setRenderTarget(hdr); rendu.clear(); rendu.render(monde, camP); bain.uniforms.t.value = hdr.texture; bain.uniforms.expo.value = monde.exposition; bain.uniforms.nb.value = d.nb || 0; bain.uniforms.direct.value = 0; rendu.setRenderTarget(dest); rendu.render(cuve, oeil); rendu.setRenderTarget(av);
    if (d.dedans) int.equipe.visible = false; else if (h0 > 0) ext.reglerHeure(h0); [trepied.visible, appareil.visible, tirE.visible] = vus;
  }
  function miniature(p) {
    bain.uniforms.t.value = p.tex; bain.uniforms.direct.value = 1; rendu.setRenderTarget(petit); rendu.render(cuve, oeil); rendu.readRenderTargetPixels(petit, 0, 0, 168, 112, pixels); rendu.setRenderTarget(null); bain.uniforms.direct.value = 0;
    p.mini ||= Object.assign(document.createElement("canvas"), { width: 168, height: 112 }); const x = p.mini.getContext("2d"), im = x.createImageData(168, 112); for (let y = 0; y < 112; y++) im.data.set(pixels.subarray((111 - y) * 672, (112 - y) * 672), y * 672); x.putImageData(im, 0, 0);
  }

  /* ---- Le tirage suivi, un exemplaire par décor ---- */
  const tirE = creerTirage(photos[0].tex), tirI = creerTirage(photos[0].tex); ext.monde.add(tirE); int.monde.add(tirI); tirE.papier.material.fog = false; tirE.papier.material.emissive.set(0xa4a7a8);
  const casiers = int.depot.casiers.map((c, i) => { if (!i) return null; const t = creerTirage(photos[i].tex); t.scale.setScalar(c.e); t.position.set(c.x, c.y, 0.022); int.depot.g.add(t); return t; });
  let tires = 0, dernier = { ...reglage, l: 0 }, touche = false, ordre = null, ficheSale = true;
  const parNote = () => [0, 1, 2, 3, 4].sort((a, b) => (NOTES[b][0] + NOTES[b][1]) - (NOTES[a][0] + NOTES[a][1])); ordre = parNote();
  function distribuer() {
    const t = photos.map((p) => p.tex); tirE.montrer(t[0]); tirI.montrer(t[0]); int.copies.original.montrer(t[0]); int.copies.vignette.montrer(t[0]); casiers.forEach((c, i) => c && c.montrer(t[i])); int.jury.pendus.forEach((g, i) => g.tirage.montrer(t[i])); int.jury.ecarte.montrer(t[8]); int.jour.material.map = t[11];
    const mur = [0, 5, 1, 7, 2, 9, 3, 6, 4, 8, 10, 12]; int.cadres.forEach((c, k) => { const p = photos[mur[k]]; c.im.montrer(p.tex); c.photo = p; c.titre.peindre(p.titre); }); int.signature.peindreRecu(recuVu, photos.slice(0, 5).map((p) => p.mini)); ficheSale = true;
  }
  let recuVu = 0;
  function declencher() {
    const cible = photos[MAX - 1]; photos.splice(MAX - 1, 1); tires = Math.min(MAX, tires + 1);
    Object.assign(cible, { titre: `Votre tirage ${tires}`, note: `${Math.round(reglage.f)} mm, ${dire(reglage.h)}.`, libre: [reglage.lacet, reglage.tangage], f: reglage.f, h: reglage.h, nb: 0, pos: null, crete: null, dedans: false, vous: true }); photos.unshift(cible);
    photos.slice(0, MAX).filter((p) => p.vous).forEach((p, i, a) => { p.titre = `Votre tirage ${a.length - i}`; });
    developper(cible, cible.cible3); miniature(cible); dernier = { ...reglage }; touche = false; distribuer(); surTirages(photos.slice(0, MAX), tires); surOrdre(ordre); sale = true;
  }
  const dire = (h) => { const m = Math.round(h * 12) * 5; return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };

  /* ---- Cadrage : la zone libre laissée par la plaque de texte ---- */
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 6500), FOV = 42; let zone = { x: 0, y: 0, l: 1, h: 1 }, zonesPar = () => null;
  const zoneDe = (i) => zonesPar(i) || { x: 0, y: 0, l: W, h: Hh };
  const melZone = (a, b, t) => ({ x: mel(a.x, b.x, t), y: mel(a.y, b.y, t), l: mel(a.l, b.l, t), h: mel(a.h, b.h, t) });
  function appliquer(pose, z, near = 0.05) {
    camera.position.copy(pose.p); camera.quaternion.copy(pose.q); camera.fov = pose.fov; camera.aspect = W / Hh; camera.near = near; const dx = z.x + z.l / 2 - W / 2, dy = z.y + z.h / 2 - Hh / 2; camera.setViewOffset(W, Hh, -dx, -dy, W, Hh); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  const regarder = (p, c, up = v(0, 1, 0)) => new Q().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, c, up));
  const melPose = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), fov: mel(a.fov, b.fov, t) });

  // Rectangle 3:2 du viseur dans la zone libre, en points d'écran
  const cadreViseur = (z) => { const l = Math.min(z.l * 0.94, z.h * 0.86 * 1.5); return { l, h: l / 1.5, x: z.x + z.l / 2, y: z.y + z.h / 2 }; };
  const poseViseur = (z) => { const c = cadreViseur(z); return { p: O.clone(), q: orienter(reglage.lacet, reglage.tangage), fov: 2 * Math.atan(Math.tan(fpv(reglage.f) / 2) * Hh / c.h) / D2R }; };
  const poseEcran = (z) => { const a = poseViseur(z), c = cadreViseur(z), d = ECRAN.h / (2 * Math.tan(a.fov * D2R / 2) * c.h / Hh); return { p: O.clone().add(v(-0.014, ECRAN.y, ECRAN.z + d).applyQuaternion(a.q)), q: a.q, fov: a.fov, d }; };
  const etroit = () => W / Hh < 0.9;
  function poseAccueil(f) {
    const e = etroit(), dr = v(1, 0, 0).applyQuaternion(orienter(0, 0)), av = v(0, 0, -1).applyQuaternion(orienter(0, 0)), t = f * 0.25;
    const p = O.clone().addScaledVector(av, -(e ? 1.75 : 1.28) + t).addScaledVector(dr, e ? -0.06 : -0.44 + t * 0.5).add(v(0, e ? 0.34 : 0.2, 0));
    return { p, q: regarder(p, p.clone().addScaledVector(av, 10).add(v(0, e ? 0.3 : 0.1, 0)).addScaledVector(dr, e ? 0.1 : -0.4)), fov: e ? 58 : 44 };
  }
  // Vol jusqu'à la porte de la galerie de visite
  const n = v(0, 0, 1).applyQuaternion(ext.porte.quaternion), seuil = ext.porte.position.clone().add(v(0, 2.2, 0)), vol = new THREE.CatmullRomCurve3([O, v(112, 121, 196), v(78, 84, 150), seuil.clone().addScaledVector(n, 34).add(v(4, 9, 0)), seuil.clone().addScaledVector(n, 12).add(v(0, 1, 0)), seuil.clone().addScaledVector(n, 2.0)], false, "centripetal");

  /* ---- Postes de la galerie : boîte à cadrer en coordonnées du poste ---- */
  const BOITES = { 2: [int.depot.g, 0.09, 1.38, 2.35, 1.34], 3: [int.controle.g, 0.0, 1.70, 2.2, 2.1], 4: [int.copies.g, -0.08, 1.08, 2.5, 2.08], 5: [int.signature.g, 0.02, 1.52, 2.2, 1.62], 6: [int.jury.g, 0, 1.42, 3.2, 1.95] };
  function poseBoite(g, x, y, l, h, z, biais = 0) { const k = 2 * Math.tan(FOV * D2R / 2), d = Math.max(h / (k * z.h / Hh * 0.94), l / (k * z.l / Hh * 0.96)); g.updateMatrixWorld(); const p = g.localToWorld(v(x + biais * d, y + 0.05 * d, d)), c = g.localToWorld(v(x, y, 0.08)); return { p, q: regarder(p, c), fov: FOV }; }
  const enS = (p) => { const x = RG - p.x, z = -p.z, r = Math.hypot(x, z); return { s: Math.atan2(z, x) * RG, u: r - RG, y: p.y }; };
  const poseMarche = (s, u = -0.25, y = 1.66, ds = 6, du = 0.5, dy = 1.6) => { const p = lieu(s, u, y); return { p, q: regarder(p, lieu(s + ds, du, dy)), fov: FOV + 8 }; };
  function trajet(a, b, t) { // marche de a vers b, le regard tourné vers l'avant à mi-chemin
    const A = enS(a.p), B = enS(b.p), s = mel(A.s, B.s, t), b1 = Math.sin(t * Math.PI), u = mel(mel(A.u, B.u, t), -0.35, b1 * 0.9), y = mel(mel(A.y, B.y, t), 1.62, b1), p = lieu(s, u, y), q = a.q.clone().slerp(b.q, t).slerp(regarder(p, lieu(s + 5, 0.9, 1.5)), b1 * 0.8); return { p, q, fov: mel(mel(a.fov, b.fov, t), FOV + 6, b1) };
  }
  let vueCadre = -1, melVue = 0;
  function poseMur(f, z) { const t = entre(f, 0.06, 0.94), e = etroit(), s = mel(POSTES.accrochage - 1.4, POSTES.accrochage + 15.5, t); return poseMarche(s, e ? -0.9 : -0.75, 1.62, e ? 4.4 : 4.2, e ? 1.25 : 1.0, 1.62); }

  /* ---- Position du tirage le long de la galerie : [groupe, x, y, z, échelle, rotation] ---- */
  const px = { but: 6000, vu: 6000 }, tours = { but: 0, vu: 0 };
  const local = (g, x, y, z, e, rz = 0, rx = 0) => { g.updateMatrixWorld(); return { p: g.localToWorld(v(x, y, z)), e, rz, rx, g }; };
  const pxE = () => px.vu * int.controle.M / 1.5;
  const lieuTirage = {
    2: () => { const c = int.depot.casiers[0]; return local(int.depot.g, c.x, c.y, 0.022, c.e); },
    3: () => { const e = pxE(); return local(int.controle.g, int.controle.X0 + e * 0.75, 1.0 + e * 0.56, 0.045, e); },
    4: () => local(int.copies.g, int.copies.xo, 1.6, 0.05, 0.68), 5: () => local(int.signature.g, -0.52, 2.06, 0.03, 0.42), 6: () => local(int.jury.g, -2 * int.jury.ECART, 1.96, 0.3, 0.31), 7: () => local(int.cadres[0], 0, 0, 0.03, 0.98),
  };
  function poserTirage(a, b, t, saut = 0.7) { // de a vers b en passant au milieu de la galerie
    const A = enS(a.p), B = enS(b.p), h = Math.sin(t * Math.PI), s = mel(A.s, B.s, t), u = mel(A.u, B.u, t) - h * saut; lieu(s, u, mel(A.y, B.y, t) + h * 0.12, tirI.position); tirI.rotation.set(0, cap(s) - h * 0.75, 0, "YXZ"); tirI.rotateZ(mel(a.rz, b.rz, t) + h * 0.12); tirI.scale.setScalar(mel(a.e, b.e, t));
  }

  /* ---- États des postes ---- */
  const cache = {}; const change = (k, val) => { if (cache[k] === val) return false; cache[k] = val; return true; };
  const milliers = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, " ");
  const xJ = [-2, -1, 0, 1, 2].map((i) => i * int.jury.ECART); let prise = null;
  function postes(p, dt) {
    const a = (i, x, y) => entre(p - i, x, y);
    // dépôt
    const te = a(2, 0.42, 0.72), k = Math.round(te * 60) / 60; if (change("fiche", k + photos[0].titre) || ficheSale) { ficheSale = false; int.depot.fiche.peindre(k, [photos[0].titre, LIEUX, photos[0].note || "Cadré depuis le belvédère."]); }
    casiers.forEach((c, i) => { if (!c) return; const t = a(2, 0.42 + i * 0.05, 0.54 + i * 0.05); c.visible = t > 0.001; const q = int.depot.casiers[i]; c.position.set(q.x + (1 - t) * 0.25, q.y, 0.022 + (1 - t) * 0.9); c.rotation.y = (1 - t) * -0.5; c.eclat(0.9 * t); });
    // contrôle
    const C = int.controle, pied = a(3, 0.32, 0.55), X = C.X0 + px.vu * C.M * pied; C.pied.position.x = X; const n = Math.round(px.vu * pied / 10) * 10, bas = px.vu < 3000 && pied > 0.98; if (change("mes", `${n}${bas}`)) C.mesure.peindre(`${milliers(n)} × ${milliers(Math.round(n / 1.5 / 10) * 10)} px`, bas ? "#b34700" : "#14283a"); C.mesure.position.set(borne(X - 0.2, -0.66, 0.72), 2.36, 0.06);
    C.voyants[0](a(3, 0.3, 0.36)); C.voyants[1](a(3, 0.38, 0.44)); C.voyants[2](a(3, 0.54, 0.6), px.vu < 3000 ? 0xff7a1a : 0x2fd38a);
    // copies
    const K = int.copies, sort = a(4, 0.26, 0.42), so2 = a(4, 0.38, 0.52), ouvre = a(4, 0.48, 0.58) * (1 - a(4, 0.74, 0.84)), vole = a(4, 0.54, 0.7), rentre = a(4, 0.74, 0.84);
    K.tiroir.position.z = 0.43 + ouvre * 0.86; const o = K.original; o.visible = p > 4.24 && p < 4.86; const m = Math.min(1, vole * 2), d = Math.max(0, vole * 2 - 1); o.position.set(K.xo, mel(mel(1.6, 1.36, m), 0.755, d), mel(0.045, 1.29, doux(m)) - rentre * 0.86); o.rotation.x = -Math.PI / 2 * (doux(m) * 0.3 + doux(d) * 0.7); o.scale.setScalar(0.68); o.eclat(0.9 * (1 - rentre * 0.8));
    K.vignette.visible = so2 > 0.01; K.vignette.scale.setScalar(400 * K.E / 1.5); K.vignette.position.set(mel(K.xg, K.xv, so2), 1.245, 0.045 + Math.sin(so2 * Math.PI) * 0.1); K.cartels[1].visible = sort > 0.6; K.cartels[2].visible = so2 > 0.8;
    // signature
    const S = int.signature, arr = a(5, 0.12, 0.3), ouv = a(5, 0.3, 0.38), leve = a(5, 0.37, 0.52); S.enveloppe.position.set(-0.52 - (1 - arr) * 0.5, mel(mel(1.5, 1.2, arr), 0.9, leve), mel(mel(1.1, 0.42, arr), 0.34, leve)); S.enveloppe.rotation.set(-doux(leve * 1.3) * 1.5, (1 - arr) * -0.9, (1 - arr) * 0.5); S.enveloppe.visible = p > 5.02 && p < 6.3; S.enveloppe.scale.setScalar(mel(1, 0.62, leve)); S.rabat.rotation.x = -ouv * 2.7 * (1 - leve);
    S.recu.visible = leve > 0.01 && p < 6.5; S.recu.position.set(-0.52, mel(1.15, 1.305, leve), mel(0.41, 0.1, leve)); S.recu.scale.setScalar(mel(0.42, 1, leve)); S.recu.rotation.x = -0.1 * leve; const sg = Math.round(a(5, 0.56, 0.63) * 12) / 12; if (change("sg", sg)) { recuVu = sg; S.peindreRecu(sg, photos.slice(0, 5).map((q) => q.mini)); }
    [0.2, 0.62, 0.72, 0.82].forEach((s, i) => S.suivi[i](a(5, s, s + 0.03)));
    // jury
    const J = int.jury, note = a(6, 0.32, 0.46), range = p - 6 > 0.52, aff = a(6, 0.52, 0.56) > 0.5;
    J.pendus.forEach((g, i) => { const rang = range ? ordre.indexOf(i) : i, but = xJ[rang], tenu = prise && prise.i === i; g.vx ??= but; const av = g.vx; if (tenu) g.vx = prise.x; else g.vx = reduit ? but : mel(g.vx, but, 1 - Math.exp(-dt * 7)); g.position.x = g.vx; g.position.z = 0.3 + (tenu ? 0.16 : Math.min(0.2, Math.abs(but - g.vx) * 0.5) * (rang < i ? 1 : 0.2)); g.rotation.z = reduit ? 0 : borne((g.vx - av) * -2.5, -0.16, 0.16); if (Math.abs(but - g.vx) > 1e-3 || tenu) bouge = true;
      g.tirage.visible = i > 0 || p > 6.16; const q = [Math.round(NOTES[i][0] * note * 10) / 10, Math.round(NOTES[i][1] * note * 10) / 10]; if (change("n" + i, q.join())) g.jauge.peindre(...q); if (change("p" + i, aff)) J.points[i].peindre(aff ? 1 : 0); });
    const tombe = a(6, 0.18, 0.3); J.ecarte.position.set(0.9, mel(1.62, 0.72, tombe), mel(0.95, 0.40, tombe)); J.ecarte.rotation.set(-0.22 * tombe, 0, 0.05 * tombe); J.ecarte.visible = p > 5.6;
    int.cadres[0].im.visible = p > 7.1;
  }

  /* ---- Une image ---- */
  let pVu = null, pBut = 0, sale = true, bouge = false, dedansAvant = null;
  function image(p, dt) {
    bouge = false; const i = Math.min(ETAPES - 1, Math.floor(p)), f = p - i; let monde = ext.monde, voile = 0, teinte = "#0b0d0e", viseur = 0, eclair = 0;
    px.vu = reduit ? px.but : mel(px.vu, px.but, 1 - Math.exp(-dt * 9)); if (Math.abs(px.vu - px.but) > 1) bouge = true; else px.vu = px.but;
    tours.vu = reduit ? tours.but : mel(tours.vu, tours.but, 1 - Math.exp(-dt * 9)); if (Math.abs(tours.vu - tours.but) > 1e-3) bouge = true;
    const finVol = 0.27, dedans = p >= 2 + finVol && p < 7.985;
    if (!dedans) {
      const fin = p >= 7.985; ext.reglerHeure(fin ? 20.35 : reglage.h); tirE.visible = false; trepied.visible = appareil.visible = !fin; orienter(reglage.lacet, reglage.tangage, appareil.quaternion);
      if (fin) { const t = borne((p - 7.985) / 0.8), z = zoneDe(8), e = etroit(), q = v(mel(16, -14, t), mel(30, 78, doux(t)), mel(205, e ? 330 : 285, t)), po = { p: q, q: regarder(q, v(-4, mel(62, 58, t), 0)), fov: e ? 62 : 46 }; appliquer(po, z, 0.5); voile = 1 - entre(p, 7.985, 8.08); teinte = "#dfe8ec"; }
      else if (i === 0) { const z = zoneDe(0); appliquer(poseAccueil(reduit ? 0 : f), z, 0.05); }
      else {
        const z0 = zoneDe(0), z1 = zoneDe(1), app = entre(p - 1, 0.0, 0.24), tir = 0.76, u = p < 2 ? entre(p - 1, 0.86, 1.3) * 1 : 1, vl = p - 1 < 0.84 ? 0 : borne((p - 1.84) / (0.16 + finVol));
        if (app < 1) { const e = poseEcran(z1), A = poseAccueil(1), t = app, q = melPose(A, e, t); // approche exponentielle de l'écran
          const da = A.p.distanceTo(e.p), k = Math.pow(0.02, t), r = (k - 0.02) / 0.98; q.p.copy(e.p).lerp(A.p, r); appliquer(q, melZone(z0, z1, t), Math.max(0.004, e.d * 0.25)); viseur = entre(t, 0.93, 1); }
        else if (vl <= 0) { appliquer(poseViseur(z1), z1, 0.3); viseur = 1; appareil.visible = trepied.visible = false; eclair = reduit ? 0 : Math.max(0, 1 - Math.abs(f - tir) / 0.022); if (f > tir) { if (touche) declencher(); viseur = 1 - entre(f, tir, 0.8); const c = cadreViseur(z1), d0 = 1.2, t = entre(f, tir, 0.84), e = 2 * d0 * Math.tan(fpv(reglage.f) / 2); suspendre(d0, e, t * 0.02, 0); } }
        else { appareil.visible = trepied.visible = vl < 0.12; const A = poseViseur(z1), t = doux(vl) * 0.35 + vl * 0.65, q = vol.getPointAt(borne(t)), but = seuil.clone().addScaledVector(n, -1), rq = regarder(q, vl < 0.02 ? but : but), po = { p: q, q: A.q.clone().slerp(rq, entre(vl, 0, 0.42)), fov: mel(A.fov, 50, entre(vl, 0, 0.3)) }; appareil.visible = trepied.visible = false; appliquer(po, melZone(z1, melZone(z1, { x: 0, y: 0, l: W, h: Hh }, 1), entre(vl, 0, 0.5) * (1 - entre(vl, 0.7, 1))), 0.2);
          const d0 = 1.2, e0 = 2 * d0 * Math.tan(fpv(reglage.f) / 2), g = entre(vl, 0, 0.4); suspendre(mel(d0, 2.4, g), mel(e0, etroit() ? 0.5 : 0.72, g), 0.02 + Math.sin(vl * 9) * 0.10 * g, g); voile = entre(vl, 0.9, 1); }
      }
      ext.suivre(camera); ext.matHalo.uniforms.ech.value = Hh * dpr; rendu.toneMappingExposure = ext.monde.exposition;
      if (monde.sale || sale || !reduit) { rendu.setRenderTarget(null); if (!rapide || tic % 2 === 0) ext.reflechir(camera); }
    } else {
      monde = int.monde; rendu.toneMappingExposure = int.monde.exposition; let po, z = zoneDe(i); const B = (j) => { const b = BOITES[j]; return poseBoite(b[0], b[1], b[2], b[3], b[4], zoneDe(j), etroit() ? 0 : -0.10); };
      const A0 = 0.80, plein = { x: 0, y: 0, l: W, h: Hh };
      if (i === 2 && f < 0.42) { const t = doux((f - finVol) / (0.42 - finVol)); po = trajet(poseMarche(0.4), B(2), t); z = melZone(plein, z, t); voile = 1 - entre(f, finVol, finVol + 0.05); }
      else if (i < 7) { const t = entre(f, A0, 1.2), avant = entre(f, A0 - 1, 0.2); if (f > A0) { const suivante = i + 1 < 7 ? B(i + 1) : poseMur(0.0, zoneDe(7)); po = trajet(B(i), suivante, t); z = melZone(z, zoneDe(i + 1), t); } else if (f < 0.2 && i > 2) { po = trajet(B(i - 1), B(i), avant); z = melZone(zoneDe(i - 1), z, avant); } else po = B(i); }
      else { const M0 = poseMur(f, z), t = f < 0.2 ? entre(f, A0 - 1, 0.2) : 1; po = t < 1 ? trajet(B(6), poseMur(0, z), t) : M0; if (f < 0.2) { if (t < 1) z = melZone(zoneDe(6), z, t); } const so = entre(f, 0.9, 0.985); if (so > 0) { const q = poseMarche(mel(POSTES.accrochage + 15.5, POSTES.fin - 1, so), -0.2, 1.7, 5, 0, 1.9); po = melPose(po, q, entre(f, 0.9, 0.94)); z = melZone(z, plein, so); voile = entre(f, 0.95, 0.985); teinte = "#dfe8ec"; }
        const vb = vueCadre >= 0 ? 1 : 0; melVue = reduit ? vb : mel(melVue, vb, 1 - Math.exp(-dt * 4)); if (Math.abs(melVue - vb) > 0.002) bouge = true; if (vueCadre >= 0) cadreVu = vueCadre; if (melVue > 0.003) { const g = int.cadres[cadreVu], b = poseBoite(g, 0, -0.1, 2.15, 1.95, z); vueLisse = vueLisse && !reduit ? melPose(vueLisse, b, 1 - Math.exp(-dt * 5)) : b; if (vueLisse.p.distanceTo(b.p) > 0.004) bouge = true; po = melPose(po, vueLisse, doux(melVue)); } else vueLisse = null; }
      appliquer(po, z, 0.05); const s = enS(po.p).s; int.eclairer(s); int.main.visible = enS(po.p).u > -1.7; int.monde.fog.near = 14; int.monde.fog.far = 50;
      // Les cadres du mur de droite masqueraient la vue quand la caméra recule derrière ce mur
      int.cadres.forEach((c) => { c.visible = p > 6.2 && (c.gauche || vueCadre < 0 || !int.cadres[vueCadre].gauche) && (vueCadre < 0 || c.gauche === int.cadres[vueCadre].gauche || melVue < 0.5); });
      postes(p, dt);
      // Tirage suivi
      const L = lieuTirage; tirI.visible = p < 6.17 || (i === 7 && f < 0.11) || (i === 6 && f > A0); tirI.eclat(0.94);
      if (i === 2 && f < 0.5) { const t = entre(f, finVol, 0.46), a = { ...L[2](), rz: -Math.PI / 2 }; a.p = lieu(2.2, 0.35, 1.62); a.e = 0.5; const b = { ...L[2](), rz: -Math.PI / 2 }; b.p = int.depot.g.localToWorld(v(int.depot.casiers[0].x, 1.62, 0.3)); poserTirage(a, b, t, 0.1); }
      else if (i === 2 && f < A0 + 0.02) { const r = entre(f, 0.5, 0.62), c = L[2](); tirI.position.copy(int.depot.g.localToWorld(v(int.depot.casiers[0].x, 1.62, mel(0.3, 0.022, entre(f, 0.6, 0.68)) + Math.min(0.28, Math.abs(tours.vu - tours.but) * 0.5)))); tirI.rotation.set(0, cap(POSTES.depot), 0); tirI.rotateZ(-Math.PI / 2 * (1 - r) - tours.vu * Math.PI / 2); tirI.scale.setScalar(c.e); }
      else if (f > A0 || f < 0.22) { const j = f > A0 ? i : i - 1, t = f > A0 ? entre(f, A0, 1.08) : entre(f, A0 - 1, 0.08), a = j === 4 ? { ...local(int.copies.g, int.copies.xg, 1.455, 0.045, 3840 * int.copies.E / 1.5) } : j === 6 ? { ...local(int.jury.g, xJ[ordre.indexOf(0)], 1.96, 0.3, 0.31) } : L[j](), b = L[Math.min(7, j + 1)](); if (j === 2) a.rz = -tours.vu * Math.PI / 2; poserTirage(a, b, t); }
      else { const c = L[i](); let sx = 0; if (i === 4) { const t = entre(f, 0.26, 0.42); const q = local(int.copies.g, mel(int.copies.xo, int.copies.xg, t), mel(1.6, 1.455, t), 0.05 + Math.sin(t * Math.PI) * 0.16, mel(0.68, 3840 * int.copies.E / 1.5, t)); c.p = q.p; c.e = q.e; } tirI.position.copy(c.p); tirI.rotation.set(0, cap(enS(c.p).s), 0); if (c.g) tirI.rotation.y = c.g.rotation.y; tirI.scale.setScalar(c.e); }
      if (i === 6 && f > A0) int.jury.pendus[0].tirage.visible = false; if (i === 7) int.jury.pendus[0].tirage.visible = false;
    }
    surVoile(voile, teinte, eclair); const c = cadreViseur(zoneDe(1)); surCadre(viseur, c, reglage, dire(reglage.h));
    rendu.setRenderTarget(null); rendu.render(monde, camera); monde.sale = false; sale = false; if (!hote.dataset.vue) hote.dataset.vue = "1";
  }
  let vueLisse = null, cadreVu = 0;
  /** Accroche le tirage devant la caméra, à la distance d, au centre de la zone libre. */
  function suspendre(d, e, roulis, g) { camera.updateMatrixWorld(); tirE.visible = true; tirE.position.set(0, -0.1 * g, -d).applyMatrix4(camera.matrixWorld); tirE.quaternion.copy(camera.quaternion); tirE.rotateY(-0.28 * g); tirE.rotateZ(roulis); tirE.scale.setScalar(e); tirE.eclat(1); }

  /* ---- Boucle ---- */
  let actif = true, visible = true, debute = false, enCours = false, t0 = 0, moyenne = 16, tic = 0, rapide = false, prets = 0; const attente = [];
  function tour(t) {
    requestAnimationFrame(tour); if (!actif || document.hidden || perdu) { t0 = t; return; }
    const brut = t - t0; t0 = t; const dt = Math.min(0.05, brut / 1000); tic++;
    if (attente.length && !enCours) { const r = attente.shift()(); sale = true; tic = 0; if (r?.then) { enCours = true; r.then(() => { enCours = false; }); } }
    if (pVu === null) pVu = pBut; const e = pBut - pVu; if (reduit) { if (pVu !== pBut) { pVu = pBut; sale = true; } } else if (Math.abs(e) > 2.2) { pVu = pBut - Math.sign(e) * 0.35; sale = true; } else if (Math.abs(e) > 2e-4) { pVu += e * (1 - Math.exp(-dt * 7.5)); sale = true; }
    const dehors = pVu < 2.27 || pVu > 7.98; if (reduit && !sale && !bouge) return; if (!dehors && !sale && !bouge && tic % 3) return;
    if (!reduit) { ext.u.temps.value += dt; int.u.temps.value += dt; }
    image(pVu, dt);
    if (brut < 200 && !attente.length) { moyenne = mel(moyenne, brut, 0.05); if (tic > 90 && moyenne > 31 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.87); rapide = true; moyenne = 18; tic = 0; rendu.setPixelRatio(dpr); rendu.setSize(W, Hh, false); sale = true; } }
  }
  function taille() { const r = hote.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height)); rendu.setPixelRatio(dpr); rendu.setSize(W, Hh, false); sale = true; }
  new ResizeObserver(taille).observe(hote); taille(); let perdu = false;
  const preparer = () => { attente.length = 0; ext.reglerHeure(reglage.h); distribuer(); surTirages(photos.slice(0, MAX), tires); surOrdre(ordre); attente.push(viser, () => { developper(photos[0], photos[0].cible3); miniature(photos[0]); }); photos.slice(1).forEach((p, i, a) => attente.push(() => { developper(p, p.cible3); if (photos.indexOf(p) < MAX) miniature(p); if (i === a.length - 1) { distribuer(); surTirages(photos.slice(0, MAX), tires); hote.dataset.pret = "1"; } })); };
  function viser() { developper({ libre: [reglage.lacet, reglage.tangage], f: reglage.f, h: reglage.h }, ecran); sale = true; }
  el.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; }); el.addEventListener("webglcontextrestored", () => { perdu = false; ext.monde.sale = true; const h = reglage.h; reglage.h = h + 0.01; ext.reglerHeure(reglage.h); reglage.h = h; preparer(); });
  // Les programmes se compilent sans bloquer la page : l'écran d'abord, les photos ensuite, la galerie pour finir.
  const compiler = (monde, cible) => { rendu.setRenderTarget(cible); const p = rendu.compileAsync(monde, camera); rendu.setRenderTarget(null); return p.catch(() => {}); };
  ext.reglerHeure(reglage.h); preparer(); attente.splice(2, 0, () => { int.equipe.visible = true; const p = Promise.all([compiler(int.monde, null), compiler(int.monde, hdr)]); int.equipe.visible = false; return p; });
  actif = false; const debut = Promise.race([Promise.all([compiler(ext.monde, null), compiler(ext.monde, hdr)]), new Promise((ok) => setTimeout(ok, 25000))]);
  debut.then(() => { actif = visible; debute = true; sale = true; requestAnimationFrame(tour); });

  /* ---- Gestes ---- */
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2(); let glisse = null;
  const viser2 = (e) => { const r = el.getBoundingClientRect(); souris.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rayon.setFromCamera(souris, camera); };
  const auViseur = () => pVu > 1.2 && pVu < 1.76, auJury = () => pVu > 6.53 && pVu < 6.84, auMur = () => pVu > 7.1 && pVu < 7.9;
  const surCable = () => { const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(v(0, 0, 1).transformDirection(int.jury.g.matrixWorld), int.jury.g.localToWorld(v(0, 0, 0.4))), q = rayon.ray.intersectPlane(pl, v(0, 0, 0)); return q && int.jury.g.worldToLocal(q).x; };
  const touchePendu = () => int.jury.pendus.findIndex((g) => rayon.intersectObject(g, true).length);
  el.addEventListener("pointerdown", (e) => { if (e.button) return; viser2(e); if (auViseur()) { glisse = { x: e.clientX, y: e.clientY, l: reglage.lacet, t: reglage.tangage }; el.setPointerCapture(e.pointerId); } else if (auJury()) { const i = touchePendu(); if (i >= 0) { prise = { i, x: int.jury.pendus[i].vx, d: int.jury.pendus[i].vx - surCable() }; el.setPointerCapture(e.pointerId); sale = true; } } else if (auMur()) { const k = int.cadres.findIndex((c) => c.visible && rayon.intersectObject(c, true).length); if (k >= 0) voirCadre(k === vueCadre ? -1 : k); } });
  el.addEventListener("pointermove", (e) => {
    if (glisse) { const k = fpv(reglage.f) / D2R / cadreViseur(zoneDe(1)).h; regler({ lacet: glisse.l - (e.clientX - glisse.x) * k, tangage: glisse.t + (e.clientY - glisse.y) * k }); surVue(reglage); return; }
    viser2(e); if (prise) { const x = surCable(); if (x == null) return; prise.x = borne(x + prise.d, xJ[0] - 0.1, xJ[4] + 0.1); const r = borne(Math.round(prise.x / int.jury.ECART) + 2, 0, 4), av = ordre.indexOf(prise.i); if (r !== av) { ordre.splice(av, 1); ordre.splice(r, 0, prise.i); surOrdre(ordre); } sale = true; return; }
    if (e.pointerType === "mouse") el.style.cursor = auViseur() ? "move" : auJury() && touchePendu() >= 0 ? "grab" : auMur() && int.cadres.some((c) => c.visible && rayon.intersectObject(c, true).length) ? "pointer" : "";
  });
  const lacher = () => { glisse = null; if (prise) { prise = null; sale = true; } }; el.addEventListener("pointerup", lacher); el.addEventListener("pointercancel", lacher);
  let attenteVue = 0;
  function regler(o) { Object.assign(reglage, o); reglage.lacet = borne(reglage.lacet, -34, 34); reglage.tangage = borne(reglage.tangage, -16, 16); touche = ["lacet", "tangage", "f", "h"].some((k) => Math.abs(reglage[k] - dernier[k]) > 1e-3); sale = true; clearTimeout(attenteVue); attenteVue = setTimeout(viser, 140); }
  function voirCadre(k) { vueCadre = k; sale = true; surVue({ cadre: k, titre: k >= 0 ? int.cadres[k].photo.titre : "" }); }
  return {
    aller(p) { p = borne(p, 0, ETAPES - 0.001); if (reduit) { const i = Math.floor(p + 0.12); p = [0, 1.5, 2.78, 3.72, 4.78, 5.86 - 0.08, 6.72, 7.3, 8.7][Math.min(8, i)]; } if (vueCadre >= 0 && Math.abs(p - pBut) > 0.004) voirCadre(-1); if (p !== pBut) { pBut = p; } },
    zones(f) { zonesPar = f; sale = true; }, regler, declencher, definition(x) { px.but = x; sale = true; }, pivoter(d) { tours.but += d; sale = true; }, monter(i, d) { const a = ordre.indexOf(i), b = borne(a + d, 0, 4); ordre.splice(a, 1); ordre.splice(b, 0, i); surOrdre(ordre); sale = true; }, noter() { ordre = parNote(); surOrdre(ordre); sale = true; },
    feuilleter(d) { const k = vueCadre < 0 ? (d > 0 ? 0 : int.cadres.length - 1) : (vueCadre + d + int.cadres.length) % int.cadres.length; voirCadre(k); }, activer(x) { visible = x; actif = x && debute; if (x) sale = true; }, get p() { return pVu; }, reglage,
  };
}
