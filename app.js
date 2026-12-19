const state = {
  primaryCatalog: null,
  harness: null,
  stores: new Map(), // storeId -> { id, name, owner, catalogUrl, trust, enabled, apps, categories }
  category: 'all',
  query: '',
  facets: new Set(),
  heroIndex: 0,
  activeApp: null,
  liveIframeLoaded: false,
};

const HOSTING_LABELS = {
  github_pages: 'GitHub Pages',
  shared_hosting: 'Espace mutualisé',
  vps: 'VPS',
  local: 'Local / Hors-ligne',
};

const RATING_LABELS = {
  optimal: 'Optimal',
  bon: 'Bon',
  'a-ameliorer': 'À améliorer (PR bienvenue)',
};

const normalize = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function resolveUrl(relPath, baseCatalogUrl) {
  if (!relPath) return '';
  try {
    const absBase = new URL(baseCatalogUrl, location.href);
    return new URL(relPath, absBase).href;
  } catch {
    return relPath;
  }
}

function validateCatalog(data) {
  if (!data || typeof data !== 'object') throw new Error('JSON invalide');
  if (!data.store?.id || !data.store?.name || !Array.isArray(data.apps)) {
    throw new Error('Schéma cosmics-store/1.0 invalide (store.id, store.name ou apps manquant)');
  }
  return true;
}

function hydrateStoreEntry(data, catalogUrl, trust = 'verified', enabled = true) {
  validateCatalog(data);
  const storeMeta = {
    id: data.store.id,
    name: data.store.name,
    owner: data.store.owner?.name || 'Communauté',
    catalogUrl,
    trust,
    enabled,
    categories: data.categories || [],
    apps: data.apps.map((app) => ({
      ...app,
      _federatedKey: `${data.store.id}::${app.id}`,
      _sourceStore: {
        id: data.store.id,
        name: data.store.name,
        owner: data.store.owner?.name || 'Communauté',
        trust,
        catalogUrl,
      },
      iconUrl: app.iconUrl ? resolveUrl(app.iconUrl, catalogUrl) : '',
      screenshots: app.screenshots
        ? {
            pc: resolveUrl(app.screenshots.pc, catalogUrl),
            mobile: resolveUrl(app.screenshots.mobile, catalogUrl),
            capturedAt: app.screenshots.capturedAt,
          }
        : null,
    })),
  };
  state.stores.set(storeMeta.id, storeMeta);
  return storeMeta;
}

