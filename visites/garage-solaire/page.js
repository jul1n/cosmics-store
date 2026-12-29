// Défilement, réglages et textes. La scène reçoit un état ; tous les chiffres viennent de donnees.js.
import { CAS, ORIENTATION, HEURES } from "./donnees.js";

const $ = (i) => document.getElementById(i), tous = (s) => [...document.querySelectorAll(s)], racine = document.documentElement;
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t, part = (p, a, b) => borne((p - a) / (b - a));
const nb = (v, d = 0) => v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }), eur = (v) => `${nb(v)} €`, kwh = (v, d = 0) => `${nb(v, d)} kWh`;
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"], HIVER = [1, 1, 0.7, 0.3, 0, 0, 0, 0, 0, 0.25, 0.65, 1];
const calme = matchMedia("(prefers-reduced-motion: reduce)");
racine.classList.add("js");

const etat = { km: 50, dist: 0, semaine: "avril", main: null, orbite: 0 };
let scene = null, etapes = [], ici = { i: 0, p: 0 }, derniere = -1, depart = 0;
const cas = () => CAS[etat.km], racc = () => (etat.dist ? 3894 + 76 * etat.dist : 1904);
const totalEdf = () => cas().cout.edf[25] - 1904 + racc(), declDe = (m) => 23.45 * Math.sin((2 * Math.PI * (284 + 30.44 * m + 15)) / 365);

/* ---------- chiffres dans le texte ---------- */
function bascule() { // premier cran du curseur où le solaire coûte moins
  if (cas().cout.solaire[25] < cas().cout.edf[25]) return -1;
  for (let d = 10; d <= 300; d += 10) if (cas().cout.solaire[25] < cas().cout.edf[25] - 1904 + 3894 + 76 * d) return d;
  return 0;
}
function ecrire() {
  const c = cas(), s = c.cout.solaire[25], e = totalEdf(), b = bascule(), k = c.cout, sem = c.semaines[etat.semaine], somme = (t) => t.reduce((a, v) => a + v, 0) / 10;
  const V = { km: `${etat.km} km`, prise: kwh(c.prise, 1), besoin: kwh(c.besoin), panneaux: `${c.np}, soit ${nb(c.kwc, 1)} kWc`, batterie: kwh(c.bat), part: `${c.part} %`, achat: eur(k.solaire[0]), bornes: `${kwh(c.bornesAn)} sur borne`, perdu: kwh(c.perdu), racc: eur(racc()), edf: eur(e), solaire: eur(s), cPan: eur(c.coutPanneaux), cBat: eur(c.coutBatterie), cEnt: eur(k.entretien[25]), cPub: eur(k.bornes[25]), cAbo: eur(k.abo[25]), cElec: eur(k.elec[25]),
    bascule: b < 0 ? "Pour ce trajet, le solaire coûte moins cher même avec le réseau devant le terrain." : `Pour ce trajet, le solaire devient moins cher à partir de ${b} m de réseau à prolonger.`,
    fin: `Ici, ${s < e ? "le solaire" : "le compteur EDF"} coûte ${eur(Math.abs(s - e))} de moins.` };
  for (const n of tous("[data-v]")) if (n.textContent !== V[n.dataset.v]) n.textContent = V[n.dataset.v];
  for (const i of tous(".km")) { i.value = etat.km; i.setAttribute("aria-valuetext", V.km); }
  $("o-dist").textContent = etat.dist ? `${etat.dist} m` : "devant le terrain"; $("dist").setAttribute("aria-valuetext", $("o-dist").textContent);
  const manque = somme(sem.borne); $("bilan-semaine").textContent = `Sur ces sept jours, les panneaux et la batterie donnent ${nb(somme(sem.charge), 0)} kWh à la voiture. Il en manque ${nb(manque, manque < 10 ? 1 : 0)}, à prendre sur une borne publique.`;
  tracer(sem, c);
}

