// La maquette du village inventé. Une seule position P (0 à 8) commande tout : lumière, caméra, maisons, parcelle, colonnes.
// Rien ne tourne en boucle : une image n'est calculée que si P, un réglage ou la taille change.
import { amenagerJardin, batirLieux, batirMaison, creerFormes } from "./formes.js";
import { ANNONCE, borner, budget, distCourbe, doux, eclat, LIEUX, RAIL, RIVIERE } from "./village.js";

const CHAMP = 30, EURO_M = 1 / 58; // hauteur d'une colonne : 1 m pour 58 €/m²
const mel = (a, b, k) => a + (b - a) * k;
const cloche = (a, b, c, d, x) => doux(a, b, x) * (1 - doux(c, d, x));

export function creerScene(THREE, { canvas, etiquettes, village, police, surPerte }) {
  const { parcelles, visee, sosies, ventes } = village, { Masse } = creerFormes(THREE), boite = canvas.parentElement;
  const petit = Math.min(innerWidth, innerHeight) < 600;
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  rendu.toneMapping = THREE.NeutralToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(CHAMP, 1, 2, 3200); monde.add(camera);
  monde.fog = new THREE.Fog(0x22344f, 500, 1700);
  let graine = 41; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const CX = visee.m.x, CZ = visee.m.z;

  /* ---------- État de chaque maison, lu par les ombrages : r = lumière, g = hauteur ---------- */
  const donnees = new Float32Array(1024 * 4).fill(0), tMaison = new THREE.DataTexture(donnees, 1024, 1, THREE.RGBAFormat, THREE.FloatType); donnees[1022 * 4] = 0.55;
  const U = { tMaison: { value: tMaison }, uPlan: { value: 0 }, uPlanR: { value: 0 }, uCentre: { value: new THREE.Vector2(CX, CZ) }, uTri: { value: 0 }, uNuit: { value: 0 }, uGros: { value: 0 }, uLampe: { value: 1 }, uNiveau: { value: -1 }, uGrad: { value: 500 * EURO_M } };
  const ENTETE = `uniform sampler2D tMaison; uniform float uPlan, uPlanR, uTri, uNuit, uLampe, uNiveau, uGrad; uniform vec2 uCentre;`;
  function brancher(mat, { sommet = "", couleur = "", lueur = "", cle, plan = "uPlan" }) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${ENTETE}\n#ifndef SANS_INFO\nattribute vec2 aInfo; attribute float aRang;\n#endif\nvarying float vLum, vGenre, vRang; varying vec3 vMonde;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifndef SANS_INFO\n vec4 inf=texelFetch(tMaison, ivec2(int(aInfo.x+.5),0),0); transformed.y+=inf.g; vLum=inf.r; vGenre=aInfo.y; vRang=aRang;\n#endif\n${sommet}`)
        .replace("#include <project_vertex>", `#include <project_vertex>\n vec4 mm=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n mm=instanceMatrix*mm;\n#endif\n vMonde=(modelMatrix*mm).xyz;`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${ENTETE}\nvarying float vLum, vGenre, vRang; varying vec3 vMonde;\nfloat auPlan(){ return ${plan}*smoothstep(uPlanR, uPlanR-40., distance(vMonde.xz,uCentre)); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${couleur}\n diffuseColor.rgb=mix(diffuseColor.rgb, dot(diffuseColor.rgb,vec3(.32,.56,.12))*vec3(.80,.90,1.06), uNuit*.7);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${lueur}`);
    };
    mat.customProgramCacheKey = () => cle; return mat;
  }
  const HABIT = {
    cle: "bati", couleur: `
      if(vGenre>.5&&vGenre<1.5){ float r=vRang*2.7, w=fwidth(r); diffuseColor.rgb*=mix(1.,.74+.36*smoothstep(0.,.45,fract(r)),clamp(1.2-w*1.6,0.,1.)); }
      if(vGenre>.5&&vGenre<2.5) diffuseColor.rgb*=mix(1.,mix(.55,1.1,clamp(vLum,0.,1.)),uTri);
      vec3 pl = vGenre<.5?vec3(.74,.77,.79): vGenre<1.5?vec3(.98,.63,.23): vGenre<2.5?vec3(1.,.80,.48): vGenre<3.5?vec3(1.,1.,1.): vGenre<4.5?vec3(.80,.84,.87): vGenre<5.5?vec3(.68,.80,.68): vGenre<6.5?vec3(.45,.74,.88):diffuseColor.rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,pl,auPlan()*(vGenre>.5&&vGenre<2.5?.86:.95));`,
  };
  const matBati = brancher(new THREE.MeshLambertMaterial({ vertexColors: true }), HABIT), matVif = brancher(new THREE.MeshLambertMaterial({ vertexColors: true }), { ...HABIT, cle: "vif", plan: "0." }); // le logement garde ses couleurs sur le plan
  const ombreBati = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  ombreBati.onBeforeCompile = (s) => { s.uniforms.tMaison = U.tMaison; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform sampler2D tMaison; attribute vec2 aInfo;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y+=texelFetch(tMaison, ivec2(int(aInfo.x+.5),0),0).g;"); };
  const matVitre = brancher(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    cle: "vitre", couleur: "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.22),auPlan()*.6);",
    lueur: "float grain=.72+.5*fract(sin(dot(floor(vMonde.xz*.45)+floor(vMonde.y*.4),vec2(12.99,78.23)))*43758.5); totalEmissiveRadiance+=vec3(1.,.60,.22)*pow(vLum,1.4)*uLampe*2.3*grain;",
  });
  const maille = (S, mat, ombre = true) => { const m = new THREE.Mesh(S.geometrie(), mat); m.castShadow = ombre; m.receiveShadow = true; m.frustumCulled = false; if (mat === matBati || mat === matVif) m.customDepthMaterial = ombreBati; return m; };

  /* ---------- Terrain ---------- */
  const haut = (x, z) => {
    const r = Math.hypot(x * 0.82, z), k = doux(540, 1250, r); if (!k) return 0;
    return k * doux(30, 230, Math.abs(z - 238)) * doux(20, 200, Math.abs(z + 440)) * (46 + 34 * Math.sin(x * 0.0052 + 1.3) * Math.cos(z * 0.0061) + 16 * Math.sin(x * 0.013 + z * 0.009));
  };
  {
    const N = petit ? 90 : 130, g = new THREE.PlaneGeometry(4200, 4200, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, haut(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const mat = brancher(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
      cle: "sol", couleur: `
        vec2 q=vMonde.xz; q=mat2(.93,.37,-.37,.93)*q; q+=vec2(18.*sin(q.y*.011),15.*sin(q.x*.013)); vec2 c=q/vec2(118.,74.); float ry=fract(sin(floor(c.y)*91.7)*4375.5); c.x=c.x*(.62+.8*ry)+ry*7.; vec2 k=floor(c), f=fract(c);
        float h=fract(sin(dot(k,vec2(127.1,311.7)))*43758.5453), loin=length(vMonde.xz*vec2(.86,1.));
        vec3 champ = h<.22?vec3(.55,.45,.20): h<.42?vec3(.22,.32,.10): h<.6?vec3(.30,.40,.14): h<.74?vec3(.34,.24,.14): h<.88?vec3(.40,.44,.17):vec3(.18,.28,.09);
        float s=(h<.5?q.x:q.y)*.55, w=fwidth(s); champ*=1.+.10*sin(s*6.283)*clamp(1.-w*2.,0.,1.);
        vec2 b=min(f,1.-f)*vec2(118./(.62+.8*ry),74.); champ=mix(vec3(.13,.21,.07),champ,smoothstep(.6,2.2,min(b.x,b.y)));
        vec3 pre=vec3(.26,.35,.175)*(1.+.12*sin(vMonde.x*.09)*sin(vMonde.z*.07));
        diffuseColor.rgb=mix(pre,champ,smoothstep(300.,360.,loin+30.*sin(vMonde.x*.02)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.90,.94,.95),auPlan()*.97);`,
    });
    mat.defines = { SANS_INFO: "" }; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; monde.add(m);
  }

  /* ---------- Village ---------- */
  const S = new Masse(), V = new Masse(), arbres = [];
  S.genre = 6; S.ruban(RIVIERE.pts, RIVIERE.l + 7, 0.03, "#6f7f4c"); S.ruban(RIVIERE.pts, RIVIERE.l, 0.06, "#4d8597");
  S.genre = 4; for (const r of village.rues) S.ruban(r.pts, r.l + 2.8, 0.09, "#aaa498");
  for (const r of village.rues) S.ruban(r.pts, r.l, 0.13, "#74777b");
  S.genre = 4; for (const r of village.rues) if (r.l > 5) for (let i = 4; i < r.pts.length - 4; i += 3) if (!village.rues.some((o) => o !== r && distCourbe(r.pts[i], o.pts) < o.l / 2 + 3)) S.ruban([r.pts[i], r.pts[i + 1]], 0.16, 0.16, "#dddcd6");
  { // Pont, voie ferrée et train
    S.genre = 2; const z = 222; S.boite(-3.2, 0, z, 8.4, 0.75, 25, "#b9ad97", "#74777b"); for (const s of [-1, 1]) S.boite(-3.2 + s * 4.3, 0, z, 0.6, 1.8, 26, "#cbbfa8");
    S.genre = 4; S.ruban(RAIL.pts, 6.4, 0.1, "#8b8378"); S.ruban(RAIL.pts, 4.2, 0.3, "#978f83"); S.genre = 0; for (let i = 1; i < RAIL.pts.length - 1; i++) { const a = RAIL.pts[i], b = RAIL.pts[i + 1], ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); if (Math.abs(a[0]) < 620) for (let k = 0; k < 8; k++) { S.placer(mel(a[0], b[0], k / 8), mel(a[1], b[1], k / 8), ang); S.boite(0, 0.3, 0, 0.32, 0.08, 2.5, "#5d5147"); } if (i % 5 === 0) { S.placer(a[0], a[1], ang); S.boite(0, 0, -3.4, 0.28, 7.4, 0.28, "#7c8a90"); S.boite(0, 6.6, -1.7, 0.16, 0.16, 3.4, "#7c8a90"); } }
    S.placer(0, 0, 0); for (const s of [-1, 1]) S.ruban(RAIL.pts.map((p, i) => { const a = RAIL.pts[Math.max(0, i - 1)], b = RAIL.pts[Math.min(RAIL.pts.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / n) * 0.72 * s, p[1] + ((b[0] - a[0]) / n) * 0.72 * s]; }), 0.14, 0.44, "#d5d8da");
  }
  batirLieux(S, V, LIEUX);
  const B = new Masse(), BV = new Masse(), arbresB = []; // la parcelle de l'annonce, à part : elle se soulève
  for (const p of parcelles) if (p === visee) { batirMaison(B, BV, p, true); amenagerJardin(B, p, alea, arbresB, true); } else { batirMaison(S, V, p, false); amenagerJardin(S, p, alea, arbres, false); }
  const bati = maille(S, matBati), vitres = maille(V, matVitre, false); monde.add(bati, vitres);

  /* ---------- Arbres ---------- */
  const FEUILLES = { cle: "arbre", couleur: "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.74,.66)*(.55+.75*dot(diffuseColor.rgb,vec3(.5,1.2,.4))),auPlan()*.9);" };
  const [matArbre, matArbreVif] = [FEUILLES, { ...FEUILLES, cle: "arbre-vif", plan: "0." }].map((o) => { const m = brancher(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), o); m.defines = { SANS_INFO: "" }; return m; });
  function geoArbre(boules, detail, tronc) {
    const pos = [], col = [], c = new THREE.Color();
    for (const [x, y, z, r, aplati] of boules) {
      const g = new THREE.IcosahedronGeometry(r, detail), p = (g.index ? g.toNonIndexed() : g).attributes.position;
      for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), d = p.getZ(i), k = 1 + 0.13 * Math.sin(a * 5.1 + y * 3) * Math.cos(d * 4.3 + b * 3.7); const yy = y + b * k * aplati; pos.push(x + a * k, yy, z + d * k); c.setHSL(0.245, 0.36, 0.19 + 0.13 * yy); col.push(c.r, c.g, c.b); }
    }
    if (tronc) { const g = new THREE.CylinderGeometry(0.05, 0.08, 0.6, 5, 1, true).toNonIndexed().attributes.position; for (let i = 0; i < g.count; i++) { pos.push(g.getX(i), g.getY(i) + 0.25, g.getZ(i)); col.push(0.16, 0.1, 0.06); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }
  const FEUILLU = geoArbre([[0, 0.92, 0, 0.5, 0.95], [0.3, 0.72, 0.16, 0.34, 0.9], [-0.27, 0.78, -0.12, 0.36, 0.9], [0.02, 0.68, -0.3, 0.3, 0.9]], 1, true), SIMPLE = geoArbre([[0, 0.78, 0, 0.52, 1.1]], 1, true), PEUPLIER = geoArbre([[0, 1.25, 0, 0.36, 2.9]], 1, true);
  const objet = new THREE.Object3D(), couleur = new THREE.Color();
  function planter(liste, geo, parent, ombre = true, mat = matArbre) {
    if (!liste.length) return; const m = new THREE.InstancedMesh(geo, mat, liste.length); m.castShadow = ombre; m.receiveShadow = false; m.frustumCulled = false;
    liste.forEach(([x, z, s, t], i) => { objet.position.set(x, haut(x, z), z); objet.rotation.set(0, t * 6.28, 0); objet.scale.set(s, s * (0.9 + ((t * 7) % 1) * 0.35), s); objet.updateMatrix(); m.setMatrixAt(i, objet.matrix); m.setColorAt(i, couleur.setHSL(0.2 + t * 0.09, 0.15, 0.82 + ((t * 13) % 1) * 0.35)); });
    parent.add(m);
  }
  {
    const occupe = (x, z, d) => village.rues.some((r) => distCourbe([x, z], r.pts) < r.l / 2 + d) || parcelles.some((p) => Math.hypot(p.c[0] - x, p.c[1] - z) < 20) || Object.values(LIEUX).some((l) => Math.abs(l.x - x) < l.r[0] + 3 && Math.abs(l.z - z) < l.r[1] + 3);
    const loin = [], peup = [], dens = petit ? 0.5 : 1;
    for (let i = 0; i < 260 * dens; i++) { const x = (alea() - 0.5) * 640, z = (alea() - 0.5) * 560 - 60; if (!occupe(x, z, 4) && distCourbe([x, z], RAIL.pts) > 10 && distCourbe([x, z], RIVIERE.pts) > 16) arbres.push([x, z, 4.5 + alea() * 3.5, alea()]); }
    for (let i = 2; i < RIVIERE.pts.length - 2; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) if (alea() < 0.6 * dens) { const a = RIVIERE.pts[i], x = a[0] + (alea() - 0.5) * 9, z = a[1] + s * (13 + alea() * 9); if (!occupe(x, z, 5)) (alea() < 0.3 ? peup : Math.abs(x) < 420 ? arbres : loin).push([x, z, 5 + alea() * 4, alea()]); }
    for (let b = 0; b < 46 * dens; b++) { const a = alea() * 6.283, r = 520 + alea() * 760, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, n = 8 + alea() * 26, e = 24 + alea() * 46; for (let i = 0; i < n; i++) { const x = x0 + (alea() + alea() - 1) * e, z = z0 + (alea() + alea() - 1) * e * 0.7; if (distCourbe([x, z], RAIL.pts) > 12 && distCourbe([x, z], RIVIERE.pts) > 14 && !occupe(x, z, 6)) loin.push([x, z, 7 + alea() * 6, alea()]); } }
    for (let k = 0; k < 16 * dens; k++) { const a = alea() * 6.283, r = 400 + alea() * 500, dx = Math.cos(a + 1.4), dz = Math.sin(a + 1.4); for (let i = -7; i < 8; i++) { const x = Math.cos(a) * r + dx * i * 9, z = Math.sin(a) * r + dz * i * 9; if (!occupe(x, z, 5) && distCourbe([x, z], RAIL.pts) > 12 && distCourbe([x, z], RIVIERE.pts) > 14) loin.push([x, z, 5 + alea() * 3, alea()]); } }
    const E = LIEUX.ecole; for (const [x, z] of [[-18, 4], [-9, 4], [22, 18], [-22, 19], [0, 20]]) arbres.push([E.x + x, E.z + z, 5.4, alea()]); const G = LIEUX.eglise; for (const [x, z] of [[-26, 14], [-26, -15], [22, -16], [28, 15], [4, -16]]) arbres.push([G.x + x, G.z + z, 6, alea()]);
    const degage = (l) => l.filter(([x, z]) => Math.hypot(x - CX, z - CZ) > 25);
    planter(degage(arbres), FEUILLU, monde); planter(loin, SIMPLE, monde, false); planter(peup, PEUPLIER, monde);
  }

  /* ---------- La parcelle soulevée ---------- */
  const bloc = new THREE.Group(); monde.add(bloc);
  { const sol = new Masse(); sol.genre = 7; sol.face(visee.q.map((a) => [a[0], 0.04, a[1]]), "#7fa355", [0, 1, 0]); bloc.add(maille(sol, matVif, false)); }
  const blocBati = maille(B, matVif); bloc.add(blocBati, maille(BV, matVitre, false));
  { const q = visee.q, pt = (u, v) => [0, 1].map((k) => mel(mel(q[0][k], q[1][k], u), mel(q[3][k], q[2][k], u), v)), a = pt(0.13, 0.62), b = pt(0.5, 0.9), c = pt(0.9, 0.16); planter([[...a, 5.6, 0.3], [...b, 4.6, 0.62], [...c, 3.6, 0.1]], FEUILLU, bloc, true, matArbreVif); }
  const resserrer = (q, k) => { const c = [0, 1].map((i) => q.reduce((s, a) => s + a[i], 0) / 4); return q.map((a) => [c[0] + (a[0] - c[0]) * k, c[1] + (a[1] - c[1]) * k]); };
  const matPlein = brancher(new THREE.MeshLambertMaterial({ vertexColors: true }), { cle: "plein", couleur: "float gr=vMonde.y/uGrad, gw=fwidth(gr); if(vGenre>7.5) diffuseColor.rgb*=1.-.22*(1.-smoothstep(gw*.6,gw*1.6,min(fract(gr),1.-fract(gr))));" });
  const couche = (q, coul, genre = 7) => { const s = new Masse(); s.genre = genre; s.prisme(q, 0, 1, coul, coul, true); const m = maille(s, matPlein); m.visible = false; monde.add(m); return m; };
  const terreau = couche(visee.q, "#6e5039"), argile = couche(visee.q, "#bf9562"), pilier = couche(resserrer(visee.q, 0.62), "#c23a30", 8);
  const strates = { prix: couche(resserrer(visee.q, 0.985), "#cda356"), frais: couche(visee.q, "#b4532f"), garantie: couche(visee.q, "#3c5a70") };
  const tranche = (m, y0, y1) => { m.visible = y1 - y0 > 0.02; m.position.y = y0; m.scale.y = Math.max(0.001, y1 - y0); };
  const fosse = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0x6a5544 })); { const s = new Masse(); s.face(visee.q.map((a) => [a[0], 0.02, a[1]]), "#fff", [0, 1, 0]); fosse.geometry = s.geometrie(); fosse.receiveShadow = true; monde.add(fosse); }
  // Règle de financement, adossée à la façade du bloc : apport en bas, emprunt au-dessus
  const [r0, r1] = [visee.q[0], visee.q[1]], ru = [(r1[0] - r0[0]) / 21, (r1[1] - r0[1]) / 21], rn = [Math.sin(visee.a), Math.cos(visee.a)], coin = (u, n) => [r0[0] + ru[0] * u + rn[0] * n, r0[1] + ru[1] * u + rn[1] * n];
  const reglette = [coin(1.2, 0.15), coin(6.4, 0.15), coin(6.4, 1.5), coin(1.2, 1.5)], finance = { apport: couche(reglette, "#3f8f6b"), emprunt: couche(reglette, "#e9ecec") };

  /* ---------- Limites du cadastre ---------- */
  const matLimite = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uCentre: U.uCentre, uPlanR: U.uPlanR, uPlan: U.uPlan }, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: "varying vec2 p; void main(){ vec4 m=modelMatrix*vec4(position,1.); p=m.xz; gl_Position=projectionMatrix*viewMatrix*m; }",
    fragmentShader: "uniform vec2 uCentre; uniform float uPlanR,uPlan; varying vec2 p; void main(){ gl_FragColor=vec4(.10,.13,.17,uPlan*.85*smoothstep(uPlanR,uPlanR-14.,distance(p,uCentre))); }" });
  {
    const s = new Masse(); for (const p of parcelles) if (p !== visee) for (let i = 0; i < 4; i++) s.ruban([p.q[i], p.q[(i + 1) % 4]], 0.34, 0.19, "#000");
    const m = new THREE.Mesh(s.geometrie(), matLimite); m.frustumCulled = false; m.renderOrder = 3; monde.add(m);
    const matB = new THREE.MeshBasicMaterial({ color: 0xd1342f, transparent: true }); const t = new Masse(); for (let i = 0; i < 4; i++) { const a = visee.q[i], b = visee.q[(i + 1) % 4]; t.ruban([a, b], 0.5, 0.2, "#000"); t.tronc(a[0], 0.05, a[1], 0.34, 0.34, 1.3, 8, "#000"); }
    bloc.userData.limite = new THREE.Mesh(t.geometrie(), matB); bloc.add(bloc.userData.limite);
  }

  /* ---------- Traits au sol : onde de recherche et cercle de 150 m ---------- */
  const traits = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: U.uCentre, o: { value: new THREE.Vector2() }, onde: { value: 0 }, fOnde: { value: 0 }, fCercle: { value: 0 }, tour: { value: 0 } },
    vertexShader: "varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform vec2 c,o; uniform float onde,fOnde,fCercle,tour; varying vec2 p;
      void main(){ float d=distance(p,o)-onde; float a=fOnde*(smoothstep(2.4,0.,abs(d))+.34*smoothstep(-70.,0.,d)*step(d,0.)); vec3 col=vec3(1.,.74,.34);
        float e=distance(p,c), w=max(.55,fwidth(e)*.9), an=fract(atan(p.y-c.y,p.x-c.x)/6.2832+.5); float b=fCercle*smoothstep(w*1.6,w*.5,abs(e-150.))*step(an,tour)*step(.4,fract(an*70.));
        if(b>a){ a=b; col=vec3(.82,.13,.10); } gl_FragColor=vec4(col,a*.9);
        #include <colorspace_fragment>
      }` });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), traits); m.position.y = 0.28; m.renderOrder = 4; monde.add(m); }

  /* ---------- Halos des fenêtres : flaque au sol et lueur ---------- */
  const matHalo = (debout) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uForce: { value: 1 } },
    vertexShader: `attribute float aId; uniform sampler2D tMaison; uniform float uGros; varying vec2 vUv; varying float vL; void main(){ vUv=uv*2.-1.; vec4 f=texelFetch(tMaison, ivec2(int(aId+.5),0),0); vL=f.r;
      ${debout ? "vec4 m=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*mix(max(22.,-m.z*.021),max(22.,-m.z*.078),uGros); m.z+=6.;" : "vec4 m=viewMatrix*instanceMatrix*vec4(position,1.);"} gl_Position=vL<.02?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
    fragmentShader: `uniform float uLampe,uForce; varying vec2 vUv; varying float vL; void main(){ float r=length(vUv); float a=pow(max(0.,1.-r),2.2)*pow(vL,1.4)*uLampe*uForce*${debout ? ".42" : ".85"}; gl_FragColor=vec4(vec3(1.,.58,.22)*a,1.); }` });
  const halos = [false, true].map((debout) => {
    const g = new THREE.PlaneGeometry(1, 1); if (!debout) g.rotateX(-Math.PI / 2); g.setAttribute("aId", new THREE.InstancedBufferAttribute(new Float32Array(parcelles.map((p) => p.id)), 1));
    const m = new THREE.InstancedMesh(g, matHalo(debout), parcelles.length); m.frustumCulled = false; m.renderOrder = 5;
    parcelles.forEach((p, i) => { const e = debout ? 0 : p.m.d / 2 + 2.4; objet.position.set(p.m.x + Math.sin(p.a) * e, debout ? 3 : 0.24, p.m.z + Math.cos(p.a) * e); objet.rotation.set(0, p.a, 0); debout ? objet.scale.set(1, 1, 1) : objet.scale.set(p.m.w + 9, 1, 15); objet.updateMatrix(); m.setMatrixAt(i, objet.matrix); });
    monde.add(m); return m;
  });

  /* ---------- Colonnes de prix ---------- */
  const matCol = brancher(new THREE.MeshLambertMaterial({ color: 0xffffff }), { cle: "col", couleur: `float gr=vMonde.y/uGrad, gw=fwidth(gr); diffuseColor.rgb*=1.-.3*(1.-smoothstep(gw*.6,gw*1.6,min(fract(gr),1.-fract(gr))));
    if(vMonde.y>uNiveau) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.89,.96),.62); float nv=abs(vMonde.y-uNiveau); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.10,.07),1.-smoothstep(.35,.35+fwidth(vMonde.y),nv));` });
  matCol.defines = { SANS_INFO: "" };
  const colonnes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), matCol, ventes.length); colonnes.castShadow = colonnes.receiveShadow = true; colonnes.frustumCulled = false; monde.add(colonnes);
  const pMax = Math.max(...ventes.map((v) => v.poids)); ventes.forEach((v, i) => { v.k = v.poids / pMax; colonnes.setColorAt(i, couleur.setHSL(0.575, 0.6 - 0.2 * (1 - v.k), 0.36 + 0.2 * (1 - v.k))); });

  /* ---------- Autour : traits à vol d'oiseau, crue, train ---------- */
  const A = LIEUX, depuis = new THREE.Vector3(CX, 12, CZ), arc = (x, z, coul, h = 4) => {
    const b = new THREE.Vector3(x, h, z), L = b.distanceTo(depuis), c = new THREE.QuadraticBezierCurve3(depuis, new THREE.Vector3((x + CX) / 2, 14 + L * 0.32, (z + CZ) / 2), b), g = new THREE.TubeGeometry(c, 48, 0.75, 6), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: coul, transparent: true, fog: false })); m.userData.n = g.index.count; m.frustumCulled = false; monde.add(m); return m;
  };
  const railPres = RAIL.pts.reduce((a, b) => (Math.hypot(a[0] - CX, a[1] - CZ) < Math.hypot(b[0] - CX, b[1] - CZ) ? a : b));
  const arcs = { lieux: [arc(A.ecole.x, A.ecole.z - 14, 0x1f5f9e, 8), arc(A.boulangerie.x, A.boulangerie.z, 0x1f5f9e, 9), arc(A.pharmacie.x, A.pharmacie.z, 0x1f5f9e, 9), arc(A.bus.x, A.bus.z, 0x1f5f9e, 3), arc(A.gare.x, A.gare.z, 0x1f5f9e, 9)], points: [arc(railPres[0], railPres[1], 0xb45309, 1), arc(A.ferme.x, A.ferme.z - 8, 0xb45309, 9)], risques: [arc(A.eglise.x - 8, A.eglise.z, 0x6b4a86, 30)] };
  const crue = (() => { const s = new Masse(); s.genre = 7; s.ruban(RIVIERE.pts, (t, p) => { const f = 26 + 16 * Math.sin(p[0] * 0.013) + 9 * Math.sin(p[0] * 0.031 + 1); return [f, f * 0.95]; }, 0, "#2f7fb8"); const m = new THREE.Mesh(s.geometrie(), new THREE.MeshLambertMaterial({ color: 0x2f86c4, transparent: true, opacity: 0.6, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 4; monde.add(m); return m; })();
  const lueurRail = (() => { const s = new Masse(); s.ruban(RAIL.pts.filter((p) => Math.abs(p[0]) < 700), 9, 0.5, "#fff"); const m = new THREE.Mesh(s.geometrie(), new THREE.MeshBasicMaterial({ color: 0xe07b1a, transparent: true, depthWrite: false })); m.renderOrder = 4; monde.add(m); return m; })();
  const train = new THREE.Group(); {
    const s = new Masse(); s.genre = 7; for (let i = 0; i < 3; i++) { const x = (i - 1) * 19.4; s.boite(x, 1, 0, 18.6, 1.3, 2.9, "#d8dde0"); s.boite(x, 2.3, 0, 18.6, 0.95, 2.86, "#22303a"); s.boite(x, 3.25, 0, 18.6, 0.75, 2.9, "#c8463c", "#aeb6ba"); for (const k of [-6.6, 6.6]) s.boite(x + k, 0.45, 0, 3, 0.6, 2.3, "#33383c"); } train.add(maille(s, matPlein)); monde.add(train);
  }
  const railC = [0]; for (let i = 1; i < RAIL.pts.length; i++) railC.push(railC[i - 1] + Math.hypot(RAIL.pts[i][0] - RAIL.pts[i - 1][0], RAIL.pts[i][1] - RAIL.pts[i - 1][1]));
  function poserTrain(k) { const d = railC.at(-1) * k; let i = 1; while (i < railC.length - 1 && railC[i] < d) i++; const a = RAIL.pts[i - 1], b = RAIL.pts[i], t = (d - railC[i - 1]) / (railC[i] - railC[i - 1]); train.position.set(mel(a[0], b[0], t), 0, mel(a[1], b[1], t)); train.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }

  /* ---------- Ciel et lumière ---------- */
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { haut: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, lueur: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, etoiles: { value: 0 } },
    vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform vec3 haut,horizon,lueur,dir; uniform float etoiles; varying vec3 d; float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 n=normalize(d); vec3 c=mix(horizon,haut,pow(clamp(n.y*10.,0.,1.),.85)); vec2 cv=vec2(atan(n.x,n.z)*5.,n.y*80.); float nu=vn(cv)*.55+vn(cv*vec2(2.3,2.1)+3.)*.3+vn(cv*vec2(5.,4.)+9.)*.15; nu=smoothstep(.46,.78,nu)*smoothstep(.005,.03,n.y); c=mix(c,haut*1.15+horizon*.28+lueur*.12,nu*.62); c+=lueur*pow(max(0.,dot(normalize(vec3(n.x,n.y*2.2,n.z)),normalize(vec3(dir.x,0.02,dir.z)))),7.)*(1.-smoothstep(0.,.5,n.y));
      vec2 g=vec2(atan(n.x,n.z)*90.,n.y*110.); vec2 k=floor(g); float h=fract(sin(dot(k,vec2(41.3,289.1)))*45758.5); vec2 o=vec2(fract(h*71.),fract(h*37.)); c+=etoiles*step(.972,h)*smoothstep(.14,.0,distance(fract(g),.25+.5*o))*smoothstep(.03,.2,n.y)*(.4+.6*fract(h*913.));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); ciel.frustumCulled = false; monde.add(ciel);
  const soleil = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(petit ? 1536 : 2560); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.35; monde.add(soleil, soleil.target, hemi);
  // [P, ciel, horizon, lueur, soleil, force, azimut, hauteur, hémisphère ciel, sol, force, lampes, étoiles]
  const HEURES = [
    [0, "#1d3058", "#b98477", "#e07a35", "#ffa569", 1.15, -78, 13, "#7d8fc0", "#4a4653", 1.15, 1, 0.25], [0.75, "#142443", "#3f4a6b", "#5b3a3c", "#b9b4dc", 0.75, -70, 26, "#5f78b0", "#2e3547", 0.95, 1.2, 0.8],
    [1.2, "#0a1526", "#1e3150", "#000000", "#9fbcf0", 0.95, -52, 44, "#4f6da6", "#222c3c", 0.72, 1.3, 1], [2.94, "#0a1526", "#1e3150", "#000000", "#9fbcf0", 0.95, -48, 44, "#4f6da6", "#222c3c", 0.72, 1.3, 1],
    [3.12, "#5e86aa", "#e0b795", "#e88f4e", "#ffc48d", 1.8, -62, 24, "#b7c8dc", "#8d8274", 1.25, 0.5, 0], [3.4, "#6f9dbf", "#d3dee0", "#000000", "#fff0dc", 2.35, -50, 42, "#d2e0ea", "#a39c8c", 1.3, 0.05, 0],
    [4.6, "#5f95bd", "#cfdde2", "#000000", "#fff4e2", 2.4, -34, 48, "#d2e0ea", "#a39c8c", 1.25, 0, 0], [5.8, "#5b93bf", "#d2dfe2", "#000000", "#fff0d6", 2.6, 28, 44, "#d2e0ea", "#9f9a86", 1.15, 0, 0],
    [6.5, "#6a93b4", "#e8c9a0", "#eea55a", "#ffdcae", 2.5, 2, 34, "#cbd6e2", "#a89a86", 1.3, 0.1, 0], [7.15, "#2a3f69", "#b07a72", "#d9743a", "#ff9f66", 1.2, 76, 12, "#7d8fc0", "#4a4653", 1.05, 0.95, 0.2], [7.55, "#0c182b", "#223656", "#1a1420", "#9fbcf0", 0.95, 52, 40, "#4f6da6", "#242e3e", 0.9, 1.35, 1], [8, "#0a1526", "#1e3150", "#000000", "#9fbcf0", 0.95, 50, 42, "#4f6da6", "#222c3c", 0.72, 1.35, 1],
  ].map((l) => l.map((v) => (typeof v === "string" ? new THREE.Color(v) : v)));
  const heure = []; function lireHeure(P) { let i = 1; while (i < HEURES.length - 1 && HEURES[i][0] < P) i++; const a = HEURES[i - 1], b = HEURES[i], k = borner((P - a[0]) / (b[0] - a[0]), 0, 1); a.forEach((v, j) => { heure[j] = typeof v === "number" ? mel(v, b[j], k) : (heure[j] || new THREE.Color()).lerpColors(v, b[j], k); }); return heure; }

  /* ---------- Caméra : [P, x, y, z, largeur utile, hauteur utile, azimut, hauteur en degrés] ---------- */
  const milieu = [(CX + sosies[0].m.x + sosies[1].m.x) / 3, (CZ + sosies[0].m.z + sosies[1].m.z) / 3];
  const POSES = [
    [0, 14, 52, -50, 590, 340, -24, 13], [0.75, 0, 24, -60, 520, 330, -14, 22], [1.15, 0, 10, -60, 560, 380, -6, 27], [1.8, 0, 0, -50, 640, 440, 2, 34], [2.15, 4, 0, -60, 620, 430, 7, 41], [2.5, 0, 0, -70, 610, 420, 10, 42], [2.74, milieu[0], 0, milieu[1], 470, 330, 14, 40], [2.94, milieu[0], 0, milieu[1], 470, 330, 16, 40],
    [3.2, CX, 3, CZ + 4, 120, 96, 24, 42], [3.42, CX - 6, 0, CZ + 12, 330, 310, 22, 62], [3.62, CX, 4, CZ, 78, 62, 30, 40], [3.86, CX, 7, CZ, 62, 52, 40, 27],
    [4.3, CX - 20, 20, CZ + 40, 390, 250, 24, 31], [4.9, CX - 10, 24, CZ + 20, 340, 230, 48, 24],
    [5.16, CX - 40, 8, CZ + 104, 420, 330, 12, 44], [5.26, CX - 40, 8, CZ + 104, 416, 326, 9, 44], [5.4, CX + 50, 8, CZ - 88, 370, 270, -20, 38], [5.54, CX + 44, 8, CZ - 88, 370, 270, -26, 37], [5.7, CX - 80, 6, CZ + 232, 480, 390, 26, 33], [5.9, CX - 70, 6, CZ + 220, 480, 390, 30, 32],
    [6.3, CX, 17, CZ, 74, 62, 8, 17], [6.85, CX, 17, CZ, 72, 60, 27, 19], [7.35, CX - 60, 6, CZ + 90, 420, 290, 14, 27], [8, 0, 16, -60, 560, 330, -10, 21],
  ];
  function lirePose(P) { let i = 1; while (i < POSES.length - 1 && POSES[i][0] < P) i++; const a = POSES[i - 1], b = POSES[i], k = doux(a[0], b[0], P); return a.map((v, j) => (j === 4 || j === 5 ? Math.exp(mel(Math.log(v), Math.log(b[j]), k)) : mel(v, b[j], k))); }

  /* ---------- Feuille d'annonce, dans le repère de la caméra ---------- */
  const D = 60, feuille = new THREE.Group(), mots = []; camera.add(feuille);
  const LW = 900, LH = 1010, OUTILS = { surface: 0, conso: 1, cout: 2 };
  {
    const toile = document.createElement("canvas"); toile.width = LW; toile.height = LH; const c = toile.getContext("2d");
    c.fillStyle = "#f2f4f2"; c.fillRect(0, 0, LW, LH); c.fillStyle = "#c9d2d6"; c.fillRect(56, 176, LW - 112, 3);
    c.fillStyle = "#14202c"; c.font = `700 62px ${police}`; c.fillText("Maison à vendre", 56, 92); c.fillStyle = "#52616d"; c.font = `400 34px ${police}`; c.fillText("Sainte-Fiction-sur-Brume (annonce inventée)", 56, 146);
    const morceaux = [["Belle"], ["maison", 1, "Maison"], ["de"], ["118 m²", 1, "Surface 118 m²", "surface"], ["habitables, construite en"], ["1974", 1, "Année 1974"], ["et bien entretenue. Séjour lumineux avec"], ["poêle à bois", 1, "Poêle"], [", cuisine ouverte. Quatre chambres"], ["à l'étage", 1, "À étage"], [", garage, terrasse et jardin sur"], ["612 m² de terrain", 1, "Terrain 612 m²"], [", à deux pas de l'école. Coup de cœur assuré !"], ["\n"], ["DPE :"], ["C, 168 kWh/m²", 1, "DPE C, 168 kWh/m²", "conso"], ["par an."], ["\n"], ["Dépenses d'énergie estimées entre"], ["1 500 € et 2 040 €", 1, "1 500 à 2 040 € par an", "cout"], ["par an."], ["\n"], ["Prix :"], ["264 000 €", 1, "Prix 264 000 €"]];
    let x = 56, y = 246; const LI = 63; c.font = `400 41px ${police}`;
    const ecrire = (t, m) => { const w = c.measureText(t).width; if (x + w > LW - 50) { x = 56; y += LI; } if (m) { mots.push({ x: x - 7, y: y - 41, w: w + 14, h: 56, t, nom: m[2], cle: m[3] }); c.fillStyle = "#ffcb52"; c.fillRect(x - 7, y - 41, w + 14, 56); } c.fillStyle = "#14202c"; c.fillText(t, x, y); x += w; };
    for (const m of morceaux) { if (m[0] === "\n") { x = 56; y += LI * 1.28; continue; } if (m[1]) { ecrire(m[0], m); x += 11; } else for (const t of m[0].split(" ")) { if (/^,/.test(t)) x -= 11; ecrire(t); x += 11; } }
    const tex = new THREE.CanvasTexture(toile); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const plat = (t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const papier = new THREE.Mesh(new THREE.PlaneGeometry(1, LH / LW), plat(tex)); papier.renderOrder = 20; feuille.add(papier); feuille.userData.papier = papier;
    mots.forEach((m, i) => {
      const t = document.createElement("canvas"), k = t.getContext("2d"); k.font = `600 46px ${police}`; const w = Math.ceil(k.measureText(m.nom).width) + 44; t.width = w; t.height = 78; const j = t.getContext("2d"); j.fillStyle = "#ffcb52"; j.fillRect(0, 0, w, 78); j.fillStyle = "#14202c"; j.font = `600 46px ${police}`; j.fillText(m.nom, 22, 55);
      const u = new THREE.CanvasTexture(t); u.colorSpace = THREE.SRGBColorSpace; u.anisotropy = 8; const maillage = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plat(u)); maillage.renderOrder = 22 + i; feuille.add(maillage);
      const ombre = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0a1220, transparent: true, depthTest: false, depthWrite: false })); ombre.renderOrder = 21; feuille.add(ombre); Object.assign(m, { maillage, ombre, l: w, rang: i, off: OUTILS[m.cle] });
    });
  }

  /* ---------- Étiquettes HTML ---------- */
  const eti = []; const marque = (texte, classe, lieu, quand) => { const e = document.createElement("span"); e.className = classe; e.textContent = texte; etiquettes.append(e); const o = { e, lieu, quand, v: new THREE.Vector3(), texte: (t) => { if (e.textContent !== t) e.textContent = t; } }; eti.push(o); return o; };
  const metres = (x, z) => Math.round(Math.hypot(x - CX, z - CZ) / 10) * 10, hautDe = (p) => p.m.niveaux * 2.8 + 6;
  const quandTri = (P) => P > 2.7 && P < 3.04 && !manuel, quandCad = (P) => P > 3.36 && P < 3.53;
  [[visee, "1", "118 m², 168 kWh/m², 1 768 €/an"], [sosies[0], "2", "121 m², 171 kWh/m²"], [sosies[1], "3", "113 m², 164 kWh/m²"]].forEach(([p, n, t]) => marque(`${n}. ${t}`, n === "1" ? "premier" : "autre", () => [p.m.x, hautDe(p) + 5, p.m.z], quandTri));
  const voisins = parcelles.filter((p) => p !== visee).map((p) => [Math.hypot(p.c[0] - CX, p.c[1] - CZ), p]).sort((a, b) => a[0] - b[0]).slice(0, 7);
  marque("612 m²", "surface juste", () => [visee.c[0], bloc.position.y + 10, visee.c[1]], quandCad); voisins.forEach(([, p]) => marque(`${p.aire} m²`, "surface", () => [p.c[0], 1, p.c[1]], quandCad));
  marque("150 m autour de l'adresse", "trait", () => [CX - 104, 0.5, CZ + 108], (P) => P > 3.38 && P < 3.52);
  marque("Parcelle ZZ 42 · 612 m²", "premier", () => [visee.q[1][0], bloc.position.y + 0.5, visee.q[1][1]], (P) => P > 3.64 && P < 4.02);
  const etDemande = marque("", "premier", () => [CX, bloc.position.y + 14, CZ], (P) => P > 4.24 && P < 4.98);
  ventes.filter((v) => v.k > 0.3).sort((a, b) => a.m2 - b.m2).filter((v, i, l) => i === 0 || i === l.length - 1 || i === l.length >> 1).forEach((v) => marque(`${v.m2.toLocaleString("fr-FR")} €/m²`, "voisine", () => [v.p.m.x, v.m2 * EURO_M + hautDe(v.p) + 2, v.p.m.z], (P) => P > 4.32 && P < 4.95));
  const cadreLieux = (P) => P > 5.08 && P < 5.3, cadrePoints = (P) => P > 5.36 && P < 5.56, cadreRisques = (P) => P > 5.63 && P < 5.95;
  for (const [n, l, h] of [["École", A.ecole, 14], ["Boulangerie", A.boulangerie, 14], ["Pharmacie", A.pharmacie, 14], ["Arrêt de bus", A.bus, 8], ["Gare", A.gare, 15]]) marque(`${n} · ${metres(l.x, l.z)} m`, n === "Arrêt de bus" ? "lieu large" : "lieu", () => [l.x, h, l.z], cadreLieux);
  marque("Voie ferrée à moins de 300 m", "alerte", () => [railPres[0], 8, railPres[1]], cadrePoints); marque("Corps de ferme à moins de 200 m", "alerte", () => [A.ferme.x, 17, A.ferme.z], cadrePoints);
  marque("Zone inondable", "crue", () => [96, 4, 252], cadreRisques); marque("Monument historique", "monument", () => [A.eglise.x - 11, 40, A.eglise.z], cadreRisques); marque("Le logement", "premier", () => [CX, bloc.position.y + 15, CZ], (P) => P > 5.1 && P < 5.95);
  const cote = (u) => coin(21 + u, -4), etB = { prix: marque("", "strate", () => [cote(0.6)[0], strates.prix.position.y + strates.prix.scale.y / 2, cote(0.6)[1]], (P) => P > 6.26 && P < 6.95), frais: marque("", "strate", () => [cote(0.6)[0], strates.frais.position.y + strates.frais.scale.y / 2, cote(0.6)[1]], (P) => P > 6.32 && P < 6.95), garantie: marque("", "strate large", () => [cote(0.6)[0], strates.garantie.position.y + 3.4, cote(0.6)[1]], (P) => P > 6.36 && P < 6.95), apport: marque("Apport", "regle", () => { const c = coin(3.8, 1.6); return [c[0], finance.apport.position.y + finance.apport.scale.y / 2, c[1]]; }, (P) => P > 6.36 && P < 6.95 && reglages.apport >= 20000), emprunt: marque("Emprunt", "regle", () => { const c = coin(3.8, 1.6); return [c[0], finance.emprunt.position.y + finance.emprunt.scale.y / 2, c[1]]; }, (P) => P > 6.36 && P < 6.95) };
  marque("À vérifier sur place", "premier", () => [CX, 16, CZ], (P) => P > 7.42);

  /* ---------- État ---------- */
  const reglages = { prix: ANNONCE.prix, apport: 40000, duree: 20 }; let P = 0, manuel = null, larg = 1, haute = 1, libre = { x: 0, y: 0, w: 1, h: 1 }, azLibre = 0, azVise = 0, perdu = false, PV = 0, decale = 0, foule = 0, nettete = Math.min(devicePixelRatio || 1, petit ? 1.75 : 2);
  const lum = new Float32Array(parcelles.length).fill(1), centreOnde = [0, -40], dist = parcelles.map((p) => Math.hypot(p.m.x - centreOnde[0], p.m.z - centreOnde[1])); traits.uniforms.o.value.set(...centreOnde);
  const C = ANNONCE, FILTRES = [{ surface: C.surface }, { surface: C.surface, lettre: C.lettre }, { surface: C.surface, lettre: C.lettre, conso: C.conso }, { surface: C.surface, lettre: C.lettre, conso: C.conso, cout: [C.coutMin, C.coutMax] }];
  const NIV = FILTRES.map((f) => parcelles.map((p) => eclat(p.dpe, f))), DEBUTS = [2.1, 2.26, 2.42, 2.58], DUREE = 0.13;
  function eclatVoulu(i) {
    if (P >= 3.1 && P < 7) return i === visee.id ? 1 : 0.35; // au jour, la lumière ne compte plus
    if (manuel && P > 1.9 && P < 3.1) return manuel[i];
    if (P >= 7) return mel(1, NIV[3][i], doux(7.02, 7.45, P + (1 - dist[i] / 500) * 0.08));
    let v = 1; for (let k = 0; k < 4; k++) { const t = (P - DEBUTS[k]) / DUREE; if (t <= 0) break; v = mel(v, NIV[k][i], doux(0, 26, t * 520 - dist[i])); } return v;
  }
  const vec = new THREE.Vector3(), dir = new THREE.Vector3();

  function regler() {
    lireHeure(P); const u = ciel.material.uniforms; u.haut.value.copy(heure[1]); u.horizon.value.copy(heure[2]); u.lueur.value.copy(heure[3]).multiplyScalar(0.8); u.etoiles.value = heure[12]; monde.fog.color.copy(heure[2]);
    soleil.color.copy(heure[4]); soleil.intensity = heure[5]; hemi.color.copy(heure[8]); hemi.groundColor.copy(heure[9]); hemi.intensity = heure[10]; U.uLampe.value = heure[11]; U.uNuit.value = borner(heure[11] * 0.85, 0, 1);
    const az = heure[6] * Math.PI / 180, el = heure[7] * Math.PI / 180; dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); u.dir.value.copy(dir);
    // Caméra : la zone utile, à côté du texte, contient toujours le sujet
    const [, x, y, z, bw, bh, a, e] = lirePose(PV), t = Math.tan((CHAMP * Math.PI) / 360), haut3 = haute / libre.h, d = Math.max(bh / (2 * t), (bw * haute) / (2 * t * libre.w) / haut3) * haut3, ra = ((a + azLibre) * Math.PI) / 180, re = (e * Math.PI) / 180;
    camera.position.set(x + Math.sin(ra) * Math.cos(re) * d, Math.max(6, y + Math.sin(re) * d), z + Math.cos(ra) * Math.cos(re) * d); camera.lookAt(x, y, z);
    camera.near = borner(d * 0.06, 1, 40); camera.far = 3400; const ox = libre.x + libre.w / 2 - larg / 2, oy = libre.y + libre.h / 2 - haute / 2; camera.setViewOffset(larg, haute, -ox, -oy, larg, haute); camera.updateProjectionMatrix(); ciel.position.copy(camera.position);
    monde.fog.near = Math.max(260, d * 0.95); monde.fog.far = d + 1250;
    const s = borner(Math.max(bw * 0.72, bh * 0.95) + 24, 46, 430), pas = (2 * s) / soleil.shadow.mapSize.x, cam = soleil.shadow.camera, sx = Math.round(x / pas) * pas, sz = Math.round(z / pas) * pas; soleil.target.position.set(sx, 0, sz); soleil.position.set(sx, 0, sz).addScaledVector(dir, 700); cam.left = cam.bottom = -s; cam.right = cam.top = s; cam.near = 100; cam.far = 1300; cam.updateProjectionMatrix(); soleil.shadow.normalBias = s * 0.0016;

    // Tri
    U.uGros.value = (cloche(2.42, 2.62, 3.0, 3.15, P) + doux(7.3, 7.5, P)) * (1 - foule); donnees[1022 * 4] = 0.55 * (1 - cloche(2.1, 2.2, 3.1, 3.3, P)) * (1 - doux(7.1, 7.4, P)); U.uTri.value = cloche(2.02, 2.15, 3.05, 3.2, P) + doux(7.2, 7.5, P); let onde = 0, force = 0;
    if (!manuel) for (let k = 0; k < 4; k++) { const q = (P - DEBUTS[k]) / DUREE; if (q > 0 && q < 1.15) { onde = q * 520; force = 0.75 * (1 - doux(0.75, 1.1, q)) * doux(0, 0.06, q); } } traits.uniforms.onde.value = onde; traits.uniforms.fOnde.value = force;
    // Plan cadastral
    U.uPlan.value = doux(3.26, 3.34, P) * (1 - doux(4.92, 5.1, P)); U.uPlanR.value = mel(10, 760, doux(3.24, 3.5, P)) + 2200 * doux(3.66, 4.1, P); traits.uniforms.fCercle.value = cloche(3.3, 3.34, 3.55, 3.62, P); traits.uniforms.tour.value = doux(3.3, 3.42, P);

    // Parcelle : 9 m au cadastre, hauteur du prix à l'étape 4, haut des strates à l'étape 6
    const niveau = (reglages.prix / C.surface) * EURO_M, kPrix = cloche(4.06, 4.32, 4.94, 5.12, P), bud = budget(reglages), kBud = cloche(6.02, 6.34, 6.93, 7.15, P), ech = 34 / 330000, HB = bud.total * ech;
    let L = 7.5 * doux(3.52, 3.68, P) * (1 - doux(7.02, 7.2, P)); L = mel(L, niveau, kPrix); L = mel(L, 3 + HB, kBud); L *= P > 5 && P < 6.05 ? mel(1, 0.4, cloche(5.0, 5.14, 6.0, 6.05, P)) : 1;
    bloc.position.y = L; const ep = Math.min(L, mel(mel(5, 1.6, kPrix), 3, kBud)); tranche(terreau, L - ep * 0.3, L); tranche(argile, L - ep, L - ep * 0.3); fosse.visible = L > 0.02;
    tranche(pilier, 0, kPrix > 0.02 ? Math.max(0, L - ep) * doux(0, 0.3, kPrix) : 0);
    const base = Math.max(0, L - ep), ks = kBud > 0.01 ? base / HB : 0, h1 = reglages.prix * ech * ks, h2 = bud.frais * ech * ks, h3 = bud.garantie * ech * ks; if (kBud > 0.01) { tranche(strates.prix, 0, h1); tranche(strates.frais, h1, h1 + h2); tranche(strates.garantie, h1 + h2, h1 + h2 + h3); } else for (const m of Object.values(strates)) m.visible = false;
    const kr = doux(6.24, 6.42, P) * (1 - doux(6.9, 7, P)), ha = Math.min(reglages.apport, bud.total) * ech; if (kr > 0.01) { tranche(finance.apport, 0, ha * kr); tranche(finance.emprunt, ha * kr, HB * kr); } else finance.apport.visible = finance.emprunt.visible = false;
    bloc.userData.limite.material.opacity = cloche(3.44, 3.52, 6.9, 7.1, P); bloc.userData.limite.visible = bloc.userData.limite.material.opacity > 0.01;

    // Colonnes : chaque maison vendue monte à la hauteur de son prix au m²
    U.uNiveau.value = kPrix > 0.5 ? niveau : -1e3; let visible = false;
    ventes.forEach((v, i) => { const k = doux(0, 1, (P - 4.06 - 0.12 * (1 - v.k)) / 0.2) * (1 - doux(4.94, 5.1, P)), h = v.m2 * EURO_M * k, m = v.p.m, g = m.garage ? 3.6 : 0.4; donnees[v.p.id * 4 + 1] = h; visible ||= h > 0.05; const e = (m.cote * g) / 2, z = -0.3; objet.position.set(m.x + Math.cos(v.p.a) * e + Math.sin(v.p.a) * z, 0, m.z - Math.sin(v.p.a) * e + Math.cos(v.p.a) * z); objet.rotation.set(0, v.p.a, 0); objet.scale.set(m.w + g + 1, Math.max(0.01, h), m.d + 1.6); objet.updateMatrix(); colonnes.setMatrixAt(i, objet.matrix); }); colonnes.visible = visible; colonnes.instanceMatrix.needsUpdate = true;

    // Autour
    const montrer = (l, a, b, c, dd) => l.forEach((m, i) => { const k = doux(a + i * 0.012, b + i * 0.012, P), o = 1 - doux(c, dd, P); m.visible = k > 0.005 && o > 0.01; m.material.opacity = o; m.geometry.setDrawRange(0, Math.floor((m.userData.n * k) / 6) * 6); });
    montrer(arcs.lieux, 5.04, 5.13, 5.28, 5.33); montrer(arcs.points, 5.3, 5.38, 5.55, 5.61); montrer(arcs.risques, 5.58, 5.68, 5.92, 6);
    const kc = cloche(5.56, 5.7, 5.92, 6.05, P); crue.visible = kc > 0.01; crue.position.y = 0.1 + kc * 0.75; crue.material.opacity = 0.62 * kc; const kv = cloche(5.31, 5.4, 5.55, 5.61, P); lueurRail.visible = kv > 0.01; lueurRail.material.opacity = 0.55 * kv; poserTrain(P < 5 ? 0.36 : P > 6 ? 0.68 : mel(0.36, 0.68, doux(5.26, 5.6, P)));

    // Feuille d'annonce
    const kd = doux(1.42, 1.78, P); feuille.visible = P > 0.62 && P < 2.95 && !(manuel && P > 1.96);
    if (feuille.visible) {
      const px = (2 * t * D) / haute, w = libre.w * px, h = libre.h * px, ec = Math.min((w * 0.86) / LW, (h * 0.8) / LH), droite = w / h > 0.95; feuille.position.set(0, 0, -D);
      const pa = feuille.userData.papier, dx = droite ? mel(0, -w * 0.2, kd) : 0, dy = mel(-h * 1.15, 0, doux(0.62, 1.12, P)), kp = mel(1, droite ? 0.84 : 0.9, kd), sort = doux(1.93, 2.08, P);
      pa.scale.setScalar(ec * LW * kp); pa.position.set(dx, dy + sort * h * 1.2, 0); pa.rotation.set(mel(-0.5, 0, doux(0.7, 1.15, P)), droite ? mel(0, 0.2, kd) : 0, mel(0.12, -0.012, doux(0.7, 1.2, P))); pa.material.opacity = mel(1, droite ? 1 : 0.28, kd) * (1 - sort);
      mots.forEach((m, i) => {
        const q = doux(1.36 + i * 0.035, 1.56 + i * 0.035, P), k = ec * LW * kp / LW, x0 = pa.position.x + (m.x + m.w / 2 - LW / 2) * k, y0 = pa.position.y - (m.y + m.h / 2 - LH / 2) * k, taille = Math.min(droite ? ec * 0.86 : ec * 0.98, (w * 0.42) / 480), li = taille * 104, x1 = droite ? w * 0.27 : 0, y1 = ((mots.length - 1) / 2 - i) * li;
        let X = mel(x0, x1, q), Y = mel(y0, y1, q) + Math.sin(q * Math.PI) * h * 0.04, H = mel(m.h * k, 78 * taille, q), W = (H * m.l) / 78, op = doux(1.34 + i * 0.035, 1.39 + i * 0.035, P);
        if (P > 1.94) { // les trois critères utiles tombent sur le village, les autres s'effacent
          if (m.off == null) op *= 1 - doux(1.94, 2.02, P); else { const debut = [2.02, 2.34, 2.5][m.off], c = doux(debut, debut + 0.08, P), r = doux(1.96, 2.04, P), ligne = taille * 460 < w * 0.31, xr = ligne ? (m.off - 1) * w * 0.31 : 0, yr = ligne ? h * 0.42 : h * (0.44 - m.off * 0.085); X = mel(X, xr, r); Y = mel(Y, yr, r); X = mel(X, 0, c); Y = mel(Y, 0, c * c); const z = 1 - 0.94 * c; W *= z; H *= z; op *= 1 - doux(0.75, 1, c); }
        }
        m.maillage.visible = op > 0.01; m.maillage.material.opacity = op; m.maillage.position.set(X, Y, 0.2); m.maillage.scale.set(W, H, 1); const om = Math.sin(borner(q, 0, 1) * Math.PI); m.ombre.visible = om > 0.02 && P < 1.95; m.ombre.material.opacity = 0.3 * om; m.ombre.position.set(X + om * W * 0.03, Y - om * H * 0.35, 0.1); m.ombre.scale.set(W, H, 1);
      }); 
    }
  }

  function etiqueter() {
    const pris = [];
    for (const o of eti) {
      const ok = o.quand(P) && !(petit && o.e.classList.contains("large")); if (!ok) { o.e.hidden = true; continue; }
      vec.set(...o.lieu()).project(camera); o.e.hidden = false; const w = o.e.offsetWidth, h = o.e.offsetHeight; let x = (vec.x * 0.5 + 0.5) * larg, y = (-vec.y * 0.5 + 0.5) * haute;
      const cote = o.e.classList.contains("strate"); x = borner(cote ? x : x - w / 2, libre.x + 6, libre.x + libre.w - w - 6); y = borner(y - h, libre.y + 6, libre.y + libre.h - h - 6);
      for (let n = 0; n < 6; n++) { const c = pris.find((r) => x < r[2] && x + w > r[0] && y < r[3] && y + h > r[1]); if (!c) break; y = o.e.className === "surface" ? -1e3 : c[1] - h - 3; } if (vec.z > 1 || y < libre.y) { o.e.hidden = true; continue; }
      pris.push([x, y, x + w, y + h]); o.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }

  let lents = 0;
  function dessiner(dt, sec) {
    if (perdu) return false; let encore = false; const k = sec ? 1 : 1 - Math.exp(-dt * 11); azLibre += (azVise - azLibre) * k; if (Math.abs(azVise - azLibre) > 0.05) encore = true;
    // Critères modifiés à la main : la caméra garde tout le village en vue
    const pv = manuel && P > 1.9 && P < 3.1 ? Math.min(P, 2.45) : P, fv = manuel && manuel.filter((v) => v > 0.9).length > 6 ? 1 : 0; decale += ((manuel ? P - pv : 0) - decale) * k; if (Math.abs((manuel ? P - pv : 0) - decale) > 0.001) encore = true; else decale = manuel ? P - pv : 0; PV = P - decale; foule += (fv - foule) * k; if (Math.abs(fv - foule) > 0.01) encore = true;
    for (let i = 0; i < lum.length; i++) { const v = eclatVoulu(i), e = v - lum[i]; if (Math.abs(e) > 0.004) { lum[i] += e * k; encore = true; } else lum[i] = v; donnees[i * 4] = lum[i]; }
    regler(); tMaison.needsUpdate = true; camera.updateMatrixWorld();
    rendu.render(monde, camera); etiqueter();
    if (dt > 0.045 && dt < 0.5) { if (++lents > 14 && nettete > 1) { nettete = Math.max(1, nettete - 0.5); rendu.setPixelRatio(nettete); lents = 0; encore = true; } } else lents = Math.max(0, lents - 1);
    return encore;
  }
  function tailler() { larg = boite.clientWidth; haute = boite.clientHeight; rendu.setPixelRatio(nettete); rendu.setSize(larg, haute, false); }
  function ecrire() { const e = (n) => Math.round(n).toLocaleString("fr-FR") + " €", b = budget(reglages); etDemande.texte(`Prix demandé : ${e(reglages.prix / C.surface)}/m²`); etB.prix.texte(`Prix ${e(reglages.prix)}`); etB.frais.texte(`Notaire ${e(Math.round(b.frais / 100) * 100)}`); etB.garantie.texte(`Garantie ${e(Math.round(b.garantie / 100) * 100)}`); } ecrire();
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); perdu = true; surPerte(true); }); canvas.addEventListener("webglcontextrestored", () => { perdu = false; surPerte(false); });
  return {
    dessiner, tailler, aller(v, zone) { P = v; libre = zone; }, tourner(d) { azVise = borner(azVise + d, -70, 70); }, recentrer() { azVise = 0; },
    trier(criteres) { manuel = criteres ? parcelles.map((p) => eclat(p.dpe, criteres)) : null; }, regler(r) { Object.assign(reglages, r); ecrire(); }, infos: rendu.info,
  };
}
