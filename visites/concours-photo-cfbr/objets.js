// Les objets tenus en main : le tirage, l'appareil sur son trépied, une silhouette de technicien.
import { THREE, mat, fondre, boite, boiteDouce, cylindre, barre, enrichir } from "./outils.js";

/* ---- Tirage : papier à marge blanche, image 3:2 de hauteur 1 ---- */
const gPapier = boite(1.62, 1.12, 0.006), gImage = new THREE.PlaneGeometry(1.5, 1);
/** Les photos sont stockées déjà développées (sRGB) : le matériau les relit telles quelles. */
export function matImage(tex) {
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }); m.userData.eclat = { value: 1 };
  m.onBeforeCompile = (s) => { s.uniforms.eclat = m.userData.eclat; s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float eclat;").replace("#include <map_fragment>", "vec3 dv=texture2D(map,vMapUv).rgb; diffuseColor.rgb=mix(pow((dv+.055)/1.055,vec3(2.4)),dv/12.92,step(dv,vec3(.04045)))*eclat;"); };
  m.customProgramCacheKey = () => "tirage"; return m;
}
export function creerTirage(tex, ombre = true) {
  const g = new THREE.Group(), papier = new THREE.Mesh(gPapier, new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.75 })), image = new THREE.Mesh(gImage, matImage(tex));
  papier.position.z = -0.0035; papier.castShadow = ombre; papier.receiveShadow = true; g.add(papier, image);
  g.papier = papier; g.image = image; g.montrer = (t) => { image.material.map = t; }; g.eclat = (e) => { image.material.userData.eclat.value = e; }; return g;
}

/* ---- Appareil photo ---- L'écran arrière regarde vers +z, l'objectif vise -z ---- */
export const ECRAN = { h: 0.052, y: -0.006, z: 0.0405 };
export function creerAppareil(texEcran) {
  const N = 0x17181a, G = 0x26282b, M = 0x8d9296, p = [], q = (g, m, c) => p.push([g, m, c]);
  q(boiteDouce(0.142, 0.092, 0.058, 0.014, 0.007), mat(0, 0, 0), N); q(boiteDouce(0.036, 0.09, 0.05, 0.014, 0.01), mat(0.066, -0.002, -0.03), G);
  q(boiteDouce(0.056, 0.034, 0.066, 0.012, 0.007), mat(-0.004, 0.056, -0.004), N); q(boiteDouce(0.034, 0.02, 0.012, 0.005), mat(-0.004, 0.056, 0.034), 0x0a0a0b); q(boite(0.022, 0.004, 0.022), mat(-0.004, 0.0745, -0.002), M);
  q(cylindre(0.0125, 0.0135, 0.011, 28), mat(0.05, 0.051, 0.004), G); q(cylindre(0.0085, 0.0085, 0.009, 24), mat(0.062, 0.05, -0.03, -0.25), M); q(cylindre(0.012, 0.012, 0.009, 28), mat(-0.05, 0.05, 0.002), G);
  for (let i = 0; i < 4; i++) q(boiteDouce(0.0075, 0.0055, 0.004, 0.002, 0.001), mat(0.0545, 0.022 - i * 0.0135, 0.0305), 0x3a3d40);
  q(new THREE.TorusGeometry(0.0095, 0.0025, 8, 28), mat(0.0545, -0.03, 0.0305), 0x3a3d40);
  // écran arrière articulé
  q(boiteDouce(0.0895, 0.0625, 0.009, 0.004, 0.002), mat(-0.014, ECRAN.y, 0.0345), 0x0c0d0e);
  // objectif
  const tour = (pts) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48), av = (z) => mat(0, -0.002, z, -Math.PI / 2);
  q(tour([[0, 0], [0.033, 0], [0.033, 0.012], [0.0375, 0.014], [0.0375, 0.05], [0.0355, 0.052], [0.0355, 0.058], [0.0395, 0.06], [0.0395, 0.092], [0.037, 0.094], [0.037, 0.102], [0.033, 0.104], [0.032, 0.09], [0, 0.088]]), av(-0.028), N);
  q(tour([[0.0382, 0.018], [0.0386, 0.019], [0.0386, 0.045], [0.0382, 0.046]]), av(-0.028), 0x2f3235); q(tour([[0.0398, 0.064], [0.0403, 0.065], [0.0403, 0.086], [0.0398, 0.087]]), av(-0.028), 0x2f3235); q(tour([[0.0362, 0.053], [0.0364, 0.0535], [0.0364, 0.0565], [0.0362, 0.057]]), av(-0.028), 0xe07b12);
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; q(boite(0.0022, 0.0012, 0.02), mat(Math.cos(a) * 0.0405, -0.002 + Math.sin(a) * 0.0405, -0.1035, 0, 0, a + Math.PI / 2), 0x202225); }
  // courroie
  const ruban = new THREE.CatmullRomCurve3([[-0.071, 0.034, 0], [-0.088, 0.0, 0.012], [-0.085, -0.09, 0.02], [-0.05, -0.15, 0.025], [0, -0.165, 0.028], [0.055, -0.145, 0.024], [0.09, -0.08, 0.018], [0.09, 0.005, 0.01], [0.071, 0.034, 0]].map((v) => new THREE.Vector3(...v)));
  const g = new THREE.Group(), corps = new THREE.Mesh(fondre(p), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 })); corps.castShadow = true;
  const lan = new THREE.Mesh(new THREE.TubeGeometry(ruban, 70, 0.006, 6), new THREE.MeshStandardMaterial({ color: 0x1b2b3b, roughness: 0.9 })); lan.scale.z = 1; g.add(corps, lan);
  const verre = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 12, 0, 7, 0, 0.66), new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: 0.05, metalness: 0.9 })); verre.rotation.x = -Math.PI / 2; verre.position.set(0, -0.002, -0.079); g.add(verre);
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(ECRAN.h * 1.5, ECRAN.h), matImage(texEcran)); ecran.position.set(-0.014, ECRAN.y, ECRAN.z); g.add(ecran); g.ecran = ecran; return g;
}
export function creerTrepied() {
  // tête à rotule, colonne, trois jambes à deux verrous ; le sol est à y = 0, l'appareil à y = 1.55
  const p = [], N = 0x1c1e20, C = 0x34383b, R = 0xc8641a, q = (g, m, c) => p.push([g, m, c]);
  q(cylindre(0.024, 0.027, 0.012, 24), mat(0, 1.492, 0), C); q(boite(0.05, 0.01, 0.05), mat(0, 1.5, 0), 0x50565a); q(new THREE.SphereGeometry(0.019, 24, 16), mat(0, 1.478, 0), 0x9aa0a4); q(cylindre(0.026, 0.029, 0.05, 28), mat(0, 1.445, 0), N); q(cylindre(0.008, 0.008, 0.03, 12), mat(0.036, 1.448, 0, 0, 0, Math.PI / 2), C); q(cylindre(0.013, 0.013, 0.018, 16), mat(0.056, 1.448, 0, 0, 0, Math.PI / 2), R);
  q(cylindre(0.03, 0.03, 0.012, 28), mat(0, 1.414, 0), C); q(cylindre(0.014, 0.014, 0.42, 20), mat(0, 1.2, 0), C); q(cylindre(0.034, 0.03, 0.05, 6), mat(0, 1.34, 0), N); q(cylindre(0.004, 0.004, 0.05, 8), mat(0, 0.97, 0), 0x9aa0a4);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5, P = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], L = (t) => P(0.04 + t * 0.5, 1.335 - t * 1.325);
    q(...barre(L(0), L(0.4), 0.0155, 14), C); q(...barre(L(0.38), L(0.72), 0.0125, 14), 0x43484b); q(...barre(L(0.7), L(0.985), 0.0095, 14), 0x565c60); q(...barre(L(0.375), L(0.415), 0.0205, 14), N); q(...barre(L(0.7), L(0.735), 0.0175, 14), N); q(...barre(L(0.975), L(1), 0.0135, 12), N); q(...barre(L(0.04), L(0.2), 0.019, 14), 0x232527);
    q(boite(0.03, 0.04, 0.03), mat(...P(0.036, 1.342), 0, a), N); }
  const m = new THREE.Mesh(fondre(p), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 })); m.castShadow = true; m.receiveShadow = true; return m;
}