/* ---------- courbe de la semaine ---------- */
const X0 = 0, LX = 420, HY = 96;
function tracer(s, c) {
  const pire = Math.max(90, ...s.borne), x = (h) => X0 + (h / 168) * LX, ym = Math.max(20, c.kwc * 8.4), S = (v) => HY - (v / ym) * (HY - 8), B = (v) => HY - (v / (c.utile * 10)) * (HY - 8);
  let h = ""; for (let d = 0; d < 7; d++) h += `<text x="${x(d * 24 + 14)}" y="112" text-anchor="middle" font-size="12" fill="#14171c">${JOURS[d].slice(0, 3)}</text>${d ? `<path d="M${x(d * 24)} 0V${HY}" stroke="#14171c" stroke-opacity=".18"/>` : ""}`;
  h += `<path d="M0 ${HY}${s.soleil.map((v, i) => `L${x(i + 0.5).toFixed(1)} ${S(v).toFixed(1)}`).join("")}L${LX} ${HY}Z" fill="#f7a80a"/>`;
  h += `<path d="${s.bat.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${B(v).toFixed(1)}`).join("")}" fill="none" stroke="#1f6fd1" stroke-width="2.4" stroke-linejoin="round"/>`;
  h += s.borne.map((v, i) => (v > 0 ? `<rect x="${(x(i) - 1.5).toFixed(1)}" y="${(HY - (v / pire) * (HY - 8)).toFixed(1)}" width="6" height="${((v / pire) * (HY - 8)).toFixed(1)}" fill="#d92b34"/>` : "")).join("");
  $("courbe").innerHTML = `${h}<path d="M0 ${HY}H${LX}" stroke="#14171c" stroke-width="2"/><path id="curseur" d="M0 -4V${HY}" stroke="#14171c" stroke-width="2.5"/>`;
}

