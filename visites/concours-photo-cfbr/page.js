const $ = (s) => document.querySelector(s), tous = (s) => [...document.querySelectorAll(s)];
const racine = document.documentElement, hote = $("#scene"), sections = tous("main > section"), plaques = sections.map((s) => s.querySelector(".plaque"));
const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), nombre = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, " ");

const webgl = () => { try { const g = document.createElement("canvas").getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } };
if (webgl()) lancer().catch((e) => { console.warn("Scène 3D indisponible", e); racine.classList.remove("en-3d"); $("#echelle").hidden = true; hote.querySelector("canvas")?.remove(); });

async function lancer() {
  const { creerScene, NOTES } = await import("./scene.js");
  racine.classList.add("en-3d");
  const viseur = $("#viseur"), voile = $("#voile"), eclair = $("#eclair"), dit = $("#viseur-dit"), champs = { f: $("#r-focale"), h: $("#r-heure"), lacet: $("#r-lacet"), tangage: $("#r-tangage") };
  let photos = [], ordre = [0, 1, 2, 3, 4], fini = false;
  const pose = (el, k, v) => { if (el[k] !== v) { el[k] = v; return true; } };
  /* Classement */
  const liste = $("#classement"), lignes = [0, 1, 2, 3, 4].map((i) => { const li = document.createElement("li"); li.innerHTML = '<strong></strong><canvas width="168" height="112" aria-hidden="true"></canvas><span></span><div><button type="button">↑</button><button type="button">↓</button></div>'; const [h, b] = li.querySelectorAll("button"); [[h, -1], [b, 1]].forEach(([q, d]) => q.addEventListener("click", () => { if (q.getAttribute("aria-disabled") === "true") return; scene.monter(i, d); q.focus(); })); return li; });
  function classer() { if (!photos.length) return; const actif = document.activeElement; ordre.forEach((i, r) => { const li = lignes[i], p = photos[i], [h, b] = li.querySelectorAll("button"); li.querySelector("strong").textContent = 100 - r; li.querySelector("span").innerHTML = "<b></b> <small></small>"; li.querySelector("b").textContent = p.titre; li.querySelector("small").textContent = `${(NOTES[i][0] + NOTES[i][1]).toFixed(1).replace(".", ",")} / 20`; if (p.mini) li.querySelector("canvas").getContext("2d").drawImage(p.mini, 0, 0); h.setAttribute("aria-label", `Monter « ${p.titre} »`); b.setAttribute("aria-label", `Descendre « ${p.titre} »`); h.setAttribute("aria-disabled", r === 0); b.setAttribute("aria-disabled", r === 4); if (liste.children[r] !== li) liste.insertBefore(li, liste.children[r] || null); }); if (actif && actif !== document.activeElement && liste.contains(actif)) actif.focus(); }
  const scene = creerScene(hote, {
    reduit,
    surVoile(o, teinte, e) { if (pose(voile, "_o", o)) voile.style.opacity = o; if (pose(voile, "_t", teinte)) voile.style.background = teinte; if (pose(eclair, "_o", e)) eclair.style.opacity = e; },
    surCadre(o, c, r, heure) { if (pose(viseur, "_o", o)) viseur.style.opacity = o; const k = `${c.l | 0}|${c.x | 0}|${c.y | 0}`; if (pose(viseur, "_k", k)) Object.assign(viseur.style, { width: `${c.l}px`, height: `${c.h}px`, transform: `translate(${c.x - c.l / 2}px,${c.y - c.h / 2}px)` }); const t = `${Math.round(r.f)} mm, ${heure}`; if (pose(dit, "_t", t)) { dit.textContent = t; $("#d-heure").textContent = heure; } },
    surTirages(p, n) { photos = p; if (n) $("#d-tirages").textContent = n < 5 ? `${n} tirage${n > 1 ? "s" : ""} sur 5, visible${n > 1 ? "s" : ""} dans la suite.` : "Cinq tirages, le maximum : le prochain remplacera le plus ancien."; classer(); },
    surOrdre(o) { ordre = [...o]; classer(); },
    surVue(o) { if ("cadre" in o) { $("#d-cadre").textContent = o.cadre >= 0 ? `« ${o.titre} », vue de cette scène.` : "Toutes ces images sont des vues de cette scène, pas des photos reçues."; return; } champs.lacet.value = o.lacet; champs.tangage.value = o.tangage; },
  });

  /* Appareil */
  champs.f.addEventListener("input", () => { $("#d-focale").textContent = `${champs.f.value} mm`; }); for (const [k, c] of Object.entries(champs)) c.addEventListener("input", () => scene.regler({ [k]: +c.value })); scene.regler({ h: +champs.h.value, f: +champs.f.value, lacet: +champs.lacet.value, tangage: +champs.tangage.value });
  $("#appareil").addEventListener("submit", (e) => { e.preventDefault(); scene.declencher(); if (!reduit) eclair.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 380, easing: "ease-out" }); });
  tous("[data-pivot]").forEach((b) => b.addEventListener("click", () => scene.pivoter(+b.dataset.pivot)));
  tous("[data-cadre]").forEach((b) => b.addEventListener("click", () => scene.feuilleter(+b.dataset.cadre)));
  /* Définition */
  const px = $("#r-px"), verdict = $("#d-verdict"); px.addEventListener("input", () => { const x = +px.value; $("#d-px").textContent = `${nombre(x)} px`; scene.definition(x); const [t, c] = x < 3000 ? ["Alerte : basse résolution, moins de 3 000 pixels.", "bas"] : x < 4960 ? ["Acceptée, sous la taille conseillée.", "moyen"] : ["Taille conseillée atteinte.", ""]; if (verdict.textContent !== t) verdict.textContent = t; verdict.className = `v3d verdict ${c}`; });
  $("#par-note").addEventListener("click", () => scene.noter());

  /* Échelle et défilement */
  const echelle = $("#echelle"), eau = Object.assign(document.createElement("div"), { className: "eau" }); echelle.append(eau); const liens = sections.map((s) => { const a = document.createElement("a"); a.href = `#${s.id}`; a.innerHTML = "<span></span>"; a.firstChild.textContent = s.dataset.court; echelle.append(a); return a; }); echelle.hidden = false;
  let reperes = [], VH = 1, zones = [];
  function mesurer() {
    VH = innerHeight; const W = hote.clientWidth, H = hote.clientHeight, y0 = scrollY; reperes = sections.map((s) => s.getBoundingClientRect().top + y0); reperes.push(document.documentElement.scrollHeight);
    const haute = (p) => p.offsetHeight > VH - (W > 860 ? 60 : 160);
    zones = plaques.map((p, i) => { const l = p.offsetWidth, h = p.offsetHeight, g = p.parentElement.getBoundingClientRect().left + parseFloat(getComputedStyle(p.parentElement).paddingLeft); if (i === 0 && W > 860) return { x: 0, y: 0, l: W, h: H }; if (W <= 860) return { x: 0, y: 52, l: W, h: haute(p) ? VH - 72 : Math.max(150, VH - h - 10 - 52 - 8) }; const x = g + l + 18, d = 84; return { x, y: 62, l: W - x - d, h: VH - 62 - 24 }; });
    // la fenêtre est trop basse pour la plaque : elle défile normalement
    plaques.forEach((p) => { p.style.position = haute(p) ? "static" : ""; }); fini = true; scene.zones((i) => zones[i]); suivre();
  }
  function suivre() {
    if (!fini) return; const y = scrollY, n = sections.length, S = (i) => i <= 0 ? 0 : i >= n ? reperes[n] - VH : reperes[i] - VH * 0.72; let i = 0; while (i < n - 1 && y >= S(i + 1)) i++;
    const p = i + borne((y - S(i)) / (S(i + 1) - S(i)), 0, 0.9999); scene.aller(p); echelle.style.setProperty("--niveau", borne((p + 0.12) / n, 0, 1)); liens.forEach((a, k) => { a.style.bottom = `${2 + (k + 0.12) / n * 96}%`; k === i ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current"); });
  }
  addEventListener("scroll", suivre, { passive: true }); addEventListener("resize", mesurer); new ResizeObserver(mesurer).observe(document.body); document.fonts?.ready.then(mesurer); mesurer();
}
