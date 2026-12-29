// Le dehors : un barrage-voûte à double courbure imaginaire, sa retenue, sa vallée, sa lumière selon l'heure.
import { THREE, borne, mel, doux, bruit, fractal, cretes, hasard, mat, fondre, boite, cylindre, barre, enrichir, GLSL } from "./outils.js";

export const H = 105, EAU = 96.5, BELVEDERE = new THREE.Vector3(138, 128, 250);
const V = THREE.Vector3;

/* ---- Terrain ---- */
const axe = (z) => z > 120 ? 40 * (1 - Math.cos((z - 120) / 200)) : z < -150 ? 120 * (1 - Math.cos((-150 - z) / 500)) : 0;
export function sol(x, z) {
  const d = Math.abs(x - axe(z)), evase = z < 0 ? borne(-z / 520) : 0, demi = 24 + evase * 150, u = Math.max(0, d - demi);
  let h = 1 + (u < 140 ? u * 0.89 : 124.6 + (u - 140) * 0.58);
  const loin = doux((u - 70) / 260), pied = doux(u / 34), ailleurs = doux((Math.abs(z - 40) - 70) / 120);
  h += fractal(x * 0.021, z * 0.021, 4) * (9 + 9 * ailleurs + 40 * loin) * pied;
  h += (cretes(x * 0.0031 + 4.2, z * 0.0031 + 1.7) - 0.35) * 210 * loin;
  const b = Math.hypot(x - BELVEDERE.x, z - BELVEDERE.z); if (b < 48) h = mel(BELVEDERE.y - 0.35, h, doux((b - 5) / 43));
  return h;
}
function lointain(x, z) {
  const d = Math.hypot(x, z + 200), m = doux((d - 420) / 1500);
  return sol(x, z) * (1 - m) + m * (120 + 900 * cretes(x * 0.00074 + 2.4, z * 0.00074 + 8.8, 6) * (0.75 + 0.5 * bruit(x * 0.0006, z * 0.0006)));
}
function nappe(x0, x1, z0, z1, nx, nz, f, serre = false) {
  const p = new Float32Array((nx + 1) * (nz + 1) * 3), idx = []; let k = 0;
  const e = (t) => serre ? Math.sign(t) * Math.pow(Math.abs(t), 1.8) : t;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = serre ? mel(x0, x1, (e(i / nx * 2 - 1) + 1) / 2) : mel(x0, x1, i / nx), z = mel(z0, z1, j / nz);
    p[k++] = x; p[k++] = f(x, z); p[k++] = z;
    if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---- Voûte : point de la voûte à l'angle a, à la cote h, e = 0 amont, 1 aval ---- */
const rayon = (k) => 95 + 90 * k, fil = (k) => 22 * k * k - 26 * k, epais = (k, a) => (6.5 + 17 * Math.pow(Math.max(0, 1 - k), 1.2)) * (1 + 0.35 * a * a);
const ouverture = (h) => Math.asin(Math.min(0.96, (26 + 1.12 * h + 15) / rayon(h / H)));
export function voute(a, h, e = 1, dehors = 0) {
  const k = h / H, R = rayon(k), r = R - e * epais(k, a) - dehors;
  return new V(r * Math.sin(a), h, fil(k) + R - r * Math.cos(a));
}
const ENTAILLE = 0.184, SEUIL = 91.2;
function corps() {
  const pos = [], cote = [], idx = [], NB = 44;
  const colonnes = []; for (let i = 0; i <= 120; i++) colonnes.push(mel(-1.0, 1.0, i / 120)); colonnes.push(-ENTAILLE - 1e-4, -ENTAILLE + 1e-4, ENTAILLE - 1e-4, ENTAILLE + 1e-4); colonnes.sort((a, b) => a - b);
  const bas = (a) => { let b = -3, h = H; if (Math.abs(a) < ouverture(0)) return -3; for (let i = 0; i < 24; i++) { const m = (Math.max(0, b) + h) / 2; if (ouverture(m) < Math.abs(a)) b = m; else h = m; } return h; };
  const haut = (a) => Math.abs(a) < ENTAILLE ? SEUIL : H - 0.2;
  const face = (e) => {
    const d = pos.length / 3;
    colonnes.forEach((a) => { const h0 = Math.min(bas(a), haut(a) - 0.5), h1 = haut(a); for (let j = 0; j <= NB; j++) { const h = mel(h0, h1, j / NB), p = voute(a, Math.max(h, 0), e); pos.push(p.x, h, p.z); cote.push(a * 185, h, e); } });
    for (let i = 0; i < colonnes.length - 1; i++) for (let j = 0; j < NB; j++) { const A = d + i * (NB + 1) + j, B = A + NB + 1; e ? idx.push(A, B, A + 1, B, B + 1, A + 1) : idx.push(A, A + 1, B, B, A + 1, B + 1); }
  };
  face(0); face(1);
  const d = pos.length / 3; colonnes.forEach((a) => { for (const e of [0, 0.5, 1]) { const h = haut(a) - (Math.abs(a) < ENTAILLE ? Math.pow(Math.abs(e - 0.3), 2) * 3 : 0), p = voute(a, h, e); pos.push(p.x, h, p.z); cote.push(a * 185, h, e); } });
  for (let i = 0; i < colonnes.length - 1; i++) for (let j = 0; j < 2; j++) { const A = d + i * 3 + j, B = A + 3; idx.push(A, B, A + 1, B, B + 1, A + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("cote", new THREE.Float32BufferAttribute(cote, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Fait glisser une section rectangulaire le long de la voûte. bords(a, coin) rend un point. */
function balaye(a0, a1, n, coin) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const a = mel(a0, a1, i / n); for (let c = 0; c < 4; c++) { const p = coin(a, c); pos.push(p.x, p.y, p.z); } }
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const A = i * 4 + c, B = i * 4 + (c + 1) % 4, C = A + 4, D = B + 4; idx.push(A, C, B, B, C, D); }
  idx.push(0, 1, 2, 0, 2, 3); const f = n * 4; idx.push(f, f + 2, f + 1, f, f + 3, f + 2);
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const ruban = (a0, a1, n, h, e, r0, r1, y0, y1) => balaye(a0, a1, n, (a, c) => { const p = voute(a, h, e, c === 0 || c === 3 ? r0 : r1); p.y = c < 2 ? y0 : y1; return p; });

/* ---- Ambiances selon l'heure ---- */
const HEURES = [
  // heure, soleil, force, zénith, horizon, halo, brume (densité), ambiance, exposition, lampes
  [5.6, "#5b6f9c", 0.25, "#0d1830", "#4c5670", "#8a6a66", 0.00125, 0.42, 1.3, 1],
  [6.6, "#ff9a5c", 1.7, "#2d4a74", "#e0a98c", "#ff9f66", 0.0016, 0.6, 1.02, 0.35],
  [8.2, "#ffd2a0", 3.1, "#3f77ad", "#cfd8d8", "#ffe0b0", 0.00095, 0.8, 0.86, 0],
  [12, "#fff4e2", 3.7, "#2f6cae", "#bcd4e2", "#ffffff", 0.00058, 0.9, 0.78, 0],
  [16.5, "#ffe2b4", 3.4, "#376fa6", "#d4d6cd", "#ffe6b8", 0.0007, 0.82, 0.84, 0],
  [19, "#ff9a50", 2.5, "#33527f", "#efb78a", "#ff9a50", 0.0010, 0.62, 0.98, 0.1],
  [20.4, "#c88a78", 0.4, "#16284c", "#7f7888", "#d08a68", 0.0010, 0.46, 1.25, 0.95],
  [22, "#7d92c4", 0.3, "#050b18", "#17233a", "#24344f", 0.0008, 0.26, 1.6, 1],
].map((l) => [l[0], ...l.slice(1).map((v) => typeof v === "string" ? new THREE.Color(v) : v)]);
export const HEURE_MIN = 5.6, HEURE_MAX = 22;

export function creerBarrage(rendu, { leger }) {
  const monde = new THREE.Scene(); monde.fog = new THREE.FogExp2(0xffffff, 0.001);
  const u = { temps: { value: 0 }, nuit: { value: 0 }, soleil: { value: new V(0, 1, 0) }, teinteSoleil: { value: new THREE.Color() }, zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, halo: { value: new THREE.Color() }, brume: { value: 0.001 } };
  const ambiance = new THREE.HemisphereLight(0xffffff, 0x4a4a3c, 0.5), soleil = new THREE.DirectionalLight(0xffffff, 3);
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(leger ? 2048 : 4096); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.5;
  Object.assign(soleil.shadow.camera, { left: -260, right: 260, top: 230, bottom: -230, near: 10, far: 1100 }); soleil.target.position.set(10, 60, 40); monde.add(ambiance, soleil, soleil.target);

  // Ciel
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: "varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww*vec4(1.,1.,.99999,1.); }",
    fragmentShader: `uniform vec3 soleil,teinteSoleil,zenith,horizon,halo; uniform float nuit; varying vec3 vD; ${GLSL}
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(horizon,zenith,pow(smoothstep(0.,.62,y),.62));
      float s=max(dot(d,soleil),0.); c+=halo*(pow(s,7.)*.32+pow(s,60.)*.7)*(1.-y*.5);
      c+=teinteSoleil*smoothstep(.99965,.99985,s)*14.*step(-.02,soleil.y)*(1.-nuit*.7);
      vec2 q=d.xz/(d.y+.16); float n=fbm(vec3(q*vec2(1.1,2.6)+3.,1.5)), m=fbm(vec3(q*vec2(4.,9.),4.));
      float nu=smoothstep(.5,.82,n+.22*m)*smoothstep(.03,.22,d.y); c=mix(c,mix(horizon*1.15+halo*.12,vec3(1.)*dot(horizon,vec3(.4)),.25),nu*.62);
      vec3 g=floor(d*420.); float e=hach(g); c+=nuit*step(.9988,e)*smoothstep(.1,.5,d.y)*(1.-nu)*vec3(.9)*step(horizon.r,.12);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); ciel.frustumCulled = false; ciel.renderOrder = -2; monde.add(ciel);

  // Relief
  const matSol = enrichir(new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 }), {
    vPars: "varying vec3 vNm;", vMain: "vNm=normalize(mat3(modelMatrix)*normal);", fPars: "varying vec3 vNm;",
    couleur: `vec3 P=vMonde; float dist=length(cameraPosition-P); float fin=1.-smoothstep(120.,700.,dist);
      float g=fbm3(P*.02), f2=fbm(P*.16), f3=fin>.01?mix(.47,fbm3(P*.9),fin):.47; float pente=normalize(vNm).y+(g-.47)*.34+(f2-.47)*.22;
      float strate=fbm3(vec3(P.x*.012,P.y*.16+g*3.,P.z*.012));
      vec3 roc=mix(vec3(.16,.155,.145),vec3(.33,.315,.285),smoothstep(.25,.7,strate*.7+f2*.4))*(.6+.85*f3);
      vec3 herbe=mix(vec3(.085,.11,.032),vec3(.21,.19,.075),smoothstep(.35,.62,g))*(.55+.95*f3);
      vec3 foret=vec3(.032,.048,.022)*(.5+1.2*f2);
      float v=smoothstep(.65,.735,pente); vec3 c=mix(roc,herbe,v); c=mix(c,foret,v*smoothstep(420.,900.,dist)*smoothstep(560.,330.,P.y+g*160.)*.9);
      c=mix(c,vec3(.33,.31,.27)*(.7+.6*f3),smoothstep(100.4,98.6,P.y+(f2-.5)*1.2)*step(P.z,20.)*.85);
      c=mix(c,vec3(.29,.27,.23)*(.6+.8*f3),smoothstep(9.,5.,P.y+f2*4.));
      float neige=smoothstep(520.,700.,P.y+g*220.)*smoothstep(.42,.66,pente+.12); c=mix(c,vec3(.82,.86,.92),neige); diffuseColor.rgb=c;`,
    relief: `normal=bosse(-vViewPosition,normal,f2*3.4*(1.-smoothstep(500.,1600.,dist))+f3*1.2*fin);`,
  });
  const pres = new THREE.Mesh(nappe(-430, 430, -360, 430, leger ? 170 : 250, leger ? 160 : 230, sol), matSol); pres.castShadow = pres.receiveShadow = true;
  const loin = new THREE.Mesh(nappe(-3300, 3300, -3900, 1500, leger ? 150 : 220, leger ? 130 : 190, (x, z) => lointain(x, z) - (Math.abs(x) < 400 && z > -330 && z < 400 ? 34 : 0), true), matSol); monde.add(pres, loin);

  // Conifères
  { const T = 0x2b3a22, pieces = [[cylindre(0.16, 0.3, 2.4, 5), mat(0, 1, 0), 0x4b3a2a]];
    for (const [y, r, h, c] of [[3.6, 2.5, 4.6, 0x22301c], [6.6, 1.95, 4.2, T], [9.4, 1.3, 3.8, 0x34462a], [11.8, 0.65, 2.8, 0x3e5230]]) pieces.push([new THREE.ConeGeometry(r, h, 7, 1, true), mat(0, y, 0, 0, y), c]);
    const g = fondre(pieces), al = hasard(12), N = leger ? 3200 : 7600, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), N), o = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    for (let i = 0; i < N * 14 && n < N; i++) {
      const x = mel(-420, 420, al()), z = mel(-350, 415, al()), y = sol(x, z); if (y < 13 || (z < 80 && y < 101)) continue;
      const p = Math.abs(sol(x + 3, z) - sol(x - 3, z)) / 6 + Math.abs(sol(x, z + 3) - sol(x, z - 3)) / 6; if (p > 1.25 || fractal(x * 0.013 + 9, z * 0.013, 3) + al() * 0.35 < 0.02) continue;
      if (Math.abs(x) < 172 && z > -20 && z < 100 && y < 114) continue;
      const t = mel(0.6, 1.25, al()), b = Math.hypot(x - BELVEDERE.x, z - BELVEDERE.z); if (b < 17) continue;
      if (x < 175 && z > 40 && z < 262 && y + 14 * t > 125 - (250 - z) / 250 * 34) continue;
      o.position.set(x, y - 0.4, z); o.rotation.set((al() - 0.5) * 0.08, al() * 6, (al() - 0.5) * 0.08); o.scale.set(t * mel(0.8, 1.15, al()), t * mel(0.9, 1.25, al()), t); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n++, c.setHSL(0, 0, mel(0.62, 1, al())));
    }
    m.count = n; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; monde.add(m); }

  // Voûte
  const matVoute = enrichir(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), {
    uniforms: { nuit: u.nuit }, vPars: "attribute vec3 cote; varying vec3 vCote;", vMain: "vCote=cote;", fPars: "varying vec3 vCote; uniform float nuit;",
    couleur: `vec3 P=vMonde; float A=vCote.x, h=vCote.y; float D=length(cameraPosition-P); float net=1.-smoothstep(150.,900.,D);
      float bl=floor(A/14.+.5), lv=floor(h/2.4); float ton=hach(vec3(bl,lv,2.))*.5+hach(vec3(bl,5.,1.))*.5;
      float n=fbm(vec3(A*.05,h*.05,1.)), gr=fbm(vec3(A*.7,h*.7,3.));
      vec3 c=mix(vec3(.40,.385,.35),vec3(.60,.585,.54),n)*(.86+.2*ton)*(.86+.28*gr);
      float coul=fbm(vec3(A*.32,h*.014,7.)), coul2=fbm(vec3(A*1.3,h*.03,2.)); 
      c*=1.-.42*smoothstep(.5,.72,coul)*smoothstep(4.,60.,h)*vCote.z; c=mix(c,vec3(.70,.69,.65),.22*smoothstep(.6,.74,coul2)*smoothstep(100.,40.,h)*vCote.z);
      c=mix(c,vec3(.2,.2,.15),.5*smoothstep(26.,4.,h+n*16.));
      float zone=1.-smoothstep(30.,37.,abs(A)); c*=1.-.3*zone*smoothstep(60.,91.,h)*smoothstep(.3,.6,coul2)*vCote.z;
      float jv=1.-smoothstep(.05,.05+fwidth(A)*1.2,abs(fract(A/14.+.5-.5)-.5)*14.*0.+min(fract(A/14.),1.-fract(A/14.))*14.);
      float jh=1.-smoothstep(.03,.03+fwidth(h)*1.2,min(fract(h/2.4),1.-fract(h/2.4))*2.4);
      c*=1.-net*(.34*jv+.15*jh); if(vCote.z<.5) c=mix(c,vec3(.78,.77,.72),.6*smoothstep(103.,99.,h));
      diffuseColor.rgb=c;`,
    relief: `normal=bosse(-vViewPosition,normal,fbm(vMonde*.5)*.35*(1.-smoothstep(80.,500.,length(vViewPosition))));`,
    eclat: `totalEmissiveRadiance+=diffuseColor.rgb*nuit*vCote.z*vec3(1.,.83,.62)*(.42*exp(-vCote.y*.019)*(.8+.2*cos(vCote.x*.2244))+.05);`,
  });
  const v = new THREE.Mesh(corps(), matVoute); v.castShadow = v.receiveShadow = true; monde.add(v);

  // Ouvrages de béton : route de crête, piles, becs, prise d'eau, usine
  const B = 0xb9b3a6, B2 = 0xa39d90, ACIER = 0x59666c, pieces = [], R0 = 185;
  const w = 1.0;
  pieces.push([ruban(-w, w, 130, 104.6, 0, -1.3, epais(1, 0) + 1.6, 103.6, 105), null, B2]);
  pieces.push([ruban(-w, w, 130, 104.6, 0, -1.3, -0.9, 105, 106.1), null, B], [ruban(-w, w, 130, 104.6, 0, epais(1, 0) + 1.2, epais(1, 0) + 1.6, 105, 106.1), null, B]);
  const passes = 5, pas = (2 * ENTAILLE) / passes;
  for (let i = 0; i <= passes; i++) { const a = -ENTAILLE + i * pas, d = i === 0 || i === passes ? 0.0125 : 0.0075;
    pieces.push([ruban(a - d, a + d, 2, 98, 0, -3.5, 10.5, 88.5, 103.8), null, B], [ruban(a - d * 0.8, a + d * 0.8, 2, 98, 0, -5, -3.4, 86, 103.8), null, B]);
    // bajoyers en déclivité vers l'aval
    pieces.push([balaye(a - d * 0.7, a + d * 0.7, 2, (q, c) => { const p = voute(q, 91, 0, c === 0 || c === 3 ? 6 : 14.5); p.y = c === 0 ? 80 : c === 1 ? 88 : c === 2 ? 91.5 : 97; return p; }), null, B]); }
  for (let i = 0; i < passes; i++) { const a = -ENTAILLE + (i + 0.5) * pas; // bec déversant
    pieces.push([balaye(a - pas / 2, a + pas / 2, 4, (q, c) => { const p = voute(q, 90, 0, c === 0 || c === 3 ? 6 : 13.5); p.y = [80, 87.4, 89.4, 91.2][c]; return p; }), null, B2]);
    // vannes segment relevées
    pieces.push([ruban(a - pas / 2 + 0.008, a + pas / 2 - 0.008, 4, 98, 0, 1.2, 1.7, 100.2, 104), null, 0x3f5560]); }
  const garde = [], acier = [];
  for (const [h, a0, a1] of [[34, -0.60, 0.60], [62, -0.72, 0.72]]) { acier.push([ruban(a0, a1, 90, h, 1, -0.2, 1.7, h - 0.35, h), null, 0x8a8f8c]);
    for (const y of [0.55, 1.1]) garde.push([ruban(a0, a1, 90, h, 1, 1.6, 1.72, h + y - 0.06, h + y), null, 0x8d979b]);
    for (let i = 0; i <= 90; i++) { const p = voute(mel(a0, a1, i / 90), h, 1, 1.65); garde.push([boite(0.09, 1.1, 0.09), mat(p.x, h + 0.55, p.z), 0x8d979b]); } }
  // échelle entre passerelles
  for (let h = 34; h < 62; h += 0.9) { const p = voute(-0.42, h, 1, 0.5); garde.push([boite(1.1, 0.12, 0.12), mat(p.x, h, p.z, 0, 0.42), 0x8d979b]); }
  // candélabres
  const tetes = []; for (let i = -9; i <= 9; i++) { const a = i * 0.104; if (Math.abs(a) > 0.98) continue; const p = voute(a, 104.9, 0, 0.1), q = voute(a, 104.9, 0, 1.9); pieces.push([...barre([p.x, 105, p.z], [p.x, 111, p.z], 0.13, 6), ACIER], [...barre([p.x, 111, p.z], [q.x, 111.3, q.z], 0.1, 6), ACIER]); tetes.push(new V(q.x, 111.1, q.z)); }
  // tour de prise d'eau et passerelle
  { const p = voute(-0.5, 104, 0, -13); pieces.push([cylindre(5.4, 6.4, 112, 28), mat(p.x, 52, p.z), B], [cylindre(6.4, 6.4, 1.2, 28), mat(p.x, 108, p.z), B2], [cylindre(4.4, 4.4, 5, 28), mat(p.x, 111, p.z), 0xc9c4b8], [cylindre(0.4, 5.6, 2, 28), mat(p.x, 114.5, p.z), 0x5b5148]);
    pieces.push([ruban(-0.513, -0.487, 2, 104.6, 0, -10, 0, 103.8, 104.8), null, B2]); }
  // usine au pied, rive gauche
  const usine = mat(-47, 0, 84, 0, 0.24); const pu = (g, m, c) => pieces.push([g, m ? usine.clone().multiply(m) : usine, c]);
  pu(boite(52, 16, 19), mat(0, 8, 0), 0xc6bfaf); pu(boite(54, 1.1, 21), mat(0, 16.5, 0), 0x7d776c); pu(boite(14, 24, 15), mat(-22, 12, -5), B); pu(boite(15, 1, 16), mat(-22, 24.4, -5), 0x7d776c); pu(boite(60, 4, 26), mat(0, 2.8, 2), B2);
  for (let i = 0; i < 8; i++) pu(boite(1, 14, 0.8), mat(-14 + i * 5.4, 8.5, 9.8), 0xaaa394);
  for (let i = 0; i < 3; i++) { pu(boite(4.6, 3.4, 3), mat(-6 + i * 11, 6.5, 13), 0x6c7a78); for (const s of [-1.4, 0, 1.4]) pu(cylindre(0.16, 0.24, 1.8, 6), mat(-6 + i * 11 + s, 9, 13), 0x7b3f2a); }
  // plateforme et porte de la galerie de visite
  const pa = 0.42, pp = voute(pa, 28, 1); const porte = new THREE.Group(); porte.position.set(pp.x, 28, pp.z); porte.rotation.y = -pa; 
  { const m = porte.matrix.compose(porte.position, porte.quaternion, porte.scale).clone(), q = (g, l, c) => pieces.push([g, m.clone().multiply(l), c]);
    q(boite(16, 1.2, 10), mat(0, -0.6, 4), B2); q(boite(16, 26, 7), mat(0, -14, 2.5), B); q(boite(1.3, 6.2, 4.2), mat(-2.9, 3, 0.7), B); q(boite(1.3, 6.2, 4.2), mat(2.9, 3, 0.7), B); q(boite(8.4, 1.3, 5), mat(0, 6.6, 0.9), B);
    for (const x of [-7.6, -3.8, 0, 3.8, 7.6]) garde.push([boite(0.1, 1.1, 0.1), m.clone().multiply(mat(x, 0.55, 8.8)), 0xc9a23a]); for (const y of [0.55, 1.1]) garde.push([boite(15.4, 0.1, 0.1), m.clone().multiply(mat(0, y, 8.8)), 0xc9a23a]);
    const noir = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6), new THREE.MeshBasicMaterial({ color: 0x050607, fog: false })); noir.applyMatrix4(m.clone().multiply(mat(0, 3, 1.7))); monde.add(noir); }
  const matBeton = enrichir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { uniforms: { nuit: u.nuit }, fPars: "uniform float nuit;",
    couleur: `diffuseColor.rgb*=.72+.5*fbm(vMonde*.35)+.2*fbm(vec3(vMonde.xz*1.4,vMonde.y*.12));`, eclat: `totalEmissiveRadiance+=diffuseColor.rgb*nuit*vec3(1.,.72,.4)*(.10+.5*smoothstep(86.,104.,vMonde.y)*.5+.30*exp(-vMonde.y*.05));` });
  const beton = new THREE.Mesh(fondre(pieces), matBeton); beton.castShadow = beton.receiveShadow = true; monde.add(beton);
  const metal = new THREE.Mesh(fondre([...garde, ...acier]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 })); metal.castShadow = true; metal.receiveShadow = true; monde.add(metal);
  // fenêtres de l'usine
  const vitres = []; for (let i = 0; i < 7; i++) vitres.push([boite(3.6, 9, 0.3), usine.clone().multiply(mat(-11.3 + i * 5.4, 9, 9.55)), 0x33434a]);
  const matVitre = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.4, emissive: 0xffb765, emissiveIntensity: 0 }); monde.add(new THREE.Mesh(fondre(vitres), matVitre));
  // halos des lampes
  const gh = new THREE.BufferGeometry().setFromPoints([...tetes, ...[-2.9, 2.9].map((x) => new V(x, 5, 3).applyMatrix4(porte.matrix))]);
  const matHalo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { nuit: u.nuit, ech: { value: 900 } }, vertexShader: "uniform float ech; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(ech*9./-p.z,2.,220.); gl_Position=projectionMatrix*p; }",
    fragmentShader: "uniform float nuit; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=exp(-r*r*7.)*.8+exp(-r*r*90.)*3.; gl_FragColor=vec4(vec3(1.,.72,.4)*a*nuit*(1.-smoothstep(.8,1.,r)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
  monde.add(new THREE.Points(gh, matHalo));

  // Belvédère : dalle, garde-corps, herbes
  { const b = BELVEDERE, p = [[cylindre(6.4, 6.9, 1.6, 40), mat(b.x, b.y - 0.8, b.z), 0x9b9488]], cap = Math.atan2(-b.x, -b.z);
    for (let i = -9; i <= 9; i++) { if (Math.abs(i) < 5) continue; const a = cap + i * 0.16, x = b.x + Math.sin(a) * 6.1, z = b.z + Math.cos(a) * 6.1; p.push([boite(0.9, 0.62, 0.42), mat(x, b.y + 0.3, z, 0, a), i % 2 ? 0x8d877b : 0xa29b8d]); }
    p.push([new THREE.TorusGeometry(6.1, 0.03, 6, 60, 2.3), new THREE.Matrix4().makeTranslation(b.x, b.y + 0.98, b.z).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - cap - 1.15)), 0x3a4246]);
    for (let i = -3; i <= 3; i++) { const a = cap + i * 0.37, x = b.x + Math.sin(a) * 6.1, z = b.z + Math.cos(a) * 6.1; p.push([...barre([x, b.y + 0.5, z], [x, b.y + 0.98, z], 0.022), 0x3a4246]); }
    const m = new THREE.Mesh(fondre(p), enrichir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { couleur: "diffuseColor.rgb*=.5+.75*fbm(vMonde*3.)+.35*fbm(vMonde*21.);", relief: "normal=bosse(-vViewPosition,normal,fbm(vMonde*14.)*.02);" })); m.receiveShadow = m.castShadow = true; monde.add(m); }

  // Eau : retenue avec reflet, rivière sans
  const cible = new THREE.WebGLRenderTarget(leger ? 512 : 1024, leger ? 512 : 1024, { type: THREE.HalfFloatType }), matReflet = new THREE.Matrix4();
  const eau = (reflet) => new THREE.ShaderMaterial({ uniforms: { ...u, reflet: { value: reflet ? cible.texture : null }, matReflet: { value: matReflet }, fond: { value: new THREE.Color(reflet ? "#0a2a33" : "#1b3b38") }, plein: { value: reflet ? 1 : 0 } },
    vertexShader: "uniform mat4 matReflet; varying vec4 vR; varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vR=matReflet*p; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `uniform sampler2D reflet; uniform vec3 fond,soleil,teinteSoleil,horizon,zenith; uniform float temps,plein,brume,nuit; varying vec4 vR; varying vec3 vP; ${GLSL}
      float onde(vec2 p){ return bruit(vec3(p*.22+temps*.11,temps*.22))*1.1+bruit(vec3(p.yx*.55-temps*.2,temps*.35+4.))*.5+bruit(vec3(p*1.7+temps*.3,temps*.6))*.18; }
      void main(){ vec3 V=cameraPosition-vP; float D=length(V); V/=D; float at=1./(1.+D*.006); float o=onde(vP.xz); vec2 g=vec2(onde(vP.xz+vec2(.6,0.))-o,onde(vP.xz+vec2(0.,.6))-o)*at*.55;
        float risee=smoothstep(.45,.66,fbm(vec3(vP.xz*.006,temps*.02))); g*=.35+risee; vec3 N=normalize(vec3(-g.x,1.,-g.y)); float f=.02+.8*pow(1.-max(dot(N,V),0.),5.);
        vec3 r; if(plein>.5){ vec4 q=vR; q.xy+=vec2(g.x,g.y*2.2)*.16*q.w; r=texture2DProj(reflet,q).rgb; r=mix(r,horizon*.8,risee*.18);} else { r=mix(vec3(.05,.07,.05),mix(horizon,zenith,.4),.55); }
        vec3 lum=(horizon*.55+teinteSoleil*max(soleil.y,0.)*.9); vec3 c=mix(fond*lum*1.5,r,clamp(f*1.15+.03,0.,1.));
        vec3 h=normalize(V+soleil); c+=teinteSoleil*pow(max(dot(N,h),0.),420.)*6.*step(0.,soleil.y)*(1.-nuit);
        if(plein<.5){ float e=smoothstep(.52,.7,fbm(vec3(vP.x*.12,vP.z*.05-temps*.35,1.))+exp(-length((vP.xz-vec2(0.,58.))*vec2(1.,1.))*.03)*.42); c=mix(c,vec3(.75,.8,.8)*lum,e*.75); }
        float b=1.-exp(-brume*brume*D*D); c=mix(c,horizon,b); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const lac = (() => { const nx = 80, nz = 30, pos = [], idx = [], bord = (x) => { const a = Math.min(1.0, Math.abs(x) / 178); return voute(Math.asin(borne(x / 178, -0.86, 0.86)), EAU, 0).z + (a > 0.86 ? 6 : 0.4); };
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const t = j / nz, x = mel(-1, 1, i / nx) * mel(200, 620, Math.min(1, t * 2)); pos.push(x, EAU, mel(bord(x), -2100, t * t)); if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, eau(true)); m.frustumCulled = false; return m; })(); monde.add(lac);
  const riv = new THREE.Mesh(new THREE.PlaneGeometry(240, 760, 1, 1).rotateX(-Math.PI / 2), eau(false)); riv.position.set(30, 4.6, 395); monde.add(riv);

  // Lames déversantes
  const matLame = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u, vertexShader: "varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `uniform vec3 soleil,teinteSoleil,horizon; uniform float temps,brume,nuit; varying vec2 vU; varying vec3 vP; ${GLSL}
      void main(){ float t=vU.y, s=vU.x; float v=fbm(vec3(s*13.,t*4.2-temps*1.5,1.))*.62+fbm(vec3(s*42.,t*9.-temps*2.6,5.))*.5; float bord=smoothstep(0.,.05+.12*t,s)*smoothstep(1.,.95-.12*t,s);
        float a=mix(.86,smoothstep(.22+.16*t,.62,v),smoothstep(.05,.5,t))*bord; a*=1.-.35*smoothstep(.8,1.,t); vec3 lum=horizon*.62+teinteSoleil*max(soleil.y+.15,0.)*1.0+nuit*vec3(1.,.72,.42)*.32;
        vec3 c=mix(vec3(.42,.6,.62),vec3(.95,.98,1.),smoothstep(.0,.3,t)*.7+.4*v)*lum; float D=length(cameraPosition-vP), b=1.-exp(-brume*brume*D*D); c=mix(c,horizon,b); gl_FragColor=vec4(c,clamp(a,0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  for (let i = 0; i < passes; i++) { const a = -ENTAILLE + (i + 0.5) * pas, l = pas / 2 - 0.0085, nx = 6, ny = 40, pos = [], uv = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) { const q = mel(a - l, a + l, k / nx), t = j / ny; let r, y; if (t < 0.12) { r = mel(-5, 13.4, t / 0.12); y = mel(EAU - 0.5, 90.2, doux(t / 0.12)); } else { const s = (t - 0.12) / 0.88 * 4.15; r = 13.4 + 7.5 * s; y = 90.2 - 4.9 * s * s * 1.02 - 0.5 * s; }
      const p = voute(q, 91, 0, r); pos.push(p.x, y, p.z); uv.push(k / nx, t); if (k < nx && j < ny) { const A = j * (nx + 1) + k, B2 = A + nx + 1; idx.push(A, B2, A + 1, A + 1, B2, B2 + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, matLame); m.renderOrder = 3; monde.add(m); }
  // Embruns
  { const al = hasard(5), pts = [], N = 70; for (let i = 0; i < N; i++) pts.push(new V((al() - 0.5) * 78, 5 + Math.pow(al(), 1.6) * 26, 46 + al() * 26));
    const g = new THREE.BufferGeometry().setFromPoints(pts); g.setAttribute("ph", new THREE.Float32BufferAttribute(pts.map(() => al()), 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, ech: matHalo.uniforms.ech }, vertexShader: "attribute float ph; uniform float temps,ech; varying float vA; void main(){ float c=fract(ph+temps*.05); vec3 q=position+vec3((ph-.5)*10.*c,c*14.,c*16.); vA=sin(c*3.1416)*exp(-(q.y-5.)*.045); vec4 p=modelViewMatrix*vec4(q,1.); gl_PointSize=min(ech*(26.+20.*c)/-p.z,420.); gl_Position=projectionMatrix*p; }",
      fragmentShader: `uniform vec3 horizon,teinteSoleil,soleil; uniform float nuit; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(1.-r,0.),2.)*.2*vA; gl_FragColor=vec4(horizon*.7+teinteSoleil*max(soleil.y+.1,0.)*.7+nuit*vec3(.22,.15,.08),a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); m.renderOrder = 4; m.frustumCulled = false; monde.add(m); }

  /* ---- Heure ---- */
  let heure = -1; const c1 = new THREE.Color();
  function reglerHeure(h) {
    h = borne(h, HEURE_MIN, HEURE_MAX); if (Math.abs(h - heure) < 1e-3) return; heure = h;
    let i = 0; while (i < HEURES.length - 2 && HEURES[i + 1][0] < h) i++; const A = HEURES[i], Z = HEURES[i + 1], t = borne((h - A[0]) / (Z[0] - A[0])), n = (k) => mel(A[k], Z[k], t), c = (k, s) => s.copy(A[k]).lerp(Z[k], t);
    const az = (h - 13) * 0.262 * 0.92, el = Math.sin(borne((h - 6.05) / (20.2 - 6.05), -0.06, 1.06) * Math.PI) * 0.98, bas = el < 0.03;
    const e = bas ? 0.6 : Math.max(0.035, el); u.soleil.value.set(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).normalize();
    soleil.position.copy(soleil.target.position).addScaledVector(u.soleil.value, 560); c(1, soleil.color); soleil.intensity = n(2);
    if (bas) u.soleil.value.y = -0.2; c(3, u.zenith.value); c(4, u.horizon.value); c(5, u.halo.value); u.teinteSoleil.value.copy(soleil.color).multiplyScalar(soleil.intensity * 0.32); u.brume.value = monde.fog.density = n(6); monde.fog.color.copy(u.horizon.value);
    ambiance.color.copy(u.zenith.value).lerp(u.horizon.value, 0.45); ambiance.groundColor.copy(u.horizon.value).multiply(c1.set(0x6b6450)); ambiance.intensity = n(7) * 3.1; monde.exposition = n(8); u.nuit.value = n(9); matVitre.emissiveIntensity = n(9) * 1.6;
    soleil.shadow.needsUpdate = true; monde.sale = true;
  }
  // Reflet plan de la retenue
  const miroir = new THREE.PerspectiveCamera(), plan = new THREE.Plane(), haut = new V(0, 1, 0), coupe = new THREE.Vector4(), q4 = new THREE.Vector4(), pos = new V(), cap = new V(), quat = new THREE.Quaternion();
  function reflechir(cam) {
    cam.updateMatrixWorld(); pos.setFromMatrixPosition(cam.matrixWorld); if (pos.y < EAU + 0.5) return;
    cap.set(0, 0, -1).transformDirection(cam.matrixWorld).add(pos); miroir.position.set(pos.x, 2 * EAU - pos.y, pos.z); miroir.up.set(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(quat)); miroir.up.x *= -1; miroir.up.z *= -1;
    // le cadre réfléchi est retourné de haut en bas : on retourne aussi le décalage vertical de la projection
    miroir.lookAt(cap.x, 2 * EAU - cap.y, cap.z); miroir.near = 1; miroir.far = 6500; miroir.projectionMatrix.copy(cam.projectionMatrix); miroir.projectionMatrix.elements[9] *= -1; miroir.projectionMatrixInverse.copy(miroir.projectionMatrix).invert(); miroir.updateMatrixWorld();
    matReflet.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(miroir.projectionMatrix).multiply(miroir.matrixWorldInverse);
    // plan de coupe oblique : ce qui est sous l'eau ne se reflète pas, sans autre variante de programme
    { const P = miroir.projectionMatrix.elements; plan.set(haut, -EAU + 0.2).applyMatrix4(miroir.matrixWorldInverse); const c = coupe.set(plan.normal.x, plan.normal.y, plan.normal.z, plan.constant); c.multiplyScalar(2 / c.dot(q4.set((Math.sign(c.x) + P[8]) / P[0], (Math.sign(c.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]))); P[2] = c.x; P[6] = c.y; P[10] = c.z + 1; P[14] = c.w; }
    const avant = rendu.getRenderTarget(); lac.visible = false; rendu.setRenderTarget(cible); rendu.clear(); rendu.render(monde, miroir); rendu.setRenderTarget(avant); lac.visible = true;
  }
  soleil.shadow.autoUpdate = false;
  return { monde, u, porte, reglerHeure, reflechir, matHalo, suivre: (cam) => ciel.position.copy(cam.position), get heure() { return heure; }, detruire() { cible.dispose(); } };
}