/* ---------- états de la scène ---------- */
const COMMUN = { cx: 0, cy: 2.6, cz: 0, az: 24, el: 17, larg: 27, htr: 16, h: 10, decl: 20, clair: 1, pan: 0, np: 9, pose: 0, batt: 0, taille: 9, niv: 0.6, route: 0, cable: 1, charge: 0, hiver: 0, barres: 0, mois: -1, publique: 0, rail: 1, chiffres: 0, nuages: 0, fosse: 0, bande: 0, tours: 0, an: 0, racc: 1904 };
function heureSemaine(p) { return mel(4, 166, part(p, 0.03, 0.97)); }
function etatDe(i, p) {
  const c = cas(), e = { ...COMMUN, np: c.np, taille: c.bat, racc: racc(), route: i ? etat.km / 10 : 0 }, t = matchMedia("(max-width: 860px)").matches, plein = { pose: c.np + 1, batt: 1 };
  if (i === 0) return { ...e, ...plein, h: mel(9.2, 10.6, p), az: mel(27, 20, p), el: 23, niv: 0.75, cy: t ? 2.6 : 2.9, larg: t ? 27.5 : 29.6, htr: 17.5, route: 0 };
  if (i === 1) { const q = part(p, 0.1, 0.9); return { ...e, h: mel(10.6, 9.5, p), cy: 1.6, cz: 0.6, az: mel(14, 30, p), el: 25, larg: t ? 20 : 21, htr: 12, route: (q * etat.km) / 10, rail: 0.45 }; }
  if (i === 2) {
    const m = etat.main, ete = p < 0.5, h = ete ? mel(5, 19, part(p, 0.04, 0.42)) : mel(8.6, 15.6, part(p, 0.58, 0.95)), d = mel(declDe(5), declDe(11), doux(part(p, 0.44, 0.56)));
    const hv = ete && p > 0.42 ? mel(19, 8.6, doux(part(p, 0.44, 0.5))) : !ete && p < 0.58 ? 8.6 : h;
    return { ...e, pose: 3, np: 2, h: m?.h ?? hv, decl: m?.m != null ? declDe(m.m) : d, pan: m?.pan ?? 0, hiver: m?.m != null ? HIVER[m.m] : doux(part(p, 0.46, 0.56)), chiffres: 1, cy: t ? 3.4 : 4.1, larg: t ? 28.5 : 30, htr: 18.5, az: 22, el: 20 };
  }
  if (i === 3) return { ...e, h: 11, decl: 12, pose: mel(2, c.np + 1.8, part(p, 0.08, 0.6)), batt: part(p, 0.55, 0.75), niv: mel(0, 0.8, part(p, 0.75, 0.95)), cx: -0.6, cy: 2.7, cz: 0, az: mel(-16, 8, p), el: 24, larg: 15.5, htr: 9.5, rail: 0.3 };
  if (i === 4) {
    const s = c.semaines[etat.semaine], h = heureSemaine(p), k = Math.min(167, Math.floor(h)), j = Math.floor(h / 24), hj = h - j * 24, froid = etat.semaine === "decembre", lire = (a) => mel(a[Math.max(0, k - 1)], a[k], h - k) / 10;
    let r = Math.min(5, j); if (j < 5) r += hj < 6 ? 0 : hj < 8 ? 0.46 * doux((hj - 6) / 2) : hj < 14 ? 0.46 : hj < 16 ? mel(0.46, 1, doux((hj - 14) / 2)) : 1;
    const jour = s.soleil.slice(j * 24, j * 24 + 24).reduce((a, v) => a + v, 0) / 10 / c.kwc, cl = borne(jour / (froid ? 3 : 6.2));
    return { ...e, ...plein, h, decl: froid ? -23.4 : 12.3, niv: borne(lire(s.bat) / c.utile), charge: s.charge[k] ? 1 : 0, route: e.route + r, clair: cl, nuages: borne((0.86 - cl) * 1.9), hiver: froid ? 1 : 0.15, cy: t ? 2.9 : 3.3, az: mel(20, 12, p), el: 18, larg: t ? 21 : 23, htr: 14.5, rail: 0.7 };
  }
  const f = { ...e, ...plein, h: 12 + 168, route: e.route + 5 }, bR = scene?.borneRoute ?? 0.2;
  if (i === 5) { const m = mel(-1, 11, part(p, 0.03, 0.88)), mm = borne(m, 0, 11), n = Math.min(10, Math.floor(mm)); return { ...f, mois: m, decl: declDe(mm), h: 11.2 + 168, hiver: mel(HIVER[n], HIVER[n + 1], mm - n), barres: part(p, 0, 0.06) || (p > 0 ? 1 : 0.001), publique: 1, route: f.route + bR * doux(part(m, -1, 0)) + (1 - bR) * doux(part(m, 2.2, 3.6)) + bR * doux(part(m, 9.2, 10.4)), cable: m > 3.6 && m < 9.2 ? 1 : 0, niv: mel(0.25, 0.95, Math.sin((Math.PI * mm) / 11)), cy: t ? 2 : 1.6, cz: 2.5, az: mel(10, -4, p), el: 27, larg: t ? 26 : 27.5, htr: 17, rail: 0.35 }; }
  const g = { ...f, route: f.route + 1 + bR, cable: 0, publique: 1, hiver: 0, barres: 0, mois: 11, h: 10 + 168, decl: 14, rail: 0.35 };
  if (i === 6) { const b = etat.dist / 300; return { ...g, cx: 27 - 3 - b * 4.6, cy: 2, cz: 0.6, az: -26, el: 23, larg: (t ? 20.5 : 21) + b * 10, htr: 13, fosse: part(p, 0.12, 0.6), bande: b, rail: 0, barres: 0 }; }
  return { ...g, h: 10.4 + 168, cx: t ? 13.6 : 14.4, cy: t ? 3 : 3.4, cz: 8, az: mel(-4, 4, p), el: 13, larg: t ? 13 : 22, htr: Math.max(12.5, c.cout.solaire[25] * 0.0002 + 5), tours: 1, an: calme.matches ? 25 : 25 * part(p, 0.12, 0.86), fosse: 1, bande: etat.dist / 300, rail: 0.35 };
}