async function fetchAndRegisterPeer(peer, enabled = false) {
  try {
    const res = await fetch(peer.catalogUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return hydrateStoreEntry(data, peer.catalogUrl, peer.trust || 'community', enabled);
  } catch (err) {
    console.warn(`Store pair ignoré (${peer.catalogUrl}):`, err.message);
    return null;
  }
}

function getAllActiveApps() {
  const result = [];
  for (const s of state.stores.values()) {
    if (s.enabled) result.push(...s.apps);
  }
  return result;
}

function getMergedCategories() {
  const map = new Map();
  for (const s of state.stores.values()) {
    for (const c of s.categories) {
      if (!map.has(c.id)) map.set(c.id, c);
    }
  }
  return [...map.values()];
}

async function loadData(catalogUrl = './data/store.json') {
  const [storeRes, harnessRes] = await Promise.all([
    fetch(catalogUrl),
    fetch('./data/harness.json'),
  ]);
  if (!storeRes.ok) throw new Error(`Impossible de charger ${catalogUrl}`);
  const primaryData = await storeRes.json();
  state.primaryCatalog = primaryData;
  if (harnessRes.ok) state.harness = await harnessRes.json();

  state.stores.clear();
  hydrateStoreEntry(primaryData, catalogUrl, 'verified', true);

  // Pre-register declared peers (disabled by default so user chooses to federate)
  const peers = primaryData.federation?.peers || [];
  await Promise.all(peers.map((peer) => fetchAndRegisterPeer(peer, false)));

  renderHeader();
  renderFederationList();
  renderCategories();
  renderHero();
  renderStats();
  renderApps();
  renderHarnessModal();
}

function renderHeader() {
  const { store } = state.primaryCatalog;
  const activeCount = [...state.stores.values()].filter((s) => s.enabled).length;
  document.getElementById('store-name').textContent = store.name;
  document.getElementById('store-owner-badge').textContent =
    activeCount > 1
      ? `Mode fédéré · ${activeCount} stores actifs`
      : `Par ${store.owner.name} · Open Source`;
  document.title = `${store.name} — Webapps Open Source PC & Mobile`;
}

function renderFederationList() {
  const container = document.getElementById('federation-list');
  container.innerHTML = '';

  for (const s of state.stores.values()) {
    const label = document.createElement('label');
    label.className = 'fed-item';
    label.innerHTML = `
      <input type="checkbox" ${s.enabled ? 'checked' : ''} data-store-id="${escapeHtml(s.id)}">
      <div>
        <strong>${escapeHtml(s.name)}</strong>
        <small>${s.apps.length} app${s.apps.length > 1 ? 's' : ''} · ${escapeHtml(s.owner)}</small>
      </div>
    `;
    label.querySelector('input').addEventListener('change', (e) => {
      s.enabled = e.target.checked;
      renderHeader();
      renderCategories();
      renderStats();
      renderApps();
    });
    container.appendChild(label);
  }
}

function renderCategories() {
  const container = document.getElementById('category-list');
  const categories = getMergedCategories();
  const apps = getAllActiveApps();
  container.innerHTML = '';

  for (const cat of categories) {
    const count =
      cat.id === 'all' ? apps.length : apps.filter((a) => a.category === cat.id).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-btn';
    btn.setAttribute('aria-pressed', String(state.category === cat.id));
    btn.innerHTML = `<span>${cat.icon || '•'} ${cat.label}</span><span class="cat-count">${count}</span>`;
    btn.addEventListener('click', () => {
      state.category = cat.id;
      renderCategories();
      renderApps();
    });
    container.appendChild(btn);
  }
}

function getEffectiveSizeKb(app) {
  return Math.round(app.harness.measured?.pcTransferredKb ?? app.harness.estimatedSizeKb ?? 0);
}

function renderHero() {
  const featured = getAllActiveApps()
    .filter((a) => a.featured)
    .sort((a, b) => (a.featuredRank || 99) - (b.featuredRank || 99));
  if (!featured.length) return;

  const app = featured[state.heroIndex % featured.length];
  const iconEl = document.getElementById('hero-icon');
  setAppIconElement(iconEl, app);

  document.getElementById('hero-app-title').textContent = app.name;
  document.getElementById('hero-app-tagline').textContent = app.tagline;
  document.getElementById('hero-app-desc').textContent = app.description;
  document.getElementById('hero-hosting-pill').textContent = app.hosting.github_pages.compatible
    ? 'GitHub Pages · Statique'
    : 'Auto-hébergeable';

  const sizeLabel = app.harness.measured
    ? `${Math.round(app.harness.measured.pcTransferredKb)} Ko mesurés`
    : `~${app.harness.estimatedSizeKb} Ko`;
  document.getElementById('hero-footprint-pill').textContent = `${sizeLabel} · ${app.harness.footprint}`;

  document.getElementById('hero-open-btn').href = app.liveUrl;
  document.getElementById('hero-repo-btn').href = app.repoUrl;
  document.getElementById('hero-details-btn').onclick = () => openAppModal(app);

  // Real PC & Mobile screenshots
  document.getElementById('hero-pc-url').textContent = app.liveUrl.replace(/^https?:\/\//, '');
  document.getElementById('hero-pc-title').textContent = `${app.name} sur PC`;
  document.getElementById('hero-pc-rating').textContent = RATING_LABELS[app.devices.pc.rating] || 'Compatible';
  document.getElementById('hero-mobile-rating').textContent =
    RATING_LABELS[app.devices.mobile.rating] || 'Compatible';

  const pcImg = document.getElementById('hero-pc-img');
  const mobImg = document.getElementById('hero-mobile-img');
  if (app.screenshots?.pc) {
    pcImg.src = app.screenshots.pc;
    pcImg.alt = `Capture PC de ${app.name}`;
  }
  if (app.screenshots?.mobile) {
    mobImg.src = app.screenshots.mobile;
    mobImg.alt = `Capture Mobile de ${app.name}`;
  }

  // Switcher tabs
  const switcher = document.getElementById('hero-switcher');
  switcher.innerHTML = '';
  featured.forEach((item, idx) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'hero-tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(idx === state.heroIndex));
    tab.textContent = item.name;
    tab.addEventListener('click', () => {
      state.heroIndex = idx;
      renderHero();
    });
    switcher.appendChild(tab);
  });
}

function renderStats() {
  const apps = getAllActiveApps();
  const ghPages = apps.filter((a) => a.hosting.github_pages.compatible).length;
  const forkable = apps.filter((a) => a.forkable).length;
  const sizes = apps.map(getEffectiveSizeKb).sort((a, b) => a - b);
  const median = sizes[Math.floor(sizes.length / 2)] || 0;

  document.getElementById('stat-apps').textContent = apps.length;
  document.getElementById('stat-ghpages').textContent = `${ghPages} / ${apps.length}`;
  document.getElementById('stat-forkable').textContent = `${forkable} projets`;
  document.getElementById('stat-median-size').textContent = `${median} Ko`;
}

function matchesFacets(app) {
  for (const facet of state.facets) {
    if (['github_pages', 'shared_hosting', 'vps', 'local'].includes(facet)) {
      if (!app.hosting[facet]?.compatible) return false;
    } else if (facet === 'mobile_optimal') {
      if (app.devices.mobile.rating !== 'optimal') return false;
    } else if (facet === 'forkable') {
      if (!app.forkable) return false;
    } else if (facet === 'lightweight') {
      if (app.harness.estimatedSizeKb > 150) return false;
    }
  }
  return true;
}

function renderApps() {
  const grid = document.getElementById('apps-grid');
  const q = normalize(state.query);
  const catMap = new Map(getMergedCategories().map((c) => [c.id, c.label]));
  const multipleStoresActive = [...state.stores.values()].filter((s) => s.enabled).length > 1;

  const filtered = getAllActiveApps().filter((app) => {
    if (state.category !== 'all' && app.category !== state.category) return false;
    if (!matchesFacets(app)) return false;
    if (q) {
      const hay = normalize(
        [
          app.name,
          app.tagline,
          app.description,
          app._sourceStore.name,
          catMap.get(app.category),
          ...app.stack,
          app.harness.privacy,
          ...Object.entries(app.hosting)
            .filter(([, v]) => v.compatible)
            .map(([k]) => HOSTING_LABELS[k]),
        ].join(' ')
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  grid.innerHTML = '';
  for (const app of filtered) {
    const card = document.createElement('article');
    card.className = 'app-card';

    const compatibleHosts = Object.entries(app.hosting)
      .filter(([, v]) => v.compatible)
      .map(([k]) => `<span class="host-chip">${HOSTING_LABELS[k]}</span>`)
      .join('');

    const pcClass = app.devices.pc.rating === 'optimal' ? 'optimal' : '';
    const mobClass =
      app.devices.mobile.rating === 'optimal'
        ? 'optimal'
        : app.devices.mobile.rating === 'a-ameliorer'
          ? 'warn'
          : '';

    const measuredText = app.harness.measured
      ? `Mesuré : ${Math.round(app.harness.measured.pcTransferredKb)} Ko · Mobile ${app.harness.measured.mobileOverflowPx}px débord.`
      : `Harnais : ~${app.harness.estimatedSizeKb} Ko · ${app.harness.speed}`;

    const visualHtml = app.screenshots?.pc
      ? `
      <div class="card-visual" data-open-visual="${escapeHtml(app._federatedKey)}" title="Voir la fiche PC & Mobile">
        ${multipleStoresActive ? `<span class="card-source-pill">${escapeHtml(app._sourceStore.name)}</span>` : ''}
        <img class="card-shot-pc" src="${app.screenshots.pc}" alt="Capture PC de ${escapeHtml(app.name)}" loading="lazy">
        ${app.screenshots.mobile ? `<img class="card-shot-mobile" src="${app.screenshots.mobile}" alt="Capture Mobile de ${escapeHtml(app.name)}" loading="lazy">` : ''}
      </div>`
      : '';

    card.innerHTML = `
      ${visualHtml}
      <div class="app-card-head">
        ${appIconMarkup(app)}
        <div class="app-card-meta">
          <h3>${escapeHtml(app.name)}</h3>
          <span class="app-card-cat">${escapeHtml(catMap.get(app.category) || app.category)} · ${app.forkable ? 'Open Source' : 'Export ouvert'}</span>
        </div>
      </div>
      <p class="app-card-tagline">${escapeHtml(app.tagline)}</p>
      <div class="device-row">
        <span class="device-badge ${pcClass}">🖥 PC : ${RATING_LABELS[app.devices.pc.rating] || 'OK'}</span>
        <span class="device-badge ${mobClass}">📱 Mobile : ${RATING_LABELS[app.devices.mobile.rating] || 'OK'}</span>
      </div>
      <div class="hosting-chips">${compatibleHosts}</div>
      <div class="harness-line">${escapeHtml(measuredText)}</div>
      <div class="app-card-actions">
        <a class="btn-primary-sm" href="${app.liveUrl}" target="_blank" rel="noopener">Ouvrir ↗</a>
        <button type="button" class="btn-outline" data-details-id="${escapeHtml(app._federatedKey)}">Fiche</button>
        <a class="btn-ghost" href="${app.repoUrl}" target="_blank" rel="noopener" title="Voir sur GitHub">GitHub</a>
      </div>
    `;

    card.querySelector('[data-details-id]').addEventListener('click', () => openAppModal(app));
    card.querySelector('[data-open-visual]')?.addEventListener('click', () => openAppModal(app));
    grid.appendChild(card);
  }

  const hasFilters = state.category !== 'all' || state.facets.size > 0 || state.query.length > 0;
  document.getElementById('results-count').textContent = `${filtered.length} application${filtered.length > 1 ? 's' : ''}`;
  document.getElementById('reset-filters-btn').hidden = !hasFilters;
  document.getElementById('empty-state').hidden = filtered.length > 0;
}

function openAppModal(app) {
  state.activeApp = app;
  state.liveIframeLoaded = false;

  const modal = document.getElementById('app-modal');
  const icon = document.getElementById('modal-app-icon');
  setAppIconElement(icon, app);

  document.getElementById('modal-app-name').textContent = app.name;
  document.getElementById('modal-app-license').textContent = `${app.license} · ${app._sourceStore.name}`;
  document.getElementById('modal-app-tagline').textContent = app.tagline;
  document.getElementById('modal-app-desc').textContent = app.description;

  document.getElementById('modal-live-link').href = app.liveUrl;
  document.getElementById('modal-repo-link').href = app.repoUrl;
  const forkLink = document.getElementById('modal-fork-link');
  forkLink.href = `${app.repoUrl.replace(/\/$/, '')}/fork`;
  forkLink.hidden = !app.forkable;

  // PC & Mobile Showcase
  document.getElementById('modal-pc-rating').textContent = RATING_LABELS[app.devices.pc.rating] || 'Compatible';
  document.getElementById('modal-mobile-rating').textContent = RATING_LABELS[app.devices.mobile.rating] || 'Compatible';
  document.getElementById('modal-pc-url').textContent = app.liveUrl.replace(/^https?:\/\//, '');

  renderStaticViewports(app);

  document.getElementById('modal-pc-highlights').innerHTML = app.devices.pc.highlights
    .map((h) => `<li>${escapeHtml(h)}</li>`)
    .join('');
  document.getElementById('modal-mobile-highlights').innerHTML = app.devices.mobile.highlights
    .map((h) => `<li>${escapeHtml(h)}</li>`)
    .join('');

  const iframeBtn = document.getElementById('toggle-live-iframe');
  iframeBtn.textContent = "Charger l'aperçu interactif en direct (iframe)";

  // Hosting matrix
  document.getElementById('modal-hosting-grid').innerHTML = Object.entries(app.hosting)
    .map(([key, info]) => {
      const cls = !info.compatible ? 'no' : info.level === 'partiel' ? 'partial' : 'ok';
      const badge = !info.compatible ? 'Non compatible' : info.level === 'partiel' ? 'Partiel' : info.level === 'export' ? 'Export statique' : 'Natif';
      return `
        <div class="hosting-card ${cls}">
          <div class="hosting-card-head">
            <strong>${HOSTING_LABELS[key]}</strong>
            <span class="pill">${badge}</span>
          </div>
          <p>${escapeHtml(info.note)}</p>
        </div>
      `;
    })
    .join('');

  // Harness metrics (include real measured metrics when available)
  const m = app.harness.measured;
  const sizeDisplay = m
    ? `${Math.round(m.pcTransferredKb)} Ko mesurés (${m.pcRequests} req.)`
    : `${app.harness.footprint} (~${app.harness.estimatedSizeKb} Ko)`;

  document.getElementById('modal-harness-metrics').innerHTML = `
    <div class="h-metric"><span>Poids / Empreinte</span><strong>${escapeHtml(sizeDisplay)}</strong></div>
    <div class="h-metric"><span>Vitesse</span><strong>${escapeHtml(app.harness.speed)}</strong></div>
    <div class="h-metric"><span>Dépendances</span><strong>${escapeHtml(app.harness.dependencies)}</strong></div>
    <div class="h-metric"><span>Confidentialité</span><strong>${escapeHtml(app.harness.privacy)}</strong></div>
  `;

  const securityBadges = [...app.harness.security];
  if (m) {
    securityBadges.unshift(`Capture vérifiée le ${m.capturedAt} (HTTP ${m.httpStatus})`);
    securityBadges.push(`Mobile : ${m.mobileOverflowPx}px débordement`);
    securityBadges.push(`${m.thirdPartyHostCount} hôte(s) tiers`);
  }

  document.getElementById('modal-security-tags').innerHTML = securityBadges
    .map((s) => `<span class="pill pill-accent">✓ ${escapeHtml(s)}</span>`)
    .join('');

  // Contribute & Customize
  document.getElementById('modal-customize-tip').textContent = app.contribute.customizeTip;
  document.getElementById('modal-good-for').innerHTML = app.contribute.goodFor
    .map((g) => `<li>${escapeHtml(g)}</li>`)
    .join('');
  document.getElementById('modal-stack-tags').innerHTML = app.stack
    .map((t) => `<span class="pill">${escapeHtml(t)}</span>`)
    .join('');

  modal.showModal();
}

function renderStaticViewports(app) {
  const pcVp = document.getElementById('modal-pc-viewport');
  const mobVp = document.getElementById('modal-mobile-viewport');

  if (app.screenshots?.pc) {
    pcVp.classList.add('has-shot');
    pcVp.innerHTML = `<img class="modal-shot-pc" src="${app.screenshots.pc}" alt="Capture réelle PC 1280×800 de ${escapeHtml(app.name)}">`;
  } else {
    pcVp.classList.remove('has-shot');
    pcVp.innerHTML = `
      <p class="eyebrow">APERÇU BUREAU (1280×800)</p>
      <p style="margin:6px 0 12px;font-weight:600">${escapeHtml(app.name)} — ${escapeHtml(app.tagline)}</p>
      <p class="muted small">${escapeHtml(app.devices.pc.previewNotes)}</p>
    `;
  }

  if (app.screenshots?.mobile) {
    mobVp.classList.add('has-shot');
    mobVp.innerHTML = `<img class="modal-shot-mobile" src="${app.screenshots.mobile}" alt="Capture réelle Mobile 390×844 de ${escapeHtml(app.name)}">`;
  } else {
    mobVp.classList.remove('has-shot');
    mobVp.innerHTML = `
      <p class="eyebrow">APERÇU MOBILE (390×844)</p>
      <p style="margin:6px 0 10px;font-weight:600;font-size:14px">${escapeHtml(app.name)}</p>
      <p class="muted small">${escapeHtml(app.devices.mobile.previewNotes)}</p>
    `;
  }
}

function renderHarnessModal() {
  if (!state.harness) return;
  const h = state.harness;
  document.getElementById('harness-modal-title').textContent = `${h.name} (v${h.version})`;
  document.getElementById('harness-modal-body').innerHTML = `
    <p>${escapeHtml(h.summary)}</p>
    <div class="hosting-grid">
      ${h.pillars
        .map(
          (p) => `
        <div class="hosting-card ok">
          <div class="hosting-card-head"><strong>${escapeHtml(p.title)}</strong></div>
          <p style="margin-bottom:8px;color:#195840;font-weight:600">${escapeHtml(p.budget)}</p>
          <ul class="check-list">${p.checks.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
        </div>
      `
        )
        .join('')}
    </div>
    <div class="modal-cta-bar">
      <a class="btn-outline" href="data/harness.json" target="_blank" rel="noopener">Télécharger harness.json ↗</a>
    </div>
  `;
}

function appIconMarkup(app) {
  if (app.iconUrl) {
    return `<div class="app-icon has-img" style="background:${app.iconBg};color:${app.accent}"><img class="app-icon-img" src="${app.iconUrl}" alt="" loading="lazy"></div>`;
  }
  return `<div class="app-icon" style="background:${app.iconBg};color:${app.accent}">${escapeHtml(app.iconGlyph)}</div>`;
}

function setAppIconElement(el, app) {
  el.style.background = app.iconBg;
  el.style.color = app.accent;
  if (app.iconUrl) {
    el.classList.add('has-img');
    el.innerHTML = `<img class="app-icon-img" src="${app.iconUrl}" alt="">`;
  } else {
    el.classList.remove('has-img');
    el.textContent = app.iconGlyph;
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resetFilters() {
  state.category = 'all';
  state.query = '';
  state.facets.clear();
  document.getElementById('search-input').value = '';
  document.querySelectorAll('.facet-chip').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  renderCategories();
  renderApps();
}

// Event bindings
document.getElementById('search-input').addEventListener('input', (e) => {
  state.query = e.target.value.trim();
  renderApps();
});

document.querySelectorAll('.facet-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const f = btn.dataset.facet;
    if (state.facets.has(f)) state.facets.delete(f);
    else state.facets.add(f);
    btn.setAttribute('aria-pressed', String(state.facets.has(f)));
    renderApps();
  });
});

document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);
document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);

document.querySelectorAll('[data-open-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.openModal)?.showModal();
  });
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => btn.closest('dialog')?.close());
});

