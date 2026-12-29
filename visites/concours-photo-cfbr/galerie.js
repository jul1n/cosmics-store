// Le dedans : la galerie de visite, courbe comme la voûte, et ses six postes le long du mur amont.
import { THREE, borne, mel, doux, entre, mat, fondre, boite, boiteDouce, cylindre, barre, enrichir, toile, texture, plaque, ecrit, POLICE } from "./outils.js";
import { creerTirage, creerTechnicien } from "./objets.js";
const V = THREE.Vector3;
export const RG = 70, L2 = 1.9, MUR = 2.75; // rayon de courbure, demi-largeur, hauteur des piédroits
/** Abscisse s le long de la galerie, u vers le mur de gauche, y en hauteur. */
export const lieu = (s, u, y, v = new V()) => { const a = s / RG, r = RG + u; return v.set(RG - r * Math.cos(a), y, -r * Math.sin(a)); };
export const cap = (s) => Math.PI / 2 - s / RG; // rotation qui tourne le dos au mur de gauche
export const POSTES = { depot: 11, controle: 21, copies: 32, signature: 42.5, jury: 54, accrochage: 63, fin: 87 };
let hTex = null;
const PAS = 4.5; // une lampe tous les 4,5 m

function tunnel(leger) {
  const s0 = -3, s1 = POSTES.fin, ns = leger ? 130 : 200;
  const P = []; // tour complet : sol gauche → droite, mur droit, voûte, mur gauche
  const sg = [[L2, 0], [0.4, 0], [-1.2, 0], [-1.2, 0], [-1.2, -0.16], [-1.2, -0.16], [-1.5, -0.16], [-1.5, -0.16], [-1.5, 0], [-1.5, 0], [-L2, 0]]; for (const q of sg) P.push(q);
  P.push([-L2, 0], [-L2, 0.7], [-L2, 1.4], [-L2, MUR]); for (let i = 1; i <= 18; i++) { const a = i / 18 * Math.PI; P.push([-L2 * Math.cos(a), MUR + L2 * Math.sin(a) * 0.62]); } P.push([L2, 1.4], [L2, 0.7], [L2, 0]);
  const pos = [], loc = [], idx = [], n = P.length;
  let tour = 0; const T = P.map((q, i) => (tour += i ? Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0));
  const v = new V(); for (let i = 0; i <= ns; i++) { const s = mel(s0, s1, i / ns); P.forEach((q, j) => { lieu(s, q[0], q[1], v); pos.push(v.x, v.y, v.z); loc.push(s, q[0], q[1], T[j]); }); }
  for (let i = 0; i < ns; i++) for (let j = 0; j < n - 1; j++) { const A = i * n + j, B = A + n; idx.push(A, B, A + 1, B, B + 1, A + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("loc", new THREE.Float32BufferAttribute(loc, 4)); g.setIndex(idx); g.computeVertexNormals();
  // vérifie que les faces regardent l'intérieur
  const no = g.attributes.normal, m = Math.floor(ns / 2) * n + 1; if (no.getY(m) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

export function creerGalerie(photos, { leger, titres }) {
  const monde = new THREE.Scene(); monde.background = new THREE.Color(0x0b0d0e); monde.fog = new THREE.Fog(0x0b0d0e, 12, 46); monde.exposition = 1.05;
  const u = { temps: { value: 0 }, jour: { value: 0 } };
  const matMur = enrichir(new THREE.MeshStandardMaterial({ roughness: 0.86 }), { uniforms: u,
    vPars: "attribute vec4 loc; varying vec4 vL;", vMain: "vL=loc;", fPars: "varying vec4 vL; uniform float temps,jour;",
    couleur: `float S=vL.x,U=vL.y,Y=vL.z,T=vL.w; bool bas=Y<.02; float sol=step(Y,.02);
      float n=fbm(vec3(S*.5,T*.5,1.)), g=fbm(vec3(S*7.,T*7.,2.)), g2=fbm(vec3(S*30.,T*30.,3.));
      float pl=floor(T/.16), bd=min(fract(T/.16),1.-fract(T/.16))*.16; float ton=hach(vec3(pl,floor(S/3.),3.));
      vec3 c=mix(vec3(.27,.28,.275),vec3(.43,.44,.43),n)*(.74+.5*g)*(.86+.26*g2);
      float veine=fbm(vec3(S*1.3,T*22.+ton*9.,pl)); if(sol<.5){ c*=.93+.11*ton; c*=.95+.1*veine; c*=1.-.26*(1.-smoothstep(.0015,.006,bd)); }
      float dS=min(fract(S/3.),1.-fract(S/3.))*3.; c*=1.-.6*(1.-smoothstep(.004,.011,dS));
      vec2 tr=vec2(abs(fract(S/3.)*3.-1.5)-.75, abs(fract((T-.35)/.96)*.96-.48)-.0); float bt=length(vec2(abs(tr.x)-.0,tr.y)); if(sol<.5) c*=1.-.72*(1.-smoothstep(.016,.021,bt));
      float cal=fbm(vec3(S*2.6,Y*.35,8.)); float jc=1.-smoothstep(.0,.35+.4*g,dS); c=mix(c,vec3(.74,.73,.68),(smoothstep(.60,.74,cal)*.55+jc*smoothstep(.42,.62,cal)*.7)*(1.-sol)*smoothstep(.2,1.2,Y));
      float hum=smoothstep(.75,.0,Y+n*.5-.2)*(1.-sol); c*=1.-.45*hum; if(bas) c*=.62+.35*smoothstep(.35,.65,n); if(Y<-.1) c=vec3(.03,.045,.045);
      diffuseColor.rgb=c;`,
    rugosite: `if(vL.z<.02) roughnessFactor=mix(.22,.8,smoothstep(.38,.58,fbm(vec3(vL.xy*1.1,4.)))); if(vL.z<-.1) roughnessFactor=.08;`,
    relief: `{ float pl=min(fract(vL.w/.16),1.-fract(vL.w/.16))*.16; float h=fbm(vec3(vL.x*9.,vL.w*9.,2.))*.012+smoothstep(0.,.006,pl)*.004*step(.02,vL.z); normal=bosse(-vViewPosition,normal,h); }`,
    eclat: `{ vec3 E=vec3(0.); vec3 Nl=vec3(0.); float th=vL.z>${MUR.toFixed(1)}?1.:0.; vec2 q=vL.yz; if(th>.5) Nl=normalize(vec3(0.,-q.x,${MUR.toFixed(1)}-q.y)); else if(vL.z>.02) Nl=vec3(0.,-sign(q.x),0.); else Nl=vec3(0.,0.,1.);
      float k0=floor(vL.x/${PAS.toFixed(1)}+.5); for(float k=-1.;k<=1.;k++){ vec3 d=vec3((k0+k)*${PAS.toFixed(1)}-vL.x,-.75-q.x,3.68-q.y); float r2=dot(d,d); E+=vec3(1.,.80,.56)*max(dot(Nl,d)/sqrt(r2)*.8+.2,0.)/(r2+.12); }
      float bout=smoothstep(26.,0.,${POSTES.fin.toFixed(1)}-vL.x); E+=vec3(.75,.88,1.)*bout*bout*2.6*jour; float ent=smoothstep(9.,-3.,vL.x); E+=vec3(.8,.9,1.)*ent*.9;
      totalEmissiveRadiance+=diffuseColor.rgb*E*(vL.z<-.1?.2:.95); }` });
  const mur = new THREE.Mesh(tunnel(leger), matMur); mur.receiveShadow = true; mur.frustumCulled = false; monde.add(mur);

  let main = null; // main courante, masquée quand la caméra recule derrière le mur de droite
  // Lampes hublot, chemin de câbles, garde-corps de cunette, plaques de plot
  { const fixe = [], feu = [], s1 = POSTES.fin, W = 0x4c5357;
    for (let k = 0; k * PAS < s1; k++) { const s = k * PAS, m = new THREE.Matrix4().compose(lieu(s, -0.75, 3.77), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, cap(s), 0)), new V(1, 1, 1)), i = mat(0, 0, 0, -0.42);
      fixe.push([cylindre(0.115, 0.125, 0.05, 24), m.clone().multiply(i).multiply(mat(0, 0.045, 0)), 0x7d8587]); feu.push([new THREE.SphereGeometry(0.095, 20, 10, 0, 7, Math.PI / 2, Math.PI / 2), m.clone().multiply(i).multiply(mat(0, 0.02, 0, 0, 0, 0, 1, 0.8, 1)), 0xffffff]);
      for (const r of [0, Math.PI / 2]) fixe.push([new THREE.TorusGeometry(0.1, 0.006, 6, 20, Math.PI), m.clone().multiply(i).multiply(mat(0, 0.02, 0, 0, r, Math.PI)), 0x5a6265]); }
    const suite = (uu, y, r, c, ds = 1.5) => { for (let s = -3; s < s1; s += ds) fixe.push([...barre(lieu(s, uu, y).toArray(), lieu(Math.min(s + ds + 0.01, s1), uu, y).toArray(), r, 6), c]); };
    suite(1.22, 3.58, 0.012, W); suite(1.46, 3.42, 0.012, W); suite(1.27, 3.57, 0.021, 0x1a1c1e); suite(1.335, 3.52, 0.016, 0x7a2b1c); suite(1.40, 3.48, 0.021, 0x202427); 
    for (let s = -2; s < s1; s += 1.5) { fixe.push([...barre(lieu(s, 1.2, 3.6).toArray(), lieu(s, 1.48, 3.41).toArray(), 0.01, 6), W]); }
    const mc = []; for (let s = -3; s < 61; s += 1.5) { for (const [y, r] of [[0.95, 0.018], [0.5, 0.012]]) mc.push([...barre(lieu(s, -1.78, y).toArray(), lieu(Math.min(s + 1.51, s1), -1.78, y).toArray(), r, 6), 0xb98a2a]); mc.push([...barre(lieu(s, -1.78, 0).toArray(), lieu(s, -1.78, 0.96).toArray(), 0.014, 6), 0xb98a2a]); }
    main = new THREE.Mesh(fondre(mc), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 })); main.frustumCulled = false; monde.add(main);
    const f = new THREE.Mesh(fondre(fixe), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 })); f.frustumCulled = false; monde.add(f);
    const l = new THREE.Mesh(fondre(feu), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.84, 0.6).multiplyScalar(3.2), fog: false })); l.frustumCulled = false; monde.add(l);
    for (let i = 1; i < 6; i++) { const s = i * 10 - 4.4, p = plaque(0.3, 0.16, (x, L, H) => { ecrit(x, `P ${i + 2}`, L / 2, 0.108, 0.085, { aligne: "center", gras: 700, encre: "#12406b" }); }, { res: 300 }); lieu(s, L2 - 0.01, 2.0, p.position); p.rotation.y = cap(s); monde.add(p); } }

  /* ---- Lumières : une rasante par poste, un appoint qui suit le visiteur ---- */
  monde.add(new THREE.HemisphereLight(0xdfe6ea, 0x57524a, 0.85));
  const spot = new THREE.SpotLight(0xfff0dc, 0, 11, 0.86, 0.8, 1.3); spot.castShadow = true; spot.shadow.mapSize.setScalar(leger ? 1024 : 2048); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.01; spot.shadow.camera.near = 0.4; spot.shadow.radius = 3; monde.add(spot, spot.target);
  const appoint = new THREE.PointLight(0xffe6c8, 6, 10, 1.5); monde.add(appoint);
  const centres = [POSTES.depot, POSTES.controle, POSTES.copies, POSTES.signature, POSTES.jury]; let sSpot = 0;
  function eclairer(s) {
    let c = centres[0]; for (const q of centres) if (Math.abs(q - s) < Math.abs(c - s)) c = q; const f = 1 - doux((Math.abs(c - s) - 2.4) / 2.4);
    if (c !== sSpot) { sSpot = c; lieu(c - 0.9, -1.25, 3.35, spot.position); lieu(c + 0.05, L2, 1.35, spot.target.position); }
    spot.intensity = 21 * f; lieu(s, -0.3, 2.9, appoint.position);
  }

  const poste = (s) => { const g = new THREE.Group(); lieu(s, L2, 0, g.position); g.rotation.y = cap(s); monde.add(g); return g; };
  const acier = (pieces, r = 0.42, me = 0.55) => { const m = new THREE.Mesh(fondre(pieces), enrichir(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: me }), { couleur: "diffuseColor.rgb*=.82+.32*fbm(vMonde*9.);" })); m.castShadow = m.receiveShadow = true; return m; };
  const BLEU = 0x2c4a60, GRIS = 0x6d7679, SOMBRE = 0x2b3236;
  const pose = (o, x, y, z = 0.03) => { o.position.set(x, y, z); return o; };

  /* ---- 1. Dépôt : cinq emplacements et une fiche ---- */
  const depot = poste(POSTES.depot), casiers = [];
  { const p = [], cadre = (x, y, l, h) => { p.push([boite(l + 0.08, 0.03, 0.07), mat(x, y - h / 2 - 0.02, 0.035), BLEU], [boite(l + 0.08, 0.02, 0.05), mat(x, y + h / 2 + 0.015, 0.025), BLEU], [boite(0.025, h + 0.05, 0.05), mat(x - l / 2 - 0.028, y, 0.025), BLEU], [boite(0.025, h + 0.05, 0.05), mat(x + l / 2 + 0.028, y, 0.025), BLEU], [boite(l, h, 0.012), mat(x, y, 0.006), SOMBRE]); };
    cadre(-0.48, 1.62, 1.05, 0.73); casiers.push({ x: -0.48, y: 1.62, e: 0.64 });
    for (let i = 0; i < 4; i++) { const x = 0.38 + (i % 2) * 0.54, y = 1.8 - Math.floor(i / 2) * 0.38; cadre(x, y, 0.47, 0.32); casiers.push({ x, y, e: 0.275 }); }
    depot.add(acier(p)); }
  const fiche = plaque(1.13, 0.42, (x, L, H, t = 0, texte = titres.fiche[0]) => {
    const champs = [["Titre de l’œuvre", texte[0]], ["Lieu de prise de vue", texte[1]], ["Note d’intention", texte[2]]]; let k = 0; const total = champs.reduce((a, c) => a + c[1].length, 0) * t;
    champs.forEach(([n, v], i) => { const y = 0.115 + i * 0.118; ecrit(x, n, 0.045, y, 0.034, { gras: 400, encre: "#47555f" }); x.fillStyle = "#c3cbc9"; x.fillRect(0.40, y + 0.012, L - 0.445, 0.0025); const vu = v.slice(0, Math.max(0, Math.round(total - k))); k += v.length; ecrit(x, vu, 0.405, y, 0.044, { gras: 600, max: L - 0.46 }); });
  }, { res: 1100 }); pose(fiche, -0.43, 0.96, 0.02); depot.add(fiche);
  const cinq = plaque(1.0, 0.18, (x, L) => { ecrit(x, "Jusqu’à 5 photos", L / 2, 0.112, 0.074, { aligne: "center", encre: "#12406b" }); }, { res: 900 }); pose(cinq, 0.65, 1.08, 0.02); depot.add(cinq);

  /* ---- 2. Contrôle : la règle à pixels ---- */
  const controle = poste(POSTES.controle), M = 1.8 / 6000, X0 = -0.95; // mètres par pixel, origine
  { const p = [[boite(2.12, 0.05, 0.12), mat(0.02, 0.93, 0.06), BLEU], [boite(0.03, 1.36, 0.05), mat(X0 - 0.02, 1.58, 0.03), BLEU], [boite(2.1, 0.02, 0.03), mat(0.03, 2.27, 0.02), GRIS]]; for (const x of [-0.9, 0.95]) p.push([boite(0.05, 0.93, 0.05), mat(x, 0.465, 0.06), SOMBRE]);
    controle.add(acier(p)); }
  const regle = plaque(2.0, 0.17, (x, L, H) => { for (let i = 0; i <= 60; i++) { const X = 0.03 + i * 100 * M, h = i % 10 ? i % 5 ? 0.02 : 0.034 : 0.05; x.fillStyle = "#14283a"; x.fillRect(X - 0.0012, 0, 0.0024, h); if (i % 10 === 0) ecrit(x, String(i / 10 * 1000).replace(/(\d)(\d{3})$/, "$1 $2"), X, 0.105, 0.046, { aligne: i === 60 ? "right" : i ? "center" : "left" }); }
    for (const [px, t, c] of [[3000, "alerte en dessous", "#b34700"], [4960, "conseillé", "#0b6b43"]]) { const X = 0.03 + px * M; x.fillStyle = c; x.fillRect(X - 0.004, 0, 0.008, 0.075); ecrit(x, t, X + (px > 4000 ? -0.02 : 0), 0.152, 0.036, { aligne: "center", encre: c }); } }, { filet: null, vis: false, res: 1000 }); regle.scale.set(1, 1, 1); pose(regle, X0 + 0.97, 0.82, 0.085); controle.add(regle);
  const repere = new THREE.Mesh(fondre([[boite(0.006, 1.32, 0.004), mat(X0 + 3000 * M, 1.6, 0.012), 0xe06a10], [boite(0.006, 1.32, 0.004), mat(X0 + 4960 * M, 1.6, 0.012), 0x1f9a63]]), new THREE.MeshBasicMaterial({ vertexColors: true })); controle.add(repere);
  const pied = new THREE.Group(); { const m = acier([[boite(0.022, 1.42, 0.03), mat(0.011, 1.62, 0.075), 0xb9bfc1], [boite(0.12, 0.07, 0.06), mat(0.04, 0.985, 0.08), 0x3a4348], [cylindre(0.02, 0.02, 0.03, 18), mat(0.06, 0.985, 0.12, Math.PI / 2), 0xb9bfc1]], 0.3, 0.8); pied.add(m); } controle.add(pied);
  const voyants = [];
  const voyant = (g, x, y, nom, l = 0.5) => { const p = plaque(l, 0.115, (c, L) => ecrit(c, nom, 0.115, 0.076, 0.05, { max: L - 0.14 }), { res: 520, vis: false }); pose(p, x, y, 0.02); g.add(p); const verre = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 10, 0, 7, 0, Math.PI / 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x20302a, roughness: 0.2, emissive: 0x000000 })); pose(verre, x - l / 2 + 0.06, y, 0.028); g.add(verre); return (t, c = 0x2fd38a) => { verre.material.emissive.setHex(c).multiplyScalar(t * 1.6); verre.material.color.setHex(0x26312d).lerp(new THREE.Color(c), t * 0.5); }; };
  voyants.push(voyant(controle, -0.68, 2.58, "Format", 0.54), voyant(controle, -0.1, 2.58, "Poids", 0.54), voyant(controle, 0.56, 2.58, "Définition", 0.66));
  const mesure = plaque(0.62, 0.15, (x, L, H, t = "6 000 × 4 000 px", c = "#14283a") => ecrit(x, t, L / 2, 0.095, 0.062, { aligne: "center", encre: c, max: L - 0.05 }), { res: 700 }); controle.add(mesure);

  /* ---- 3. Copies : même échelle, l'original au tiroir ---- */
  const copies = poste(POSTES.copies), E = 1.02 / 6000;
  const xo = -0.55, xg = 0.42, xv = 0.92;
  { const p = [[boite(2.25, 0.025, 0.06), mat(0.0, 1.2, 0.03), BLEU]]; // meuble à plans
    p.push([boite(1.3, 0.035, 0.88), mat(xo, 0.88, 0.45), 0x4a5a5e], [boite(1.26, 0.1, 0.82), mat(xo, 0.05, 0.42), SOMBRE], [boite(0.03, 0.8, 0.84), mat(xo - 0.62, 0.48, 0.43), 0x55676c], [boite(0.03, 0.8, 0.84), mat(xo + 0.62, 0.48, 0.43), 0x55676c], [boite(1.24, 0.8, 0.02), mat(xo, 0.48, 0.02), SOMBRE]);
    for (let i = 1; i < 5; i++) { const y = 0.79 - i * 0.155; p.push([boite(1.2, 0.143, 0.03), mat(xo, y, 0.845), 0x6b7f84], [boite(0.2, 0.012, 0.025), mat(xo, y + 0.01, 0.87), 0xc3c8c8], [boite(0.16, 0.045, 0.006), mat(xo - 0.42, y + 0.01, 0.862), 0xe6e8e2]); } copies.add(acier(p)); }
  const tiroir = new THREE.Group(); tiroir.add(acier([[boite(1.2, 0.143, 0.03), mat(0, 0, 0.415), 0x7c9298], [boite(0.2, 0.012, 0.025), mat(0, 0.01, 0.44), 0xc3c8c8], [boite(1.18, 0.012, 0.82), mat(0, -0.06, 0), 0x3d494d], [boite(0.015, 0.1, 0.82), mat(-0.59, -0.02, 0), 0x4a5a5e], [boite(0.015, 0.1, 0.82), mat(0.59, -0.02, 0), 0x4a5a5e]])); tiroir.position.set(xo, 0.79, 0.43); copies.add(tiroir);
  { const t = plaque(0.3, 0.075, (x, L) => ecrit(x, "Originaux", L / 2, 0.052, 0.05, { aligne: "center" }), { res: 500, vis: false, filet: null }); pose(t, 0.42, 0.012, 0.433); tiroir.add(t); }
  const cartels = [[xo, "Original intact", "tel qu’il a été envoyé", 0.9], [xg, "Affichage", "3 840 px", 0.56], [xv, "Vignette", "400 px", 0.34]].map(([x, a, b, l]) => { const c = plaque(l, 0.17, (t, L) => { ecrit(t, a, L / 2, 0.078, 0.056, { aligne: "center" }); ecrit(t, b, L / 2, 0.138, 0.046, { gras: 400, aligne: "center", encre: "#47555f" }); }, { res: 900, vis: false }); pose(c, x, 1.08, 0.02); copies.add(c); return c; });
  const original = creerTirage(photos[0].tex), vignette = creerTirage(photos[0].tex); copies.add(original, vignette);

  /* ---- 4. Signature : enveloppe, récépissé, tableau de suivi ---- */
  const signature = poste(POSTES.signature);
  signature.add(acier([[boite(1.0, 0.04, 0.5), mat(-0.52, 0.86, 0.25), 0x55676c], [boite(1.0, 0.1, 0.03), mat(-0.52, 0.8, 0.49), BLEU], [boite(0.05, 0.84, 0.05), mat(-0.97, 0.42, 0.45), SOMBRE], [boite(0.05, 0.84, 0.05), mat(-0.07, 0.42, 0.45), SOMBRE], [boiteDouce(1.0, 1.16, 0.09, 0.03, 0.012), mat(0.58, 1.55, 0.045), 0x4d6166], [boite(0.05, 0.9, 0.05), mat(0.58, 2.55, 0.03), GRIS]]));
  { const t = plaque(0.86, 0.13, (x, L) => ecrit(x, "Suivi du dossier", L / 2, 0.088, 0.066, { aligne: "center", encre: "#12406b" }), { res: 800 }); pose(t, 0.58, 2.0, 0.095); signature.add(t); }
  const suivi = ["Soumis", "Règlement signé", "Validé par le jury", "Notation en cours"].map((n, i) => { const g = new THREE.Group(); g.position.z = 0.075; signature.add(g); return voyant(g, 0.58, 1.8 - i * 0.18, n, 0.86); });
  const [cr, xr] = toile(720, 1000), texR = texture(cr);
  function peindreRecu(signe, img) {
    const x = xr; x.fillStyle = "#fbfbf8"; x.fillRect(0, 0, 720, 1000); ecrit(x, "Dossier de participation", 50, 92, 46, { gras: 700, encre: "#12406b" }); x.fillStyle = "#e07b12"; x.fillRect(50, 116, 620, 5);
    const ligne = (y, l, c = "#c9cfcd") => { x.fillStyle = c; x.fillRect(50, y, l, 9); }; ecrit(x, "Autorisations", 50, 176, 32); [0, 1, 2, 3].forEach((i) => ligne(204 + i * 26, 620 - (i % 3) * 70)); ecrit(x, "Miniatures des photos", 50, 366, 32);
    for (let i = 0; i < 5; i++) { x.fillStyle = "#dfe3e0"; x.fillRect(50 + i * 126, 392, 114, 76); const m = img?.[i]; if (m) x.drawImage(m, 50 + i * 126, 392, 114, 76); }
    ecrit(x, "Règlement du concours", 50, 540, 32); for (let i = 0; i < 6; i++) ligne(566 + i * 26, 620 - ((i * 53) % 170)); ecrit(x, "Signature de l’auteur", 50, 792, 32);
    if (signe > 0) { x.save(); x.translate(478, 868); x.rotate(-0.12); x.globalAlpha = signe; x.strokeStyle = "#0b6b43"; x.lineWidth = 7; x.strokeRect(-178, -62, 356, 124); ecrit(x, "Signé", 0, 4, 74, { gras: 700, aligne: "center", encre: "#0b6b43" }); ecrit(x, "par voie électronique", 0, 42, 31, { aligne: "center", encre: "#0b6b43" }); x.restore(); }
    texR.needsUpdate = true;
  }
  peindreRecu(0);
  const recu = new THREE.Group(); { const p = new THREE.Mesh(boite(0.6, 0.833, 0.005), new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.7 })), f = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.833), new THREE.MeshStandardMaterial({ map: texR, roughness: 0.7 })); f.position.z = 0.0035; p.castShadow = true; f.receiveShadow = true; recu.add(p, f); } signature.add(recu);
  const enveloppe = new THREE.Group(), rabat = new THREE.Group(); { const K = new THREE.MeshStandardMaterial({ color: 0xd9d3c2, roughness: 0.8, side: THREE.DoubleSide }), K2 = new THREE.MeshStandardMaterial({ color: 0xc9c2ae, roughness: 0.8, side: THREE.DoubleSide }); const L = 0.72, h = 0.46; const dos = new THREE.Mesh(boite(L, h, 0.004), K2); dos.position.z = -0.012; const tri = (pts) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return g; };
    const av = new THREE.Mesh(tri([[-L / 2, -h / 2, 0.012], [L / 2, -h / 2, 0.012], [0, 0.03, 0.016], [-L / 2, h / 2, 0.01], [-L / 2, -h / 2, 0.01], [0.01, -0.0, 0.013], [L / 2, h / 2, 0.01], [-0.01, 0, 0.013], [L / 2, -h / 2, 0.01]]), K); const ra = new THREE.Mesh(tri([[-L / 2, 0, 0], [0, -h * 0.56, 0.004], [L / 2, 0, 0]]), K2); rabat.position.set(0, h / 2, 0.018); rabat.add(ra); dos.castShadow = av.castShadow = true; enveloppe.add(dos, av, rabat); } signature.add(enveloppe);

  /* ---- 5. Jury : cinq tirages au câble, deux jauges, des points ---- */
  const jury = poste(POSTES.jury), pendus = [], ECART = 0.54;
  { const p = [[...barre([-1.62, 2.2, 0.3], [1.62, 2.2, 0.3], 0.006, 8), 0xc0c5c6]]; for (const s of [-1, 1]) p.push([...barre([s * 1.6, 2.2, 0.3], [s * 1.6, 2.2, 0], 0.014), GRIS], [boite(0.1, 0.16, 0.03), mat(s * 1.6, 2.2, 0.015), GRIS]); p.push([boite(2.75, 0.03, 0.05), mat(0, 1.22, 0.285), BLEU], [boite(0.05, 0.05, 0.3), mat(-1.2, 1.22, 0.14), GRIS], [boite(0.05, 0.05, 0.3), mat(1.2, 1.22, 0.14), GRIS]); jury.add(acier(p)); }
  const points = [];
  for (let i = 0; i < 5; i++) { const x = (i - 2) * ECART, q = plaque(0.46, 0.17, (c, L, H, t = 0) => { ecrit(c, `${100 - i}`, 0.05, 0.12, 0.1, { gras: 700, encre: t ? "#12406b" : "#c5ccca" }); ecrit(c, "points", 0.245, 0.118, 0.055, { gras: 400, encre: t ? "#14283a" : "#c5ccca" }); }, { res: 560, vis: false }); pose(q, x, 1.335, 0.29); jury.add(q); points.push(q); }
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(), t = creerTirage(photos[0].tex), pince = acier([[boite(0.02, 0.055, 0.02), mat(-0.13, 0.35, 0), 0xc9a23a], [boite(0.02, 0.055, 0.02), mat(0.13, 0.35, 0), 0xc9a23a]], 0.4, 0.3); t.scale.setScalar(0.31); t.position.y = 0.16; g.add(t, pince);
    const j = plaque(0.46, 0.25, (c, L, H, a = 0, b = 0) => { [["Esthétisme", a], ["Thème", b]].forEach(([n, v], k) => { const y = 0.07 + k * 0.072; ecrit(c, n, 0.02, y, 0.042, { gras: 600, encre: "#33424d" }); c.fillStyle = "#c4ccc8"; c.fillRect(0.235, y - 0.026, 0.13, 0.026); c.fillStyle = k ? "#1f5f88" : "#c9640a"; c.fillRect(0.235, y - 0.026, 0.13 * v / 10, 0.026); ecrit(c, v ? v.toFixed(1).replace(".", ",") : "–", L - 0.02, y, 0.042, { aligne: "right" }); }); ecrit(c, "Total", 0.02, 0.22, 0.044); ecrit(c, a + b ? (a + b).toFixed(1).replace(".", ",") + " / 20" : "–", L - 0.02, 0.22, 0.05, { gras: 700, aligne: "right", encre: "#12406b" }); }, { res: 620, vis: false }); j.position.set(0, -0.16, 0); g.add(j); g.tirage = t; g.jauge = j; g.position.set((i - 2) * ECART, 1.8, 0.3); jury.add(g); pendus.push(g); }
  const bac = new THREE.Group(); bac.add(acier([[boite(0.62, 0.02, 0.36), mat(0, 0, 0), 0x3f4d52], [boite(0.62, 0.14, 0.015), mat(0, 0.06, 0.18), 0x55676c], [boite(0.62, 0.3, 0.015), mat(0, 0.14, -0.18), 0x4a5a5e], [boite(0.015, 0.14, 0.36), mat(-0.31, 0.06, 0), 0x55676c], [boite(0.015, 0.14, 0.36), mat(0.31, 0.06, 0), 0x55676c], [boite(0.05, 0.42, 0.05), mat(0, -0.21, 0), SOMBRE]])); { const e = plaque(0.5, 0.11, (x, L) => ecrit(x, "Second avis", L / 2, 0.076, 0.066, { aligne: "center", encre: "#a24400" }), { res: 640, vis: false, filet: null }); pose(e, 0, 0.06, 0.19); bac.add(e); } bac.position.set(0.9, 0.5, 0.42); jury.add(bac);
  const ecarte = creerTirage(photos[0].tex); ecarte.scale.setScalar(0.31); jury.add(ecarte);

  /* ---- 6. Accrochage : cadres des deux côtés ---- */
  const cadres = [], gC = fondre([[boite(1.98, 0.05, 0.05), mat(0, 0.72, 0.025), 0x1a1c1d], [boite(1.98, 0.05, 0.05), mat(0, -0.72, 0.025), 0x1a1c1d], [boite(0.05, 1.39, 0.05), mat(-0.965, 0, 0.025), 0x1a1c1d], [boite(0.05, 1.39, 0.05), mat(0.965, 0, 0.025), 0x1a1c1d], [boite(1.9, 1.4, 0.012), mat(0, 0, 0.006), 0xe9e8e2], [boite(0.62, 0.035, 0.05), mat(0, 0.93, 0.3), 0x2a2d2f], [...barre([0, 0.75, 0.02], [0, 0.93, 0.28], 0.009), 0x2a2d2f]]);
  const matC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 1 }); matC.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance*=diffuseColor.rgb*.42;"); };
  for (let i = 0; i < 12; i++) { const gauche = i % 2 === 0, s = POSTES.accrochage + 1.6 + Math.floor(i / 2) * 2.95 + (gauche ? 0 : 1.2), g = new THREE.Group(); lieu(s, gauche ? L2 - 0.025 : -L2 + 0.025, 1.68, g.position); g.rotation.y = cap(s) + (gauche ? 0 : Math.PI); g.add(new THREE.Mesh(gC, matC)); const im = creerTirage(photos[i % photos.length].tex, false); im.papier.visible = false; im.scale.setScalar(0.98); im.position.z = 0.016; g.add(im);
    const lum = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: null, color: 0xffd9a6, opacity: 0.2 })); lum.material.map = halo(); lum.position.set(0, 0.25, 0.002); g.add(lum);
    const ti = plaque(0.62, 0.13, (x, L, H, t = "") => ecrit(x, t, L / 2, 0.084, 0.055, { aligne: "center", max: L - 0.05 }), { res: 620, vis: false }); ti.position.set(0, -0.86, 0.01); { const f = ti.children[1].material; f.emissive.set(0xffffff); f.emissiveMap = f.map; f.emissiveIntensity = 0.4; } g.add(ti); g.im = im; g.titre = ti; g.s = s; g.gauche = gauche; monde.add(g); cadres.push(g); }
  // Au bout, le jour
  const jour = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), null); jour.material = creerTirage(photos[0].tex).image.material; jour.material.userData.eclat.value = 1.7; lieu(POSTES.fin + 2.6, 0, 2.1, jour.position); jour.rotation.y = cap(POSTES.fin + 2.6) - Math.PI / 2; monde.add(jour); u.jour.value = 1;
  // Une technicienne, pour la catégorie « Femmes & Hommes de l'Art » : visible seulement dans la photo
  const equipe = new THREE.Group(); { const a = creerTechnicien({ bras: 0.72, penche: 0.12 }), b = creerTechnicien({ casque: 0xd8a51e, bras: 0.3, penche: 0.02 }); lieu(27.0, 1.25, 0, a.position); a.rotation.y = cap(27) + Math.PI - 0.3; lieu(28.3, 0.35, 0, b.position); b.rotation.y = cap(28.3) + Math.PI + 0.9; b.scale.setScalar(1.04); equipe.add(a, b); } equipe.visible = false; monde.add(equipe);

  function halo() { if (hTex) return hTex; const [c, x] = toile(128, 128), g = x.createRadialGradient(64, 40, 4, 64, 60, 62); g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#666"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return hTex = texture(c); }
  return { monde, u, eclairer, spot, main, depot: { g: depot, casiers, fiche }, controle: { g: controle, pied, voyants, mesure, M, X0 }, copies: { g: copies, tiroir, original, vignette, cartels, E, xo, xg, xv }, signature: { g: signature, recu, enveloppe, rabat, suivi, peindreRecu }, jury: { g: jury, pendus, points, bac, ecarte, ECART }, cadres, jour, equipe };
}