/* ---------- défilement ---------- */
function situer() {
  const H = innerHeight, y = scrollY; let r = { i: 0, p: 0, k: 0 };
  for (const o of etapes) { const fin = o.haut + o.h - H; if (y <= o.haut) break; r = { i: o.i, p: fin > o.haut ? borne((y - o.haut) / (fin - o.haut)) : 1, k: borne((y - fin) / H) }; }
  return r;
}
const REPOS = [0.3, 0.9, 0.3, 1, 0.42, 1, 1, 1]; // mouvement réduit : un état lisible par étape
function suivre() {
  const s = situer(); if (s.i >= 7) s.k = 0; const reste = s.k > 0 && s.i < 7, vers = s.k > 0.5 ? s.i + 1 : s.i;
  ici = { i: vers, p: vers === s.i ? s.p : 0 };
  if (vers !== derniere) { derniere = vers; etat.main = null; etat.orbite = 0; racine.dataset.air = vers === 5 ? "froid" : vers >= 6 ? "clair" : "jaune"; }
  if (etat.main && Math.abs(s.p - depart) > 0.1) etat.main = etat.main.pan ? { pan: etat.main.pan } : null;
  if (scene) {
    let e; if (calme.matches) e = etatDe(vers, REPOS[vers]); else { e = etatDe(s.i, s.p); if (reste) { const b = etatDe(s.i + 1, 0), q = doux(s.k); for (const n in e) e[n] = mel(e[n], b[n], q); } }
    e.orbite = etat.orbite; scene.aller(e, { ...cas(), jour: Math.max(...cas().mois.map((m) => m[0] + m[1] + m[2])) });
  }
  document.querySelector("header").classList.toggle("sombre", $("fin").getBoundingClientRect().top < 40);
  regler();
}
const planifier = (() => { let t = 0; return () => { t ||= requestAnimationFrame(() => { t = 0; suivre(); }); }; })();
const cote = (a) => ({ 0: "sud", 45: "sud-ouest", 90: "ouest", 135: "nord-ouest", 180: "nord", "-180": "nord", "-135": "nord-est", "-90": "est", "-45": "sud-est" }[a] || `${Math.abs(a)}° ${a > 0 ? "vers l'ouest" : "vers l'est"}`);
const heureTxt = (h) => { const q = Math.round(h * 4) / 4, m = Math.round((q % 1) * 60); return `${Math.floor(q)} h${m ? ` ${String(m).padStart(2, "0")}` : ""}`; };

function regler() { // valeurs qui changent avec le défilement
  const p = calme.matches ? REPOS[ici.i] : ici.p;
  if (ici.i === 2) {
    const e = etatDe(2, p), m = etat.main?.m ?? (e.decl > 0 ? 5 : 11), a = etat.main?.pan ?? 0, h = e.h; $("heure").value = h; $("mois").value = m; $("pan").value = a;
    $("o-heure").textContent = heureTxt(h); $("o-mois").textContent = MOIS[m]; $("o-pan").textContent = cote(a); $("heure").setAttribute("aria-valuetext", heureTxt(h)); $("mois").setAttribute("aria-valuetext", MOIS[m]); $("pan").setAttribute("aria-valuetext", cote(a));
    const lire = (az) => { const t = HEURES[az === 180 ? -180 : az][m], x = borne(h - 0.5 - 3, 0, 16.999), i = Math.floor(x); return mel(t[i], t[i + 1], x - i); }, a0 = Math.floor(a / 30) * 30, w = mel(lire(a0), a0 + 30 > 180 ? lire(180) : lire(a0 + 30), (a - a0) / 30), an = ORIENTATION[a === 180 ? -180 : a];
    $("o-puis").textContent = `${nb(w / 1000, 2)} kW`; $("o-prod").textContent = `${kwh(an)}${a ? ` (−${Math.round(100 - (100 * an) / ORIENTATION[0])} %)` : ""}`;
  }
  if (ici.i === 4) $("curseur")?.setAttribute("transform", `translate(${(heureSemaine(p) / 168) * LX} 0)`);
  if (ici.i === 5) { const m = Math.round(borne(etatDe(5, p).mois, 0, 11)); $("l-mois").textContent = `En ${MOIS[m]}, par jour`; $("o-manque").textContent = `${kwh(cas().mois[m][2], 1)} sur borne`; }
  if (ici.i === 7) $("o-an").textContent = `Année ${Math.round(etatDe(7, p).an)}`;
}

