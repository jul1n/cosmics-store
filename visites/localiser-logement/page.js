// Le défilement donne une position de 0 à 8 ; la maquette et les textes la suivent.
import { ANNONCE, borner, budget, creerVillage, doux, eclat, fourchette, TAUX } from "./village.js";

const $ = (id) => document.getElementById(id), racine = document.documentElement; racine.classList.add("js");
const mouvement = matchMedia("(prefers-reduced-motion: reduce)"), portrait = matchMedia("(max-width: 820px) and (orientation: portrait)");
const euros = (n) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0€`, C = ANNONCE, village = creerVillage(), total = village.parcelles.length;
let scene = null, demander = () => {}, etape = 0; const dessinee = () => requestAnimationFrame(() => requestAnimationFrame(() => racine.classList.add("prete")));

/* ---------- Étape 2 : les critères ---------- */
const DE_L_ANNONCE = { surface: C.surface, lettre: C.lettre, conso: C.conso, cout: [C.coutMin, C.coutMax] };
const compter = (c) => { const l = village.parcelles.map((p) => eclat(p.dpe, c)); return { tete: l.filter((v) => v > 0.9).length, possibles: l.filter((v) => v > 0).length, vraie: l[village.visee.id] }; };
const PALIERS = [["au départ, toutes fenêtres allumées", total], ["ont une surface proche de 118\u00a0m²", compter({ surface: 118 }).tete], ["sont aussi de classe C, les autres reculent", compter({ surface: 118, lettre: "C" }).tete], ["ont le bon chiffre, à quelques kWh près", compter({ surface: 118, lettre: "C", conso: 168 }).tete], ["passe en tête : ses dépenses sont au milieu de la fourchette", 1]];
let manuel = false, palier = -1;
function direCompte(gros, texte, detail = "") {
  const s = (t, c) => { const e = document.createElement(c ? "strong" : "span"); if (c) e.className = c; e.textContent = t; return e; };
  const l = s(""); l.append(s(String(gros), "gros"), ` ${texte}`); $("compte").replaceChildren(l, ...(detail ? [s(detail)] : []));
}
function lireTri() {
  const f = $("tri"), c = { surface: Number($("r-surface").value), lettre: new FormData(f).get("lettre") }; if ($("c-conso").checked) c.conso = C.conso; if ($("c-cout").checked) c.cout = DE_L_ANNONCE.cout; return c;
}
const direSurface = () => { $("o-surface").textContent = `${$("r-surface").value}\u00a0m²`; $("r-surface").setAttribute("aria-valuetext", `${$("r-surface").value} mètres carrés`); };
$("tri").addEventListener("input", () => {
  manuel = true; direSurface(); const c = lireTri(), n = compter(c), s = n.tete > 1 ? "s" : ""; scene?.trier(c); $("reprendre").hidden = false; $("compte").setAttribute("aria-live", "polite");
  const autres = n.possibles - n.tete;
  direCompte(n.tete, n.tete ? `maison${s} en tête${autres ? `, ${autres} autre${autres > 1 ? "s" : ""} possible${autres > 1 ? "s" : ""}` : ""}` : n.possibles ? `maison en tête, ${n.possibles} possible${n.possibles > 1 ? "s" : ""} mais moins bien classée${n.possibles > 1 ? "s" : ""}` : "maison ne correspond", n.vraie > 0.9 ? "La maison de l'annonce en fait partie." : n.vraie ? "La maison de l'annonce a reculé au classement." : "La maison de l'annonce s'est éteinte : un critère faux suffit à la perdre.");
  demander();
});
$("tri").addEventListener("submit", (e) => e.preventDefault());
function reprendre() { manuel = false; palier = -1; $("tri").reset(); direSurface(); $("reprendre").hidden = true; scene?.trier(null); $("compte").removeAttribute("aria-live"); majCompte(P); demander(); }
$("reprendre").addEventListener("click", () => { reprendre(); $("r-surface").focus({ preventScroll: true }); });
function majCompte(p) { if (manuel || !scene) return; const n = [2.1, 2.26, 2.42, 2.58].filter((d) => p > d + 0.08).length; if (n === palier) return; palier = n; direCompte(PALIERS[n][1], (n ? "" : "maisons ") + PALIERS[n][0]); }

/* ---------- Étape 4 : le prix ---------- */
const F = fourchette(village.ventes), cinq = (v) => Math.round((v * C.surface) / 5000) * 5000;
$("d-four").textContent = `${cinq(F.bas).toLocaleString("fr-FR")} à ${euros(cinq(F.haut))}`; $("d-milieu").textContent = `${euros(cinq(F.milieu))}, soit ${euros(F.milieu)}/m²`;
function majPrix() {
  const prix = Number($("r-prix").value), r = prix / C.surface / F.milieu - 1, pc = Math.round(Math.abs(r) * 100), ou = pc < 3 ? "au milieu de la fourchette" : `${pc}\u00a0% ${r > 0 ? "au-dessus" : "en dessous"} du milieu`, m2 = prix / C.surface;
  $("o-prix").textContent = euros(prix); $("r-prix").setAttribute("aria-valuetext", euros(prix)); $("verdict").classList.toggle("hors", m2 > F.haut || m2 < F.bas); $("verdict").textContent = m2 > F.haut ? `Prix demandé élevé : ${ou}, hors de la fourchette.` : m2 < F.bas ? `Prix demandé bas : ${ou}, hors de la fourchette.` : `Prix demandé cohérent : ${ou}.`;
  scene?.regler({ prix }); majBudget();
}
/* ---------- Étape 6 : le budget, sur le même prix ---------- */
function majBudget() {
  const apport = Number($("r-apport").value), duree = Number(new FormData($("budget")).get("duree")), b = budget({ prix: Number($("r-prix").value), apport, duree });
  $("o-apport").textContent = euros(apport); $("r-apport").setAttribute("aria-valuetext", euros(apport)); $("d-mois").textContent = `${euros(b.mois)} par mois`; $("d-taux").textContent = `${String(TAUX[duree]).replace(".", ",")}\u00a0% sur ${duree} ans`; scene?.regler({ apport, duree }); demander();
}
$("verdict").setAttribute("aria-live", "polite"); $("d-mois").setAttribute("aria-live", "polite");
for (const [f, m] of [["prix", majPrix], ["budget", majBudget]]) { $(f).addEventListener("input", m); $(f).addEventListener("submit", (e) => e.preventDefault()); }
// Un rechargement garde parfois les anciens réglages du navigateur
for (const f of ["tri", "prix", "budget"]) $(f).reset(); majPrix(); direSurface();

/* ---------- Position dans la visite ---------- */
const sections = [...document.querySelectorAll("[data-etape]")], fiches = sections.map((s) => s.querySelector(".fiche")), liens = [...document.querySelectorAll(".regle a")], volets = [...document.querySelectorAll(".volet")], onglets = [...document.querySelectorAll(".onglets button")];
let bornes = [], P = 0, vise = 0, repere = 0, demande = 0, avant = 0, visible = true, zones = null;
function mesurer() {
  const H = innerHeight, boite = $("scene").parentElement, tel = portrait.matches, L = boite.clientWidth, h = boite.clientHeight, y0 = parseFloat(getComputedStyle(racine).getPropertyValue("--bandeau")) || 58; repere = tel ? h + (H - h) * 0.5 : H * 0.5;
  bornes = sections.map((s) => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
  if (tel) bornes[0] = [0, bornes[0][0] + bornes[0][1]]; // la maquette précède le titre
  fiches.forEach((f) => { if (!f) return; const k = f.offsetHeight, place = tel ? H - h : H - y0; f.style.setProperty("--haut", `${Math.round(tel ? (k <= place ? h : H - k) : k <= place - 24 ? y0 + (place - k) / 2 - 8 : H - k - 14)}px`); });
  const f = fiches[1].getBoundingClientRect(), t = sections[0].querySelector(".titre").getBoundingClientRect();
  zones = tel ? [0, 1].map(() => ({ x: 0, y: y0 - 6, w: L, h: h - y0 + 2 })) : [{ x: Math.min(t.right, L * 0.45) + 10, y: y0, w: L - Math.min(t.right, L * 0.45) - 30, h: h - y0 - 30 }, { x: f.right + 24, y: y0 + 4, w: L - f.right - 48, h: h - y0 - 58 }];
}
function viser() {
  const y = scrollY + repere; let i = bornes.findIndex(([t, h]) => y < t + h); if (i < 0) return 8;
  return i === 0 ? borner(scrollY / (bornes[0][1] - repere), 0, 1) : i + borner((y - bornes[i][0]) / bornes[i][1], 0, 1);
}
const versP = (p) => { const i = Math.floor(p); return i === 0 ? 0 : bornes[i][0] + (p - i) * bornes[i][1] - repere; };
const aller = (p) => scrollTo({ top: versP(p), behavior: mouvement.matches ? "instant" : "smooth" });
// Mouvement réduit : des tableaux fixes, sans trajet entre eux
const TABLEAUX = [[0, 0], [0.8, 1.88], [2.0, 2.24], [2.26, 2.4], [2.42, 2.56], [2.58, 2.94], [3.05, 3.46], [3.55, 3.86], [4, 4.6], [5, 5.2], [5.31, 5.48], [5.58, 5.78], [6, 6.6], [7, 7.8]];
const tableau = (p) => TABLEAUX.findLast((t) => p >= t[0])[1];

function habiller(p) {
  majCompte(p); if (manuel && (p < 1.7 || p > 3.3)) reprendre();
  const e = Math.floor(Math.min(p, 7.99)); if (e !== etape) { etape = e; scene.recentrer(); } liens.forEach((a, i) => (i + 1 === e ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")));
  const v = p < 5.31 ? 0 : p < 5.58 ? 1 : 2; onglets.forEach((b, i) => b.setAttribute("aria-pressed", String(i === v))); volets.forEach((d, i) => d.toggleAttribute("data-cache", i !== v));
}
function image(t) {
  demande = 0; if (!scene || !visible || document.hidden) { avant = 0; return; }
  const dt = avant ? Math.min(0.6, (t - avant) / 1000) : 0.016, fixe = mouvement.matches; vise = viser(); if (fixe) P = tableau(vise); else { P += (vise - P) * (1 - Math.exp(-Math.min(dt, 0.1) * 9)); if (Math.abs(vise - P) < 0.0006) P = vise; }
  const k = doux(0.45, 1.05, P), z = {}; for (const c of ["x", "y", "w", "h"]) z[c] = zones[0][c] + (zones[1][c] - zones[0][c]) * k;
  habiller(P); scene.aller(P, z); const encore = scene.dessiner(dt, fixe); racine.dataset.p = P.toFixed(3);
  if (encore || P !== (fixe ? tableau(vise) : vise)) { avant = t; demander(); } else { avant = 0; racine.dataset.calme = "1"; return; } delete racine.dataset.calme;
}

async function monter() {
  const essai = document.createElement("canvas").getContext("webgl2"); if (!essai) return; essai.getExtension("WEBGL_lose_context")?.loseContext();
  racine.classList.add("en-3d"); // la mise en page d'abord : rien ne saute quand la maquette arrive
  try {
    const [THREE, { creerScene }] = await Promise.all([import("../../decouvrir/vendor/three.module.min.js"), import("./scene.js")]);
    scene = creerScene(THREE, { canvas: $("scene"), etiquettes: $("etiquettes"), village, police: 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif', surPerte: (perdu) => { if (!perdu) demander(); } }); }
  catch (e) { racine.classList.remove("en-3d"); console.warn("Maquette indisponible :", e.message); return; }
  demander = () => { if (!demande) demande = requestAnimationFrame(image); };
  const refaire = () => { mesurer(); scene.tailler(); demander(); }; majPrix(); refaire(); P = vise = viser(); if (location.hash.length > 1) { const i = sections.findIndex((s) => `#${s.id}` === location.hash); if (i > 0) { scrollTo({ top: versP(i + 0.5), behavior: "instant" }); P = i + 0.5; } }
  dessinee();
  addEventListener("scroll", demander, { passive: true }); new ResizeObserver(refaire).observe($("scene").parentElement); new ResizeObserver(() => { mesurer(); demander(); }).observe(sections[1]); for (const f of fiches) if (f) new ResizeObserver(() => { mesurer(); }).observe(f);
  document.addEventListener("visibilitychange", demander); mouvement.addEventListener("change", demander); new IntersectionObserver(([e]) => { visible = e.isIntersecting; demander(); }).observe($("scene").parentElement);
  // Liens d'étape : arriver quand la scène est posée, le titre au clavier
  for (const a of document.querySelectorAll('.regle a, a.suite[href="#lire"]')) a.addEventListener("click", (e) => { e.preventDefault(); const i = sections.findIndex((s) => `#${s.id}` === a.hash); aller(i + ({ 2: 0.72, 5: 0.2 }[i] ?? 0.5)); fiches[i].querySelector("h2").focus({ preventScroll: true }); });
  for (const b of onglets) b.addEventListener("click", () => aller(Number(b.dataset.vers)));
  for (const b of document.querySelectorAll("[data-tour]")) b.addEventListener("click", () => { scene.tourner(Number(b.dataset.tour)); demander(); });
  let prise = null; const boite = $("scene").parentElement; boite.addEventListener("pointerdown", (e) => { if (e.button) return; prise = e.clientX; boite.classList.add("tient"); boite.setPointerCapture(e.pointerId); });
  boite.addEventListener("pointermove", (e) => { if (prise === null) return; scene.tourner((prise - e.clientX) * 0.22); prise = e.clientX; demander(); }); for (const n of ["pointerup", "pointercancel"]) boite.addEventListener(n, () => { prise = null; boite.classList.remove("tient"); });
}
monter();
