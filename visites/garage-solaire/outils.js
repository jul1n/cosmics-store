// Petits outils de modélisation : fusion de pièces par matière, textures dessinées, tirage régulier.
import * as THREE from "../../decouvrir/vendor/three.module.min.js";

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
/** Rassemble des pièces colorées en une seule géométrie : une matière, un seul tracé. */
export class Lot {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  add(geo, couleur = "#fff", pos = [0, 0, 0], rot = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo; Q.setFromEuler(E.set(...rot)); M.compose(P.set(...pos), Q, S); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(M);
    C.set(couleur); const v = g.attributes.color, a = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < a.count; i++) { this.p.push(a.getX(i), a.getY(i), a.getZ(i)); this.n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); v ? this.c.push(C.r * v.getX(i), C.g * v.getY(i), C.b * v.getZ(i)) : this.c.push(C.r, C.g, C.b); uv ? this.u.push(uv.getX(i), uv.getY(i)) : this.u.push(0, 0); }
    return this;
  }
  boite(l, h, p, pos, couleur, rot) { return this.add(new THREE.BoxGeometry(l, h, p), couleur, pos, rot); }
  tube(a, b, r, couleur, r2 = r, n = 10) { // barreau entre deux points
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(g, couleur, A.add(B).multiplyScalar(0.5).toArray());
  }
  geometrie() { const g = new THREE.BufferGeometry(); for (const [k, v, n] of [["position", this.p, 3], ["normal", this.n, 3], ["color", this.c, 3], ["uv", this.u, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); this.p = this.n = this.c = this.u = null; return g; }
  maille(mat, ombre = true) { const m = new THREE.Mesh(this.geometrie(), mat); m.castShadow = ombre; m.receiveShadow = true; return m; }
}
export const hasard = (g) => () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; };
export function texture(l, h, dessin, opt = {}) {
  const c = document.createElement("canvas"); c.width = l; c.height = h; dessin(c.getContext("2d"), l, h); const t = new THREE.CanvasTexture(c); if (!opt.brut) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (opt.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opt.rep); } return t;
}
export function grain(x, l, h, r, n, tons, t0, t1, a = 0.5) { for (let i = 0; i < n; i++) { x.globalAlpha = a * (0.3 + 0.7 * r()); x.fillStyle = tons[Math.floor(r() * tons.length)]; const t = t0 + (t1 - t0) * r(); x.beginPath(); x.ellipse(r() * l, r() * h, t, t * (0.5 + r() * 0.5), r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; }