/* ---------- repères posés sur la scène ---------- */
const noms = {}; const repere = (cle, ton = "") => (noms[cle] ||= (() => { const d = document.createElement("div"); d.className = `repere ${ton}`; $("reperes").append(d); return d; })());
function surTrame(e, pos) {
  const c = cas(), i = ici.i, T = {}; const kmFait = Math.max(0, Math.min(etat.km, e.route * 10));
  if (i === 1) T.voiture = [`${nb(kmFait)} km : ${kwh((c.prise * kmFait) / etat.km, 1)} à reprendre`, "bleu"];
  if (i === 2) { const d = (Math.asin(borne(Math.sin(0.8271) * Math.sin((e.decl * Math.PI) / 180) + Math.cos(0.8271) * Math.cos((e.decl * Math.PI) / 180) * Math.cos(((e.h - 12) * Math.PI) / 12), -1, 1)) * 180) / Math.PI; if (d > 0) T.lampe = [`${heureTxt(e.h)}, soleil à ${Math.round(d)}°`]; }
  if (i === 3) { if (e.pose > 0.6) T.toit = [`${Math.round(borne(e.pose - 0.8, 0, c.np))} panneaux`, "bleu"]; if (e.batt > 0.5) T.batterie = [kwh(c.bat), "bleu"]; }
  if (i === 4) { const w = e.h + 2; T.horloge = [`${JOURS[Math.min(6, Math.floor(w / 24))]}, ${Math.floor(w % 24)} h`, "fixe"]; { const t = innerWidth <= 860; pos.horloge = { x: $("vue").clientWidth * (t ? 0.5 : 0.7), y: t ? 38 : 118, vu: true }; } T.batterie = [kwh(e.niv * c.utile, 1), "bleu"]; }
  if (i === 5) { const m = Math.round(borne(e.mois, 0, 11)); if (c.mois[m][2] > 0.8) T.publique = ["Borne publique", "rouge"]; }
  if (i === 6) { if (e.fosse > 0.9) T.compteur = ["Compteur"]; T.reseau = [etat.dist ? `Réseau à ${etat.dist} m` : "Réseau"]; }
  if (i === 7 && e.tours > 0.5) { const a = borne(e.an, 0, 25), n = Math.min(24, Math.floor(a)), v = (t) => mel(t[n], t[n + 1], a - n); T.tourS = [`Solaire ${eur(Math.round(v(c.cout.solaire)))}`, "bleu"]; T.tourE = [`Compteur ${eur(Math.round(v(c.cout.edf) - 1904 + racc()))}`]; }
  const L = $("vue").clientWidth;
  for (const k of new Set([...Object.keys(noms), ...Object.keys(T)])) {
    const d = repere(k, T[k]?.[1]), q = pos[k], bon = T[k] && q?.vu; d.classList.toggle("vu", !!bon); if (!bon) continue; if (d.textContent !== T[k][0]) { d.textContent = T[k][0]; d.lg = d.offsetWidth; d.ht = d.offsetHeight; }
    d.style.transform = `translate(${borne(q.x - d.lg / 2, 6, L - d.lg - 6)}px, ${Math.max(4, q.y - d.ht - 12)}px)`;
  }
}

