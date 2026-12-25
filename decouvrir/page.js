import { charger, ko, lienPartage, mesure, parentes, poids, ranger, TELEPHONE, trouve } from "./modele.js";

const $ = (id) => document.getElementById(id), racine = document.documentElement;
const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
function noeud(nom, props = {}, ...enfants) { const n = Object.assign(document.createElement(nom), props); n.append(...enfants); return n; }
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`, borne = (x) => Math.min(1, Math.max(0, x));

/* ---- Thème ---- */
let scene = null;
const bouton = $("theme"), sombre = () => racine.dataset.theme === "sombre";
function dire() { bouton.textContent = sombre() ? "Thème clair" : "Thème sombre"; bouton.setAttribute("aria-pressed", String(sombre())); scene?.theme(sombre()); }
bouton.hidden = false; dire();
bouton.addEventListener("click", () => {
  if (sombre()) delete racine.dataset.theme; else racine.dataset.theme = "sombre";
  try { localStorage.setItem("cosmics-decouvrir-theme", sombre() ? "sombre" : "clair"); } catch { /* navigation privée */ }
  dire();
});

/* ---- Données ---- */
const etat = { mode: "salon", source: "mesure", q: "", plafond: 100, ouvert: null, panier: [], relie: false, vedette: null };
let principal, voisin = null, categories, minuteur = 0;
const parCle = new Map();
const toutes = () => [...principal.apps, ...(etat.relie && voisin ? voisin.apps : [])];
function dit(texte, ou = "etat") { clearTimeout(minuteur); minuteur = setTimeout(() => { $(ou).textContent = texte; }, 60); }
function limite() { if (etat.plafond >= 100) return Infinity; const p = principal.apps.map((a) => poids(a, etat.source)), a = Math.min(...p), b = Math.max(...p); return a * (b / a) ** (etat.plafond / 100) * 1.001; }

function appliquer(vol) {
  const max = limite(), passe = (a) => trouve(a, etat.q, categories) && poids(a, etat.source) <= max;
  const miennes = principal.apps.filter(passe), siennes = (voisin?.apps || []).filter(passe), gardees = etat.relie ? [...miennes, ...siennes] : miennes;
  if (etat.ouvert && !gardees.some((a) => a.cle === etat.ouvert)) ouvrir(null);
  const range = (l) => ranger(l, etat.mode, categories, etat.source), paquets = range(gardees);
  $("plafond-dit").textContent = max === Infinity ? "aucun" : ko(max);
  $("sources").hidden = etat.mode !== "poids";
  scene?.disposer({ mode: etat.mode, seuls: range(miennes), meles: range([...miennes, ...siennes]), voisins: siennes, exclus: [...principal.apps, ...(voisin?.apps || [])].filter((a) => !passe(a)), relie: etat.relie, voisin: voisin?.nom,
    poids: (a) => poids(a, etat.source), ecrire: (a) => ko(poids(a, etat.source)), liens: parentes([...miennes, ...siennes]) }, vol);
  $("paquets").replaceChildren(...paquets.map((g) => noeud("div", {}, noeud("h3", { textContent: g.titre }), noeud("ul", {}, ...g.apps.map((a) => {
    const b = noeud("button", { type: "button" }, a.name, noeud("small", { textContent: ko(poids(a, etat.source)) })); b.dataset.cle = a.cle;
    b.addEventListener("click", () => { ouvrir(a.cle, b); }); return noeud("li", {}, b);
  })))));
  const p = gardees.map((a) => poids(a, etat.source));
  $("bilan").textContent = gardees.length ? `${pluriel(gardees.length, "application")}, dont ${gardees.filter((a) => a.openSource).length} à code ouvert. De ${ko(Math.min(...p))} à ${ko(Math.max(...p))} au chargement.` : "Aucune application ne répond à ces critères.";
  return gardees;
}
function compte(g) { dit(g.length ? `${pluriel(g.length, "application")} sur ${toutes().length}` : "Aucune : élargissez la recherche ou le poids."); }
const adresseFiche = (a) => (a.principal ? `../?app=${encodeURIComponent(a.id)}` : `../?catalog=${encodeURIComponent(a.source.catalogUrl)}&app=${encodeURIComponent(a.id)}`);
const pesee = (a) => (mesure(a) ? `${ko(poids(a))} mesurés, ${ko(poids(a, "estime"))} estimés` : `${ko(poids(a))} estimés`);

/* ---- Fiche d'une œuvre décrochée ---- */
let retour = null;
function ouvrir(cle, depuis) {
  const f = $("fiche"), a = parCle.get(cle); etat.ouvert = a ? cle : null; scene?.ouvrir(etat.ouvert); racine.classList.toggle("ouverte", Boolean(a));
  if (!a) { const dedans = f.contains(document.activeElement); f.hidden = true; if (dedans) (retour?.isConnected ? retour : scene ? $("scene") : $("liste")).focus({ preventScroll: !retour }); retour = null; return; }
  retour = depuis || null;
  const m = a.harness?.measured, mot = () => (etat.panier.includes(cle) ? "Retirer du socle" : "Mettre dans mon magasin");
  const ajout = noeud("button", { type: "button", className: "bouton", textContent: mot() }), ferme = noeud("button", { type: "button", className: "ferme", textContent: "Raccrocher" }), dos = noeud("button", { type: "button", className: "bouton", textContent: "Voir le dos", hidden: !scene });
  ajout.addEventListener("click", () => { basculer(cle); ajout.textContent = mot(); }); ferme.addEventListener("click", () => ouvrir(null)); dos.addEventListener("click", () => scene.retourner());
  const faits = [["Poids", pesee(a)]]; if (m) faits.push(["Sites tiers", String(m.thirdPartyHostCount)]);
  faits.push(["Téléphone", TELEPHONE[a.devices?.mobile?.rating] || "Non précisé"], ["Licence", a.license || "Non précisée"], ["Magasin", a.source.nom]);
  f.replaceChildren(ferme, noeud("h2", { id: "fiche-nom", textContent: a.name }), noeud("p", { textContent: a.tagline }), noeud("dl", {}, ...faits.map(([t, d]) => noeud("div", {}, noeud("dt", { textContent: t }), noeud("dd", { textContent: d })))),
    noeud("div", { className: "suite" }, noeud("a", { className: "bouton plein", href: a.liveUrl, target: "_blank", rel: "noopener", textContent: "Essayer" }), dos, ajout, noeud("a", { className: "bouton", href: adresseFiche(a), textContent: "Fiche complète" })));
  f.hidden = false; dit(`${a.name}, décrochée.`);
  if (depuis) { if (scene) $("entree").scrollIntoView({ behavior: "instant" }); else f.scrollIntoView({ block: "center" }); f.focus({ preventScroll: true }); }
}
addEventListener("keydown", (e) => { if (e.key === "Escape" && etat.ouvert && e.target !== $("scene")) ouvrir(null); });

/* ---- Œuvre de la visite ---- */
function visiter(pas) {
  const l = [...principal.apps].sort((a, b) => (a.featuredRank || 99) - (b.featuredRank || 99)), i = Math.max(0, l.findIndex((a) => a.cle === etat.vedette)), a = l[(i + pas + l.length) % l.length] || l[0];
  etat.vedette = a.cle; scene?.vedette(a.cle);
  $("v-nom").textContent = a.name; $("v-phrase").textContent = a.tagline; $("v-essai").href = a.liveUrl; $("v-fiche").href = adresseFiche(a);
  $("v-tel").textContent = TELEPHONE[a.devices?.mobile?.rating] || "Non précisé"; $("v-points").replaceChildren(...(a.devices?.mobile?.highlights || []).map((t) => noeud("li", { textContent: t })));
  const m = a.harness?.measured; $("v-poids").textContent = `Pour ${a.name} : ${pesee(a)}${m ? `, ${pluriel(m.pcRequests, "requête")}` : ""}.`;
  if (racine.classList.contains("fige")) for (const [id, src] of [["v-pc", a.ecrans.pc], ["v-mobile", a.ecrans.mobile]]) { $(id).hidden = !src; if (src) $(id).src = src; }
}
$("v-avant").addEventListener("click", () => visiter(-1)); $("v-apres").addEventListener("click", () => visiter(1)); $("v-tourne").addEventListener("click", () => scene.retourner());

/* ---- Socle ---- */
function basculer(cle, depuis, garder) {
  const a = parCle.get(cle), la = etat.panier.includes(cle); if (la && garder) return dit(`${a.name} est déjà sur le socle.`);
  etat.panier = la ? etat.panier.filter((k) => k !== cle) : [...etat.panier, cle];
  scene?.panier(etat.panier, depuis); composer(); dit(la ? `${a.name} quitte le socle.` : `${a.name} rejoint votre magasin.`);
}
async function composer() {
  const apps = etat.panier.map((k) => parCle.get(k)), vide = !apps.length; $("mien").hidden = $("copier").hidden = vide; $("une").hidden = !vide;
  $("choisies").replaceChildren(...apps.map((a) => { const b = noeud("button", { type: "button", textContent: "Retirer" }); b.setAttribute("aria-label", `Retirer ${a.name}`); b.addEventListener("click", () => { basculer(a.cle); $("nom").focus(); }); return noeud("li", {}, a.name, b); }));
  if (!vide) $("mien").href = await lienPartage($("nom").value.trim() || "Mon magasin", apps, principal);
}
$("nom").addEventListener("input", composer); $("compose").addEventListener("submit", (e) => e.preventDefault());
$("une").addEventListener("click", () => { etat.panier = principal.apps.filter((a) => a.featured).map((a) => a.cle); scene?.panier(etat.panier); composer().then(() => $("mien").focus({ preventScroll: true })); });
$("copier").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("mien").href); dit("Lien copié.", "etat-lien"); } catch { dit("Copie refusée par le navigateur : ouvrez le magasin et copiez son adresse.", "etat-lien"); } });

/* ---- Salle voisine : le pair déclaré s'il est sur ce site, sinon le catalogue d'exemple du dépôt ---- */
async function inviter() {
  const pair = principal.pairs.find((p) => new URL(p.catalogUrl, location.href).origin === location.origin);
  try { voisin = await charger(pair.catalogUrl); } catch { try { voisin = await charger("../data/peer-demo-store.json"); voisin.exemple = true; } catch { return; } }
  for (const a of voisin.apps) parCle.set(a.cle, a);
  const l = parentes([...principal.apps, ...voisin.apps]).length;
  $("f-nom").textContent = voisin.nom; $("f-phrase").textContent = `${pluriel(voisin.apps.length, "œuvre")}${l ? `, dont ${l} issue${l > 1 ? "s" : ""} d’un dépôt déjà présent chez nous` : ""}. Un cadre noir marque ici celles qui viennent d’ailleurs.${voisin.exemple ? " Catalogue d’exemple, fourni avec le projet." : ""}`;
  $("c-relie").hidden = false; appliquer(false);
}
$("relie").addEventListener("change", (e) => {
  etat.relie = e.target.checked; if (!etat.relie) { etat.panier = etat.panier.filter((k) => parCle.get(k).principal); scene?.panier(etat.panier); composer(); } appliquer(false); compte(toutes());
});

/* ---- Le défilement conduit la visite ---- */
const etapes = Object.fromEntries([...document.querySelectorAll("[data-etape]")].map((n) => [n.dataset.etape, n]));
let demande = 0;
function defiler() {
  demande = 0; const h = innerHeight, axe = innerWidth <= 760 ? 0.73 : 0.5, r = {}; for (const k in etapes) { const b = etapes[k].getBoundingClientRect(); r[k] = (h * axe - (b.top + b.height / 2)) / h; } // 0 quand le cartel est à sa place
  const de = (k, a, b) => borne((r[k] - a) / (b - a)), c = (k) => (etapes[k].classList.contains("droite") ? -1 : 1);
  if (etat.ouvert && scrollY > h * 0.45) ouvrir(null);
  scene.defiler({ q1: de("v0", -0.85, -0.15) * (1 - de("v2", 0.3, 0.8)), q2: de("v1", -0.75, -0.1), q3: de("v2", -0.75, -0.1), cote: c("v0") + (c("v1") - c("v0")) * de("v1", -0.8, -0.2) + (c("v2") - c("v1")) * de("v2", -0.8, -0.2),
    trajet: de("f0", -0.7, 0.1) * (1 - de("f2", -0.75, -0.05)), porte: de("f0", -0.2, 0.65), mele: de("f2", -0.75, -0.02) * (1 - de("m0", -0.9, -0.3)), mien: de("m0", -0.75, -0.1) });
}

/* ---- Départ ---- */
try {
  principal = await charger("../data/store.json");
  for (const a of principal.apps) { a.principal = true; parCle.set(a.cle, a); }
  categories = new Map(principal.categories.filter((c) => c.id !== "all").map((c) => [c.id, c.label]));
  $("nombre").textContent = principal.apps.length;
  const dates = principal.apps.map((a) => a.harness?.measured?.capturedAt).filter(Boolean).sort();
  if (dates.length) $("date-mesure").textContent = `Les poids mesurés datent du ${new Date(dates.at(-1)).toLocaleDateString("fr-FR", { dateStyle: "long" })}. Le poids estimé est déclaré par le catalogue : il peut être très éloigné de la mesure.`;
  $("regie").hidden = $("compose").hidden = false; document.querySelector(".paire").hidden = false;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) throw 0;
    const { creerScene } = await import("./scene.js"), hote = $("scene"); racine.classList.add("en-3d"); if (reduit) racine.classList.add("fige");
    const marges = () => { const s = $("entree").getBoundingClientRect().top; return { haut: $("titre").getBoundingClientRect().bottom - s, bas: $("entree").getBoundingClientRect().bottom - $("regie").getBoundingClientRect().top }; };
    scene = creerScene(hote, { reduit, marges, surChoix: (c) => ouvrir(c), surDepot: (c, p) => basculer(c, p, true), surVise: (c) => dit(parCle.get(c).name) });
    hote.scene3d = scene; hote.tabIndex = 0; hote.setAttribute("role", "application"); hote.setAttribute("aria-label", "Hall d’exposition en 3D. Flèches gauche et droite pour choisir une œuvre, Entrée pour la décrocher, R pour la retourner, A pour la poser sur le socle, Échap pour raccrocher.");
    new ResizeObserver(() => scene.cadrer()).observe($("regie"));
    scene.theme(sombre()); $("v-tourne").hidden = false;
    if (!reduit) { const suivre = () => { demande ||= requestAnimationFrame(defiler); }; addEventListener("scroll", suivre, { passive: true }); addEventListener("resize", suivre); suivre(); }
  } catch (x) { racine.classList.remove("en-3d"); racine.classList.add("fige", "sans-3d"); scene = null; if (x) console.info(String(x)); }
  visiter(0); appliquer(false); inviter();
  const regie = $("regie"); regie.addEventListener("submit", (e) => e.preventDefault());
  regie.addEventListener("input", (e) => {
    const { name, value, id } = e.target; if (etat.ouvert) ouvrir(null);
    if (name) { etat[name] = value; compte(appliquer(true)); }
    if (id === "recherche") { etat.q = value; compte(appliquer(false)); }
    if (id === "plafond") { etat.plafond = Number(value); compte(appliquer(false)); }
  });
} catch { $("bilan").append(" Le catalogue n’a pas pu être lu ici."); }
