// Modèle réduit pour la page de présentation : les effets des réformes et des crises du jeu, à l'intensité standard.
// Simplifié et ludique, comme le jeu ; chiffres et effets en cours de vérification.
// Aucun groupe politique ici : seulement des totaux de voix, selon l'état de la rue.

// Tensions suivies : précaires, fonctionnaires, retraités, salariés du privé, indépendants (0 à 100).
const DEPART = [30, 20, 10, 25, 15];
export const RUE0 = 20, SYNDICATS0 = 15, SIEGES = 577, MAJORITE = 289;
const RECETTES = 971.85, DEPENSES = 1144.4, CHARGE = 59.4, DETTE = 3300, IMPOT_SOCIETES = 65;
export const pib = (an) => 2950 * 1.03 ** (an - 2026);
export const DEFICIT0 = DEPENSES - RECETTES;

// v : [seuil de rue, pour, contre, abstention] ; m : voix de la motion de censure selon la rue
// (≤ 60, ≤ 70, ≤ 90, > 90), pour le premier 49.3 de l'année puis pour les suivants.
const R = (id, nom, type, md, t, v, m) => ({ id, nom, type, md, t, v, m });
export const REFORMES = [
  R("tva", "Hausse TVA (+1 pt)", "R+", 9, [35, 0, 0, 20, 0], [[0, 166, 382, 29], [80, 146, 382, 49]], [[335, 382, 382, 392], [382, 382, 382, 392]]),
  R("isf", "Rétablir ISF « Climat »", "R+", 4, [-10, 0, 0, 0, 30], [[0, 193, 47, 337]], [[0, 47, 189, 199], [47, 47, 189, 199]]),
  R("ferie", "Suppression d’un jour férié", "R+", 2.5, [0, 25, 0, 25, 0], [[0, 213, 335, 29], [80, 193, 335, 49]], [[335, 335, 335, 345], [335, 335, 335, 345]]),
  R("superprofits", "Taxe superprofits", "R+", 3, [-15, 0, 0, 0, 35], [[0, 364, 47, 166], [60, 335, 47, 195]], [[0, 47, 47, 57], [47, 47, 47, 57]]),
  R("carbone", "Hausse taxe carbone", "R+", 4, [45, 0, 0, 45, 0], [[0, 166, 189, 222], [80, 146, 189, 242]], [[142, 189, 382, 392], [189, 189, 382, 392]]),
  R("fraude", "Plan fraude fiscale", "R+", 1.5, [-10, 0, 0, -10, 0], [[0, 577, 0, 0], [60, 548, 0, 29], [80, 528, 0, 49]], [[0, 0, 0, 10], [0, 0, 0, 10]]),
  R("flat", "Flat tax (25 %)", "R+", 10, [30, 0, 10, 15, -20], [[0, 0, 530, 47]], [[335, 364, 364, 374], [364, 364, 364, 374]]),
  R("supertva", "TVA unique (20 %)", "R+", 45, [50, 0, 30, 40, 0], [[0, 0, 577, 0]], [[335, 411, 411, 421], [411, 411, 411, 421]]),
  R("patrimoine", "Taxe patrimoine 1 % (> 1 M€)", "R+", 35, [-10, 0, 20, 0, 50], [[0, 193, 384, 0]], [[142, 218, 218, 228], [218, 218, 218, 228]]),
  R("niches", "Fin des niches sociales", "R+", 50, [25, 0, 0, 10, 35], [[0, 193, 213, 171]], [[0, 47, 189, 199], [47, 47, 189, 199]]),
  R("cotisations", "Zéro cotisations patronales", "R-", -80, [10, 0, 0, -10, -40], [[0, 47, 193, 337]], [[193, 193, 335, 345], [193, 193, 335, 345]]),
  R("retraites", "Désindexation des retraites", "D-", 5, [0, 0, 50, 0, 0], [[0, 166, 411, 0], [80, 146, 411, 20]], [[335, 411, 411, 421], [411, 411, 411, 421]]),
  R("chomage", "Réforme chômage", "D-", 2, [40, 0, 0, 0, 0], [[0, 213, 193, 171], [80, 193, 193, 191]], [[193, 193, 335, 345], [193, 193, 335, 345]]),
  R("defense", "Coupe budget défense", "D-", 6, [0, 15, 0, 0, 0], [[0, 0, 384, 193]], [[142, 218, 411, 421], [218, 218, 411, 421]]),
  R("desendettement", "Désendettement éclair", "D-", 0, [0, 0, -5, 0, -10], [[0, 242, 0, 335], [60, 213, 0, 364], [80, 193, 0, 384]], [[0, 0, 335, 345], [0, 0, 335, 345]]),
  R("indice", "Revalorisation du point d’indice (+1 %)", "D+", -4, [0, -20, 0, 0, 0], [[0, 530, 47, 0], [60, 501, 47, 29], [80, 481, 47, 49]], [[0, 47, 47, 57], [47, 47, 47, 57]]),
  R("smic", "SMIC de convergence", "D+", -80, [-40, 0, 0, -20, 30], [[0, 193, 213, 171]], [[0, 47, 189, 199], [47, 47, 189, 199]]),
];
export const parId = Object.fromEntries(REFORMES.map((r) => [r.id, r]));