/* ---------- commandes ---------- */
for (const i of tous(".km")) i.addEventListener("input", () => { etat.km = +i.value; ecrire(); planifier(); });
$("dist").addEventListener("input", (e) => { etat.dist = +e.target.value; ecrire(); planifier(); });
const main = (o) => { if (!scene) { ici = { i: 2, p: 0.2 }; etat.main = { h: +$("heure").value, m: +$("mois").value, pan: +$("pan").value }; regler(); return; } if (!etat.main || Object.keys(o)[0] !== "pan") depart = situer().p; const c = etatDe(2, ici.p); etat.main = { h: c.h, m: c.decl > 0 ? 5 : 11, ...etat.main, ...o }; suivre(); };
$("heure").addEventListener("input", (e) => main({ h: +e.target.value })); $("mois").addEventListener("input", (e) => main({ m: +e.target.value })); $("pan").addEventListener("input", (e) => main({ pan: +e.target.value }));
for (const r of tous('[name="semaine"]')) r.addEventListener("change", () => { etat.semaine = r.value; ecrire(); planifier(); });

function pointer() {
  const v = $("vue"); let prise = null;
  v.addEventListener("pointerdown", (e) => { if (e.button) return; prise = { quoi: ici.i === 2 && scene.surLampe(e.clientX, e.clientY) ? "lampe" : ici.i === 2 ? "pan" : "vue", x: e.clientX, d: ici.i === 2 ? etat.main?.pan ?? 0 : etat.orbite }; v.setPointerCapture(e.pointerId); v.classList.add("tient"); });
  v.addEventListener("pointermove", (e) => {
    if (!prise) { if (e.pointerType === "mouse") v.classList.add("attrape"); return; }
    const dx = e.clientX - prise.x;
    if (prise.quoi === "lampe") main({ h: Math.round(scene.heureSous(e.clientX, e.clientY, etatDe(2, ici.p).decl) * 4) / 4 });
    else if (prise.quoi === "pan") { let a = Math.round((prise.d - dx * 0.5) / 15) * 15; a = ((((a + 180) % 360) + 360) % 360) - 180; if (a !== (etat.main?.pan ?? 0)) main({ pan: a }); }
    else { etat.orbite = borne(prise.d - dx * 0.25, -55, 55); planifier(); }
  });
  for (const n of ["pointerup", "pointercancel"]) v.addEventListener(n, () => { prise = null; v.classList.remove("tient"); });
}

/* ---------- mise en route ---------- */
const mesurer = () => { etapes = tous(".etape").map((s, i) => ({ i, haut: s.getBoundingClientRect().top + scrollY, h: s.offsetHeight })); planifier(); };
ecrire();
async function lancer() {
  const t = document.createElement("canvas"); if (!t.getContext("webgl2")) return;
  try {
    const { creerScene } = await import("./scene.js"); racine.classList.add("en-3d");
    scene = creerScene($("vue"), { calme: calme.matches, surTrame }); pointer(); mesurer();
    addEventListener("scroll", planifier, { passive: true }); addEventListener("resize", mesurer); document.fonts?.ready.then(mesurer);
    let dans = true; const voir = () => scene.montrer(dans && !document.hidden); new IntersectionObserver((e) => { dans = e[0].isIntersecting; voir(); }).observe($("atelier")); document.addEventListener("visibilitychange", voir);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    if (location.search === "?essai") window.__visite = { scene, etat, cas: () => ({ ...cas(), jour: 9 }) };
  } catch (x) { racine.classList.remove("en-3d"); $("vue").replaceChildren(); scene = null; console.warn("Scène 3D indisponible", x); }
}
lancer();