/** Technicien vu de loin : casque, gilet à bandes, posture debout ou penchée. */
export function creerTechnicien({ casque = 0xf1efe8, bras = 0.5, penche = 0.1 } = {}) {
  const p = [], q = (g, m, c) => p.push([g, m, c]), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14), J = 0x22303f, O = 0xe8650f, S = 0xe9e6da;
  for (const s of [-1, 1]) { q(cap(0.078, 0.34), mat(s * 0.095, 0.64, 0, 0.03 * s, 0, s * 0.03), J); q(cap(0.062, 0.32), mat(s * 0.108, 0.27, 0.0), J); q(boiteDouce(0.1, 0.09, 0.27, 0.03, 0.02), mat(s * 0.11, 0.045, 0.04), 0x15171a); }
  const t = (m) => mat(0, 0.88, 0, penche).multiply(m);
  q(cap(0.15, 0.3), t(mat(0, 0.27, 0, 0, 0, 0, 1.12, 1, 0.78)), O); for (const y of [0.12, 0.3]) q(cylindre(0.153, 0.153, 0.05, 20), t(mat(0, y, 0, 0, 0, 0, 1.13, 1, 0.8)), S); for (const s of [-1, 1]) q(boite(0.045, 0.3, 0.25), t(mat(s * 0.085, 0.38, 0, 0, 0, 0)), S);
  for (const s of [-1, 1]) { const b = s > 0 ? bras : 0.1, e = t(mat(s * 0.2, 0.46, 0, -b * 1.7, 0, s * 0.1)); q(cap(0.05, 0.22), e.clone().multiply(mat(0, -0.13, 0)), O); const c = e.clone().multiply(mat(0, -0.28, 0, -b * 0.8)); q(cap(0.042, 0.2), c.clone().multiply(mat(0, -0.12, 0)), J); q(new THREE.SphereGeometry(0.045, 12, 10), c.clone().multiply(mat(0, -0.27, 0)), 0xb98a6c); }
  q(cylindre(0.05, 0.055, 0.1, 12), t(mat(0, 0.63, 0)), 0xb98a6c); q(new THREE.SphereGeometry(0.098, 20, 16), t(mat(0, 0.75, 0.01, 0, 0, 0, 0.88, 1.1, 1)), 0xb98a6c); q(new THREE.SphereGeometry(0.128, 24, 12, 0, 7, 0, 1.6), t(mat(0, 0.775, 0)), casque); q(cylindre(0.15, 0.15, 0.012, 24), t(mat(0, 0.775, 0.02)), casque);
  const m = new THREE.Mesh(fondre(p), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); m.castShadow = m.receiveShadow = true; return m;
}