export const CRISES = [
  { id: "taux", nom: "L’envolée des taux", cout: 15, choix: [{ nom: "Austérité immédiate", md: -15, t: [20, 20, 0, 0, 0] }, { nom: "Ignorer et laisser filer", md: 0, t: [0, 0, 5, 0, 0] }] },
  { id: "energie", nom: "Choc énergétique", cout: 0, choix: [{ nom: "Bouclier tarifaire total", md: 20, t: [-10, 0, 0, -5, 0] }, { nom: "Laisser faire le marché", md: 0, t: [60, 0, 0, 50, 0] }] },
  { id: "cyber", nom: "Cyberattaque massive", cout: 3, choix: [{ nom: "Ponctionner culture et sport", md: 0, t: [0, 10, 0, 0, 0] }, { nom: "Réparation lente", md: 0, t: [0, 0, 20, 0, 0] }] },
  { id: "maires", nom: "La fronde des maires", cout: 0, choix: [{ nom: "Lâcher du lest", md: 2, t: [0, -5, 0, 0, 0] }, { nom: "Passer en force (décret)", md: 0, t: [0, 15, 0, 0, 0] }] },
  { id: "demission", nom: "La grande démission", cout: 0, choix: [{ nom: "Revalorisation", md: 5, t: [0, -20, 0, 0, 0] }, { nom: "Recrutement contractuel", md: 0, t: [0, 25, 10, 0, 0] }] },
];

const borne = (x, a = 0, b = 100) => Math.min(b, Math.max(a, x));
const rueDe = (t) => t[0] * 0.7 + t[3] * 0.3, syndicatsDe = (t) => t[1] * 0.5 + t[3] * 0.3 + t[2] * 0.2;
const bouge = (t, d) => t.map((x, i) => borne(x + d[i]));

export function vote(r, rue = RUE0) {
  const [, pour, contre, abstention] = r.v.findLast((l) => l[0] === 0 || rue > l[0]);
  return { pour, contre, abstention, adopte: pour > contre };
}
export function motion(r, rue = RUE0, dejaUtilises = 0) {
  const voix = r.m[dejaUtilises ? 1 : 0][rue > 90 ? 3 : rue > 70 ? 2 : rue > 60 ? 1 : 0];
  return { voix, renverse: voix >= MAJORITE };
}

/** Effet immédiat d'une pile de réformes en 2027, sans passer par le vote. */
export function poser(ids) {
  let t = DEPART, recettes = 0, depenses = 0;
  for (const id of ids) { const r = parId[id]; t = bouge(t, r.t); if (r.type[0] === "R") recettes += r.md; else depenses -= r.md; }
  const deficit = DEFICIT0 + depenses - recettes;
  return { recettes: RECETTES + recettes, depenses: DEPENSES + depenses, deficit, pct: (deficit / pib(2027)) * 100, rue: ids.length ? rueDe(t) : RUE0, syndicats: ids.length ? syndicatsDe(t) : SYNDICATS0 };
}