document.querySelectorAll('dialog.modal').forEach((dlg) => {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
});

document.querySelectorAll('[data-preview-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.previewMode;
    document.querySelectorAll('[data-preview-mode]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b === btn))
    );
    const stage = document.getElementById('modal-preview-stage');
    stage.className = `modal-preview-stage mode-${mode}`;
  });
});

document.getElementById('toggle-live-iframe').addEventListener('click', (e) => {
  if (!state.activeApp) return;
  if (!state.liveIframeLoaded) {
    const url = state.activeApp.liveUrl;
    const pcVp = document.getElementById('modal-pc-viewport');
    const mobVp = document.getElementById('modal-mobile-viewport');
    pcVp.classList.add('has-shot');
    mobVp.classList.add('has-shot');
    pcVp.innerHTML = `<iframe src="${url}" title="Aperçu PC ${escapeHtml(state.activeApp.name)}" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>`;
    mobVp.innerHTML = `<iframe src="${url}" title="Aperçu Mobile ${escapeHtml(state.activeApp.name)}" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>`;
    state.liveIframeLoaded = true;
    e.target.textContent = 'Revenir aux captures statiques';
  } else {
    renderStaticViewports(state.activeApp);
    state.liveIframeLoaded = false;
    e.target.textContent = "Charger l'aperçu interactif en direct (iframe)";
  }
});

