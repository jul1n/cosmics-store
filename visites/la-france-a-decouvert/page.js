import { REFORMES, CRISES, parId, poser, vote, motion, mandat, FINS, DEFICIT0, pib } from "./modele.js";

const $ = (id) => document.getElementById(id), borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, lisse = (t) => ((t = borne(t)), t * t * (3 - 2 * t)), part = (t, a, b) => borne((t - a) / (b - a));
const n1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace(".", ",").replace("-", "−"), md = (x) => (x > 0 ? "+" : x < 0 ? "−" : "") + String(Math.abs(x)).replace(".", ",") + " Md€";
const calme = matchMedia("(prefers-reduced-motion: reduce)");

let choisis = ["superprofits", "indice", "chomage", "defense", "niches"], crise = CRISES[0], choix = 0, texteVote = "chomage", texteMotion = "defense", scene = null, partie, immediat;

/* ---- Contenus tirés du modèle ---- */
const form = $("dossiers");
form.replaceChildren(); // la liste statique cède la place aux cases à cocher
const TYPES = [["R+", "Recettes en plus"], ["R-", "Recettes en moins"], ["D-", "Dépenses en moins"], ["D+", "Dépenses en plus"]];
for (const [type, titre] of TYPES) {
  const f = document.createElement("fieldset"), l = document.createElement("legend"); l.textContent = titre; f.append(l); f.dataset.type = type;
  for (const r of REFORMES.filter((r) => r.type === type)) {
    const e = document.createElement("label"), i = document.createElement("input"), s = document.createElement("span"), b = document.createElement("b"); i.type = "checkbox"; i.value = r.id; i.checked = choisis.includes(r.id); s.textContent = r.nom; b.textContent = md(r.md); e.append(i, s, b); f.append(e);
  }
  form.append(f);
}
const options = (s, liste, v) => { for (const r of liste) s.append(new Option(r.nom, r.id, false, r.id === v)); };
options($("s-vote"), REFORMES, texteVote); options($("s-motion"), REFORMES, texteMotion); options($("s-crise"), CRISES, crise.id);

const GENS = ["les précaires", "les fonctionnaires", "les retraités", "les salariés du privé", "les indépendants"];
const et = (l) => l.join(" et ");
function decrire(o) {
  const plus = GENS.filter((_, i) => o.t[i] > 0), moins = GENS.filter((_, i) => o.t[i] < 0), a = [o.md < 0 ? `compense ${-o.md} Md€` : o.md > 0 ? `coûte ${o.md} Md€` : "aucun coût ajouté"];
  if (plus.length) a.push(`tension en hausse chez ${et(plus)}`); if (moins.length) a.push(`tension en baisse chez ${et(moins)}`); return a.join(" ; ");
}

function calculer(annoncer) {
  immediat = poser(choisis); partie = mandat(choisis, crise, choix);
  $("o-pct").textContent = `${n1(immediat.pct)}\u00a0%`; $("o-md").textContent = `${n1(immediat.deficit)} Md€`; $("o-rue").textContent = `${Math.round(immediat.rue)} / 100`; $("o-syn").textContent = `${Math.round(immediat.syndicats)} / 100`;
  if (annoncer) $("annonce").textContent = `${choisis.length} dossiers posés. Déficit ${n1(immediat.pct)} % du PIB, rue ${Math.round(immediat.rue)} sur 100.`;
  for (const i of form.querySelectorAll("input")) i.checked = choisis.includes(i.value);

  const v = vote(parId[texteVote]); $("v-pour").textContent = v.pour; $("v-abst").textContent = v.abstention; $("v-contre").textContent = v.contre; $("v-verdict").textContent = `${parId[texteVote].nom} : ${v.adopte ? "adoptée" : "rejetée"}.`;
  const m = motion(parId[texteMotion]); $("m-voix").textContent = m.voix; $("m-verdict").textContent = `${parId[texteMotion].nom} : ${m.renverse ? "le gouvernement est renversé" : "le gouvernement tient"}.`;

  const lignes = []; for (let an = 2027; an <= 2031; an++) {
    const a = partie.annees[an - 2027], tr = document.createElement("tr"), th = document.createElement("th"); th.scope = "row"; th.textContent = an; tr.append(th);
    for (const c of a ? [n1(a.pct), n1(a.dettePct), String(Math.round(a.rue))] : ["–", "–", "–"]) { const td = document.createElement("td"); td.textContent = c; tr.append(td); } lignes.push(tr);
  }
  $("tableau").replaceChildren(...lignes);

  $("c-nom").textContent = `${crise.nom}, ${crise.cout ? `${crise.cout} Md€ de coût immédiat` : "pas de coût immédiat"}`;
  crise.choix.forEach((o, i) => { $("c" + i).textContent = o.nom; $(`c${i}d`).textContent = decrire(o); });
  const a29 = partie.annees[2]; $("c-verdict").textContent = a29 ? `Déficit 2029 : ${n1(a29.pct)} % du PIB. Rue : ${Math.round(a29.rue)} sur 100.` : `Avec vos dossiers, la partie s’arrête en ${partie.fin.an}, avant cette crise.`;

  $("lignes").replaceChildren(...partie.fin.lignes.map((l) => { const d = document.createElement("div"), t = document.createElement("dt"), b = document.createElement("dd"); t.textContent = l.nom; b.textContent = `${l.points} / ${l.max}`; d.append(t, b); return d; }));
  const ou = partie.fin.interrompu ? ` en ${partie.fin.an}` : ""; $("n-verdict").textContent = `${FINS[partie.fin.type]}${ou} : ${partie.fin.total} sur 100.`;
  scene?.crise(crise); scene?.bilan(partie.fin, FINS[partie.fin.type] + ou); avancer();
}