const note = (v, mieux, pire, max) => Math.round(borne((v - pire) / (mieux - pire), 0, 1) * max);

/**
 * Un mandat d'exemple : les réformes que l'Assemblée adopte passent en 2027, les autres par 49.3 (trois par an au plus),
 * et une seule crise tombe, en 2029. Dans le jeu, le tirage est aléatoire et l'ordre appartient au joueur.
 */
export function mandat(ids, crise, choix) {
  let an = 2027, dette = DETTE, t = DEPART, rue = RUE0, syndicats = SYNDICATS0, recettes = RECETTES, societes = IMPOT_SOCIETES, fixes = DEPENSES - CHARGE, charge = CHARGE, ponctuel = 0, forces = 0;
  const annees = [], journal = [], etat = () => { const d = fixes + charge + ponctuel - recettes; return { an, deficit: d, pct: (d / pib(an)) * 100, dettePct: (dette / pib(an)) * 100, rue, syndicats }; };
  const indices = () => { rue = rueDe(t); syndicats = syndicatsDe(t); };
  const appliquer = (r) => { t = bouge(t, r.t); indices(); if (r.type[0] === "R") recettes += r.md; else fixes -= r.md; };
  const debut = etat();
  const finir = (type) => {
    const e = etat(), social = Math.max(rue, syndicats), lignes = [
      { nom: "Déficit final", max: 50, points: note(e.pct, 3, Math.max(debut.pct, 4), 50) },
      { nom: "Trajectoire de la dette", max: 20, points: note(e.dettePct - debut.dettePct, -5, 10, 20) },
      { nom: "Climat social", max: 20, points: note(social, 20, 80, 20) },
      { nom: "Recours au 49.3", max: 10, points: Math.max(0, 10 - 2 * forces) },
    ];
    let total = lignes.reduce((s, l) => s + l.points, 0); const interrompu = !["reussi", "manque"].includes(type);
    if (interrompu) total -= Math.ceil(total / 2);
    return { annees, journal, fin: { type, an, lignes, total, interrompu, forces, ...e } };
  };
  const enAttente = [];
  for (const id of ids) { const r = parId[id]; if (vote(r, rue).adopte) { appliquer(r); journal.push({ id, an, voie: "vote" }); } else enAttente.push(r); }
  let avantCrise = null;
  for (;;) {
    for (let n = 0; n < 3 && enAttente.length; n++) {
      const r = enAttente.shift(), m = motion(r, rue, n); forces++; journal.push({ id: r.id, an, voie: "49.3", voix: m.voix });
      if (m.renverse) { annees.push(etat()); return { avantCrise, ...finir("censure") }; }
      appliquer(r);
    }
    annees.push(etat());
    const d = etat().deficit; dette += d; const ratio = (dette / pib(an)) * 100;
    if (ratio > 140) return { avantCrise, ...finir("dette") };
    if (rue >= 95) return { avantCrise, ...finir("explosion") };
    if (an >= 2031) return { avantCrise, ...finir((d / pib(an)) * 100 <= 3 ? "reussi" : "manque") };
    charge = dette * (0.018 + Math.max(0, (dette - 3500) / 500) * 0.005); ponctuel = 0;
    if (t[4] > 50) { const perte = Math.min(societes, (t[4] - 50) * 0.25); societes -= perte; recettes -= perte; }
    if (syndicats > 60) ponctuel += (syndicats - 60) * 0.2;
    an++;
    if (an === 2029 && crise) {
      avantCrise = etat(); const c = crise.choix[choix];
      ponctuel += crise.cout + c.md; t = bouge(t, c.t); indices();
    }
  }
}
export const FINS = {
  reussi: "Mandat réussi", manque: "Mandat terminé, objectif manqué", censure: "Gouvernement renversé", explosion: "Explosion sociale", dette: "Crise de la dette",
};
