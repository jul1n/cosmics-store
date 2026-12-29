// Petits outils communs : bruit, fusion de géométries, matériaux enrichis, dessins sur toile.
import * as THREE from "../../decouvrir/vendor/three.module.min.js";
export { THREE };

export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mel = (a, b, t) => a + (b - a) * t;
export const doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); };
/** Avancement adouci de t entre a et b. */
export const entre = (t, a, b) => doux((t - a) / (b - a));

const hach = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function bruit(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = doux(x - i), v = doux(y - j);
  return mel(mel(hach(i, j), hach(i + 1, j), u), mel(hach(i, j + 1), hach(i + 1, j + 1), u), v) * 2 - 1;
}
export function fractal(x, y, n = 4) { let s = 0, a = 0.5, f = 1; for (let k = 0; k < n; k++) { s += a * bruit(x * f + k * 17.3, y * f - k * 9.1); a *= 0.5; f *= 2.03; } return s; }
export function cretes(x, y, n = 5) { let s = 0, a = 0.5, f = 1, p = 1; for (let k = 0; k < n; k++) { let r = 1 - Math.abs(bruit(x * f + k * 31.7, y * f + k * 11.9)); r *= r; s += a * r * p; p = r; a *= 0.5; f *= 2.1; } return s; }
export function hasard(graine) { let s = graine >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Matrice de position, rotation, échelle. */
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Fusionne [géométrie, matrice, couleur] en un seul maillage à couleurs de sommets. */
export function fondre(pieces) {
  let n = 0; const blocs = pieces.map(([g, m, c]) => { const q = (g.index ? g.toNonIndexed() : g.clone()); if (m) q.applyMatrix4(m); n += q.attributes.position.count; return [q, new THREE.Color(c ?? 0xffffff)]; });
  const p = new Float32Array(n * 3), no = new Float32Array(n * 3), co = new Float32Array(n * 3); let k = 0;
  for (const [q, c] of blocs) {
    p.set(q.attributes.position.array, k * 3); no.set(q.attributes.normal.array, k * 3);
    const nb = q.attributes.position.count; for (let i = 0; i < nb; i++) { co[(k + i) * 3] = c.r; co[(k + i) * 3 + 1] = c.g; co[(k + i) * 3 + 2] = c.b; }
    k += nb; q.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(no, 3)); g.setAttribute("color", new THREE.BufferAttribute(co, 3));
  return g;
}
export const boite = (l, h, p) => new THREE.BoxGeometry(l, h, p);
export const cylindre = (r1, r2, h, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n);
/** Cylindre tendu entre deux points. */
export function barre(a, b, r, n = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return [cylindre(r, r, l, n), new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))];
}
/** Boîte à arêtes adoucies (profil extrudé). */
export function boiteDouce(l, h, p, r = 0.01, b = r * 0.6) {
  const s = new THREE.Shape(), x = l / 2 - b, y = h / 2 - b, q = Math.max(1e-4, r - b);
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: p - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -p / 2 + b); return g;
}

export const GLSL = /* glsl */`
float hach(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float bruit(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hach(i),hach(i+vec3(1,0,0)),f.x),mix(hach(i+vec3(0,1,0)),hach(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hach(i+vec3(0,0,1)),hach(i+vec3(1,0,1)),f.x),mix(hach(i+vec3(0,1,1)),hach(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return .5*bruit(p)+.25*bruit(p*2.03+7.1)+.125*bruit(p*4.1+3.7)+.0625*bruit(p*8.3+1.3); }
float fbm3(vec3 p){ return .52*bruit(p)+.27*bruit(p*2.03+7.1)+.14*bruit(p*4.3+3.7); }
vec3 bosse(vec3 pos, vec3 n, float h){ vec3 a=dFdx(pos), b=dFdy(pos); vec3 r1=cross(b,n), r2=cross(n,a); float d=dot(a,r1);
  vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g+1e-9); }
`;
/** Ajoute des motifs calculés à un matériau standard : couleur, rugosité, relief, lumière propre. */
export function enrichir(m, { uniforms = {}, vPars = "", vMain = "", fPars = "", couleur = "", rugosite = "", relief = "", eclat = "" }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vMonde;\n${vPars}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{ vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvMonde=(modelMatrix*q).xyz; }\n${vMain}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vMonde;\n${GLSL}\n${fPars}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${couleur}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${rugosite}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${relief}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${eclat}`);
  };
  const cle = couleur + rugosite + relief + eclat + vMain + fPars; m.customProgramCacheKey = () => cle;
  return m;
}

export const POLICE = 'Bahnschrift,"DIN Alternate","Roboto Condensed","Arial Narrow",Arial,sans-serif';
export const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };
export const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Plaque émaillée gravée : fond blanc, filet bleu, vis. dessine(x, l, h) peint le contenu. */
export function plaque(l, h, dessine, { fond = "#eef1ec", filet = "#12406b", res = 900, vis = true } = {}) {
  const L = Math.round(res * Math.min(1, l / 0.6)) || res, H = Math.round(L * h / l), [c, x] = toile(L, H), u = L / l; // u : points par mètre
  const peindre = (...a) => {
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = fond; x.fillRect(0, 0, L, H);
    if (filet) { x.strokeStyle = filet; x.lineWidth = u * 0.004; x.strokeRect(u * 0.01, u * 0.01, L - u * 0.02, H - u * 0.02); }
    if (vis) for (const [a, b] of [[0.02, 0.02], [l - 0.02, 0.02], [0.02, h - 0.02], [l - 0.02, h - 0.02]]) { x.fillStyle = "#8b9089"; x.beginPath(); x.arc(a * u, b * u, u * 0.0045, 0, 7); x.fill(); }
    x.scale(u, u); dessine(x, l, h, ...a); t.needsUpdate = true;
  };
  const t = texture(c); peindre();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ map: t, color: 0xd2d6d2, roughness: 0.5, metalness: 0 })); m.position.z = 0.006;
  const g = new THREE.Group(), dos = new THREE.Mesh(boite(l, h, 0.01), new THREE.MeshStandardMaterial({ color: 0x9aa09b, roughness: 0.5, metalness: 0.4 })); dos.castShadow = true; m.receiveShadow = true;
  g.add(dos, m); g.peindre = peindre; return g;
}
export function ecrit(x, t, a, b, corps, { gras = 600, aligne = "left", encre = "#14283a", max } = {}) {
  // Les très petits corps sont mal gérés par les toiles : on écrit en grand puis on réduit.
  x.save(); x.translate(a, b); x.scale(corps / 100, corps / 100); x.font = `${gras} 100px ${POLICE}`; x.textAlign = aligne; x.textBaseline = "alphabetic"; x.fillStyle = encre; x.fillText(t, 0, 0, max ? max / corps * 100 : undefined); x.restore();
}
