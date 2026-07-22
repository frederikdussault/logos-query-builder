document.addEventListener('DOMContentLoaded', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // 1. Gestion du dernier site visité enregistré
    const storageData = await chrome.storage.local.get(['knownFilters', 'lastVisitedDomain', 'lastVisitedCulture']);
    let lastDomain = storageData.lastVisitedDomain || 'www.logos.com';
    let lastCulture = storageData.lastVisitedCulture || '';

    const domainLabelEl = document.getElementById('lastDomainLabel');
    if (domainLabelEl) {
        domainLabelEl.innerText = lastDomain;
    }

    // Si on est sur un site Logos validé, enregistrer le domaine et la culture courante
    // ex: fr.logos.com, es.logos.com, www.logos.com
    if (tab && tab.url && tab.url.includes('logos.com')) {
        const activeUrlObj = new URL(tab.url);
        lastDomain = activeUrlObj.hostname;
        const cultureParam = activeUrlObj.searchParams.get('culture');
        if (cultureParam) {
            lastCulture = cultureParam;
        }

        // Enregistrer localement
        await chrome.storage.local.set({ lastVisitedDomain: lastDomain, lastVisitedCulture: lastCulture });
        if (domainLabelEl) {
            domainLabelEl.innerText = lastDomain;
        }
    }

    // Action du bouton "Ouvrir le dernier site visité"
    const openLastSiteBtn = document.getElementById('openLastSiteBtn');
    if (openLastSiteBtn) {
        openLastSiteBtn.addEventListener('click', () => {
            let targetSearchUrl = `https://${lastDomain}/search`;
            if (lastCulture) {
                targetSearchUrl += `?culture=${lastCulture}`;
            }
            if (tab && tab.id) {
                chrome.tabs.update(tab.id, { url: targetSearchUrl });
            } else {
                chrome.tabs.create({ url: targetSearchUrl });
            }
            window.close();
        });
    }

    // 2. Validation de la page courante

    // Si on est sur un site Logos validé, enregistrer le domaine et la culture courante
    if (!tab || !tab.url || !tab.url.includes('logos.com/search')) {
        const tabSearch = document.getElementById('tab-search');
        if (tabSearch) {
            tabSearch.innerHTML = '<div style="padding:10px; color:#c00; text-align:center;">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        }
        return;
    }

    const currentUrl = new URL(tab.url);
    const searchParams = currentUrl.searchParams;

    // 3. Gestion des Onglets
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
            btn.classList.add('active');
            const targetContent = document.getElementById(btn.dataset.tab);
            if (targetContent) targetContent.classList.add('active');
        });
    });

    // 4. Pré-remplissage des champs généraux
    document.getElementById('queryInput').value = searchParams.get('query') || '';
    document.getElementById('sortBySelect').value = searchParams.get('sortBy') || 'Relevance';
    document.getElementById('limitSelect').value = searchParams.get('limit') || '30';
    document.getElementById('ownershipSelect').value = searchParams.get('ownership') || 'unowned';

    // 5. Récupération directe des filtres via la requête Ajax Logos (&isAjax=true)
    let ajaxFilters = [];
    let ajaxUrlString = '';
    let ajaxResponseRaw = '';

    try {
        const ajaxUrl = new URL(tab.url);
        ajaxUrl.searchParams.set('isAjax', 'true');
        ajaxUrlString = ajaxUrl.toString();

        const response = await fetch(ajaxUrlString);

        if (response.ok) {
            const contentType = response.headers.get('content-type') || '';

            if (contentType.includes('application/json')) {
                const data = await response.json();
                ajaxResponseRaw = JSON.stringify(data, null, 2);

                if (data && data.facets) {
                    data.facets.forEach(group => {
                        const catName = group.title || group.name || 'Général';
                        (group.items || []).forEach(item => {
                            const filterId = item.id || item.value;
                            const label = item.label || item.name;
                            if (filterId && label) {
                                ajaxFilters.push({ id: filterId, label, category: catName });
                            }
                        });
                    });
                }
            } else {
                const htmlText = await response.text();
                ajaxResponseRaw = htmlText;

                const parser = new DOMParser();
                const doc = parser.parseFromString(htmlText, 'text/html');

                doc.querySelectorAll('[class*="facet"], [class*="filter"], .facet-group').forEach(group => {
                    const catName = group.querySelector('h3, h4, [class*="title"]')?.innerText?.trim() || 'Général';
                    group.querySelectorAll('input[type="checkbox"], a[data-filter]').forEach(item => {
                        const filterId = item.value || item.getAttribute('data-filter');
                        const label = item.labels?.[0]?.innerText?.trim() || item.innerText?.trim();
                        if (filterId && label) {
                            ajaxFilters.push({ id: filterId, label, category: catName });
                        }
                    });
                });
            }
        } else {
            ajaxResponseRaw = `Erreur HTTP : ${response.status} ${response.statusText}`;
        }
    } catch (err) {
        console.error("Erreur lors de la récupération Ajax des filtres :", err);
        ajaxResponseRaw = `Erreur de requête : ${err.message}`;
    }

    // Affichage du debug dans l'onglet Avancé
    const ajaxUrlEl = document.getElementById('ajaxUrl');
    if (ajaxUrlEl) ajaxUrlEl.innerText = ajaxUrlString;

    const ajaxResultEl = document.getElementById('ajaxResult');
    if (ajaxResultEl) ajaxResultEl.innerText = ajaxResponseRaw;

    // 6. Mise à jour du registre de filtres et affichage dynamique dans #activeFiltersList
    const knownFilters = storageData.knownFilters || {};
    const activeAjaxIds = new Set(ajaxFilters.map(f => f.id));

    // Enregistrer les filtres renvoyés par la requête AJAX
    ajaxFilters.forEach(f => {
        knownFilters[f.id] = {
            label: f.label,
            category: f.category || 'Général',
            last_seen: new Date().toISOString()
        };
    });

    const rawUrlFilters = searchParams.get('filters')
        ? searchParams.get('filters').split(/[\s+]+/)
        : [];

    const activeFiltersContainer = document.getElementById('activeFiltersList');
    const historyFiltersContainer = document.getElementById('historyFiltersList');
    if (activeFiltersContainer) activeFiltersContainer.innerHTML = '';
    if (historyFiltersContainer) historyFiltersContainer.innerHTML = '';

    let historyCount = 0;

    // Parcourir l'ensemble des filtres enregistrés
    Object.keys(knownFilters).forEach(filterId => {
        const isPresentInAjax = activeAjaxIds.has(filterId);
        const isCheckedInUrl = rawUrlFilters.includes(filterId);

        const item = document.createElement('div');
        item.className = 'filter-item';
        item.innerHTML = `
      <input type="checkbox" value="${filterId}" ${isCheckedInUrl ? 'checked' : ''} class="filter-checkbox">
      <label>${knownFilters[filterId].label} <small style="color:#888;">(${knownFilters[filterId].category})</small></label>
    `;

        // Si le filtre est présent dans le retour AJAX ou actif dans l'URL courante -> Liste active
        if (isPresentInAjax || isCheckedInUrl) {
            if (activeFiltersContainer) activeFiltersContainer.appendChild(item);
        } else {
            // Sinon -> Historique
            if (historyFiltersContainer) historyFiltersContainer.appendChild(item);
            historyCount++;
        }
    });

    const historyCountEl = document.getElementById('historyCount');
    if (historyCountEl) historyCountEl.innerText = historyCount;

    await chrome.storage.local.set({ knownFilters });

    // 7. Info de suivi dans l'onglet Avancé
    const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action'];
    const trackingData = {};
    trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
    const trackingInfoEl = document.getElementById('trackingInfo');
    if (trackingInfoEl) trackingInfoEl.innerText = JSON.stringify(trackingData, null, 2);

    // 8. Génération temps réel de l'URL
    function buildUrl() {
        const newUrl = new URL(tab.url);

        const q = document.getElementById('queryInput').value.trim();
        if (q) newUrl.searchParams.set('query', q);
        else newUrl.searchParams.delete('query');

        newUrl.searchParams.set('sortBy', document.getElementById('sortBySelect').value);
        newUrl.searchParams.set('limit', document.getElementById('limitSelect').value);
        newUrl.searchParams.set('ownership', document.getElementById('ownershipSelect').value);

        if (searchParams.has('page')) newUrl.searchParams.set('page', searchParams.get('page'));
        if (searchParams.has('viewMode')) newUrl.searchParams.set('viewMode', searchParams.get('viewMode'));
        if (searchParams.has('geographicAvailability')) newUrl.searchParams.set('geographicAvailability', searchParams.get('geographicAvailability'));

        ['useFuzzySearch', 'autoFacets'].forEach(param => {
            if (searchParams.has(param)) newUrl.searchParams.set(param, searchParams.get(param));
        });

        const selectedFilters = Array.from(document.querySelectorAll('.filter-checkbox:checked')).map(cb => cb.value);
        if (selectedFilters.length > 0) {
            newUrl.searchParams.set('filters', selectedFilters.join('+'));
        } else {
            newUrl.searchParams.delete('filters');
        }

        Object.keys(trackingData).forEach(k => newUrl.searchParams.set(k, trackingData[k]));
        newUrl.searchParams.delete('isAjax');

        const urlPreviewEl = document.getElementById('urlPreview');
        if (urlPreviewEl) urlPreviewEl.value = newUrl.toString();

        return newUrl.toString();
    }

    document.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('change', () => buildUrl());
        el.addEventListener('input', () => buildUrl());
    });

    buildUrl();

    // 9. Actions Boutons
    const copyBtn = document.getElementById('copyUrlBtn');
    if (copyBtn) {
        copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(document.getElementById('urlPreview').value);
            alert('URL copiée dans le presse-papier !');
        });
    }

    const applyBtn = document.getElementById('applyUrlBtn');
    if (applyBtn) {
        applyBtn.addEventListener('click', () => {
            chrome.tabs.update(tab.id, { url: buildUrl() });
            window.close();
        });
    }

    const purgeBtn = document.getElementById('purgeHistoryBtn');
    if (purgeBtn) {
        purgeBtn.addEventListener('click', async () => {
            const freshFilters = {};
            ajaxFilters.forEach(f => freshFilters[f.id] = knownFilters[f.id]);
            await chrome.storage.local.set({ knownFilters: freshFilters });
            location.reload();
        });
    }
});