/* ---- Défilement → état de la machine ---- */
const sections = [...document.querySelectorAll(".etape")], pistes = [];
function mesurer() { const y = scrollY; sections.forEach((s, i) => { const r = s.getBoundingClientRect(), t = s.querySelector(".texte").getBoundingClientRect(); pistes[i] = { haut: r.top + y, bas: r.bottom + y, tHaut: t.top + y, tBas: t.bottom + y }; }); }
let attente = 0;
const demander = () => { if (!attente) attente = requestAnimationFrame(() => { attente = 0; avancer(); }); };

function avancer() {
  if (!scene || !pistes.length) return;
  const H = innerHeight, y = scrollY, etroit = innerWidth < 860, scenH = etroit ? $("scene").clientHeight : 0, lecture = y + (etroit ? scenH + (H - scenH) * 0.45 : H * 0.55);
  // La vue : fixe pendant qu'on lit une étape, en mouvement dans l'intervalle qui sépare deux textes.
  let vue = 0; for (let i = 0; i < pistes.length - 1; i++) { const a = pistes[i].tBas, b = pistes[i + 1].tHaut; vue += part(lecture, Math.min(a, b - 80), b); }
  // L'action d'une étape : de l'arrivée du texte à la fin de sa lecture.
  const a = pistes.map((p) => part(lecture, p.tHaut - H * 0.05, Math.max(p.tHaut + H * 0.42, p.tBas - H * 0.08)));
  if (calme.matches) { vue = Math.round(vue); for (let i = 0; i < a.length; i++) a[i] = vue >= i ? 1 : 0; }
  scene.maj(...etat(a, vue));
}