document.getElementById('modal-copy-json').addEventListener('click', async (e) => {
  if (!state.activeApp) return;
  const { _federatedKey, _sourceStore, ...cleanApp } = state.activeApp;
  await navigator.clipboard.writeText(JSON.stringify(cleanApp, null, 2));
  e.target.textContent = 'JSON copié ✓';
  setTimeout(() => (e.target.textContent = 'Copier fiche JSON'), 1800);
});

document.getElementById('copy-mcp-config').addEventListener('click', async (e) => {
  const snippet = JSON.stringify(
    { mcpServers: { 'cosmics-store': { command: 'node', args: ['chemin/vers/cosmics-store-v1/mcp/server.mjs'] } } },
    null,
    2
  );
  await navigator.clipboard.writeText(snippet);
  e.target.textContent = 'Configuration copiée ✓';
  setTimeout(() => (e.target.textContent = 'Copier la configuration MCP'), 1800);
});

document.getElementById('custom-store-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = document.getElementById('custom-store-url').value.trim();
  const status = document.getElementById('custom-store-status');
  status.textContent = 'Validation et fédération du store…';
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const added = hydrateStoreEntry(data, url, 'sandbox', true);
    renderHeader();
    renderFederationList();
    renderCategories();
    renderStats();
    renderApps();
    status.textContent = `Store « ${added.name} » (${added.apps.length} apps) fédéré avec succès ✓`;
    document.getElementById('custom-store-url').value = '';
  } catch (err) {
    status.textContent = `Erreur : ${err.message}`;
  }
});

// Support ?catalog=https://... for federated stores
const params = new URLSearchParams(location.search);
loadData(params.get('catalog') || './data/store.json').catch((err) => {
  document.getElementById('apps-grid').innerHTML = `<p class="muted">Erreur de chargement du catalogue (${escapeHtml(err.message)}). Lancez un serveur HTTP local (ex. <code>python -m http.server 8080</code>).</p>`;
});


// PWA installation (Android Chrome / Desktop Edge & Chrome)
let deferredInstallPrompt = null;
const installBtn = document.getElementById('pwa-install-btn');
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn) installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});