function etat(a, vue) {
  const e = { deficit: (DEFICIT0 / pib(2027)) * 100, dette: 108.606, rue: 20, syndicats: 15, annee: 2027, transfert: 0 }, poses = {}, n = choisis.length;
  // 2 : les dossiers sortent un par un, les niveaux suivent
  const q = part(a[2], 0.12, 0.72) * n, k = Math.floor(q), f = lisse(part(q - k, 0.35, 1)), s0 = poser(choisis.slice(0, k)), s1 = poser(choisis.slice(0, Math.min(n, k + 1)));
  choisis.forEach((id, i) => (poses[id] = borne(q - i))); if (n) { e.deficit = mix(s0.pct, s1.pct, f); e.rue = mix(s0.rue, s1.rue, f); e.syndicats = mix(s0.syndicats, s1.syndicats, f); }
  const cumul = (i) => choisis.slice(0, i).reduce((s, id) => { const r = parId[id]; r.type[0] === "R" ? (s.r += r.md) : (s.d -= r.md); return s; }, { r: 0, d: 0 }), c0 = cumul(k), c1 = cumul(k + 1);
  Object.assign(e, { objectif: mix(12, 3, lisse(part(a[1], 0.2, 0.85))), vanR: mix(c0.r, c1.r, f), vanD: mix(c0.d, c1.d, f), tiroir: lisse(part(vue, 1.35, 1.9)) * (1 - lisse(part(vue, 2.15, 2.6))) });
  // 3 et 4 : le vote, puis le levier et la motion
  const enMotion = vue >= 3.5, v = vote(parId[texteVote]), m = motion(parId[texteMotion]), b = enMotion ? part(a[4], 0.4, 0.95) : part(a[3], 0.08, 0.8) * (1 - part(vue, 3.2, 3.48));
  const compte = (seuil, n) => borne(b * (577 + 60) - 30 - seuil, 0, n);
  const voteEtat = enMotion ? { pour: m.voix, abst: 0, contre: 0, motion: true } : { pour: v.pour, abst: v.abstention, contre: v.contre, motion: false };
  Object.assign(e, { balayage: b, pour: compte(0, voteEtat.pour), abst: enMotion ? 289 : compte(v.pour, v.abstention), contre: enMotion ? part(b, 0.1, 0.9) * (577 - m.voix) : compte(v.pour + v.abstention, v.contre), levier: part(a[4], 0.08, 0.36) * (1 - part(vue, 4.1, 4.7)), temoins: part(a[4], 0.25, 0.4) * (1 - part(vue, 4.1, 4.7)) });
  // 5 à 7 : 2027 → 2029, la crise, puis 2030, 2031 et l'élection de 2032
  const A = partie.annees, dernier = A.length - 1, t = a[5] * 2 + part(a[7], 0.02, 0.5) * 3;
  if (a[5] > 0) {
    const i = Math.min(Math.floor(t), dernier), x = A[i], g = Math.min(t - i, 1), fini = i === dernier && (partie.fin.interrompu || i === 4), suivant = A[i + 1] || x;
    const crisePassee = lisse(part(a[6], 0.3, 0.55)), vu = (an) => (an.an === 2029 && partie.avantCrise ? { ...an, pct: mix(partie.avantCrise.pct, an.pct, crisePassee), rue: mix(partie.avantCrise.rue, an.rue, crisePassee), syndicats: mix(partie.avantCrise.syndicats, an.syndicats, crisePassee) } : an), u = vu(x), w = vu(suivant);
    const vide = lisse(part(g, 0.25, 0.6)), plein = lisse(part(g, 0.66, 1)), entree = lisse(part(a[5], 0, 0.08));
    if (fini) { e.deficit = mix(e.deficit, u.pct, entree); e.dette = u.dettePct; e.rue = mix(e.rue, u.rue, entree); e.syndicats = mix(e.syndicats, u.syndicats, entree); e.annee = x.an + (partie.fin.interrompu ? 0 : lisse(part(g, 0.7, 1))); }
    else { e.deficit = mix(mix(e.deficit, u.pct, entree) * (1 - vide), w.pct, plein); e.dette = mix(u.dettePct, w.dettePct, vide); e.rue = mix(mix(e.rue, u.rue, entree), w.rue, plein); e.syndicats = mix(mix(e.syndicats, u.syndicats, entree), w.syndicats, plein); e.annee = x.an + lisse(part(g, 0.6, 0.95)); e.transfert = Math.sin(part(g, 0.2, 0.66) * Math.PI); }
  }
  e.carte = part(a[6], 0.0, 0.34) * (1 - part(vue, 6.1, 6.7)); e.choix = choix; e.bilan = lisse(part(a[7], 0.4, 0.72)) * (1 - part(vue, 7.3, 7.9)); e.tampon = part(a[7], 0.66, 0.92) * (1 - part(vue, 7.35, 7.8));
  return [e, vue, { voteEtat, poses, saisie: vue > 1.7 && vue < 2.3 }];
}

/* ---- Commandes ---- */
function basculer(id, sur = !choisis.includes(id)) { if (sur === choisis.includes(id)) return; choisis = sur ? [...choisis, id] : choisis.filter((x) => x !== id); calculer(true); }
form.addEventListener("change", (e) => basculer(e.target.value, e.target.checked)); form.addEventListener("submit", (e) => e.preventDefault());
$("s-vote").addEventListener("change", (e) => { texteVote = e.target.value; calculer(); });
$("s-motion").addEventListener("change", (e) => { texteMotion = e.target.value; calculer(); });
$("s-crise").addEventListener("change", (e) => { crise = CRISES.find((c) => c.id === e.target.value); calculer(); });
$("choix").addEventListener("change", (e) => { choix = +e.target.value; calculer(); });

const bulle = $("bulle");
function survol(r, e) { bulle.hidden = !r; if (!r) return; bulle.textContent = `${r.nom} : ${md(r.md)}`; bulle.style.transform = `translate(${Math.min(e.clientX + 14, innerWidth - bulle.offsetWidth - 12)}px, ${e.clientY - 46}px)`; }

calculer();
(async () => {
  try {
    const { creerScene } = await import("./scene.js");
    scene = creerScene($("scene"), { reduit: () => calme.matches, surChoix: basculer, surSurvol: survol });
    document.documentElement.classList.add("anime"); scene.crise(crise); calculer(); mesurer(); avancer(); scene.net();
    addEventListener("scroll", demander, { passive: true }); addEventListener("resize", () => { mesurer(); demander(); }); calme.addEventListener("change", demander);
    new ResizeObserver(() => { mesurer(); demander(); }).observe(document.querySelector(".parcours"));
  } catch (e) { // sans WebGL : l'image de partage remplace la machine, les calculs restent actifs
    console.info("Scène 3D indisponible", e?.message); document.documentElement.classList.add("sans-3d"); const i = new Image(1200, 630); i.src = "partage.png"; i.alt = "La machine du jeu : hémicycle miniature, cuves du déficit et de la dette, tiroir de dossiers."; $("scene").replaceChildren(i);
  }
})();
