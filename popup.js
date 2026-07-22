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

    if (tab && tab.url && tab.url.includes('logos.com')) {
        const activeUrlObj = new URL(tab.url);
        lastDomain = activeUrlObj.hostname;
        const cultureParam = activeUrlObj.searchParams.get('culture');
        if (cultureParam) {
            lastCulture = cultureParam;
        }
        await chrome.storage.local.set({ lastVisitedDomain: lastDomain, lastVisitedCulture: lastCulture });
        if (domainLabelEl) {
            domainLabelEl.innerText = lastDomain;
        }
    }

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
    if (!tab || !tab.url || !tab.url.includes('logos.com/search')) {
        const tabSearch = document.getElementById('tab-search');
        if (tabSearch) {
            tabSearch.innerHTML = '<div style="padding:10px; color:#c00; text-align:center;">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        }
        return;
    }

    const currentUrl = new URL(tab.url);
    const searchParams = currentUrl.searchParams;

    // 3. Gestion des Onglets de l'extension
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

    // 5. Récupération directe des filtres via la requête AJAX Logos (&isAjax=true)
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

                // Extraction basée sur la structure officielle data.facetBrowser.orderedFacetGroups
                const facetGroups = data?.facetBrowser?.orderedFacetGroups || [];

                facetGroups.forEach(group => {
                    const catName = group.groupDisplayName || 'Général';
                    const groupToken = group.groupToken || '';
                    const facetsList = group.facets || [];

                    facetsList.forEach(item => {
                        if (item.id && item.displayName) {
                            // Si un groupToken existe, créer la clé composée attendue par Logos (ex: religiousgroup-mennonite_Christian Group)
                            const fullFilterId = groupToken ? `${item.id}_${groupToken}` : String(item.id);

                            ajaxFilters.push({
                                id: fullFilterId,
                                rawId: String(item.id),
                                label: item.displayName,
                                category: catName,
                                groupToken: groupToken,
                                isSelected: Boolean(item.isSelected)
                            });
                        }
                    });
                });
            } else {
                // Fallback si la réponse est un fragment HTML
                const htmlText = await response.text();
                ajaxResponseRaw = htmlText;

                const parser = new DOMParser();
                const doc = parser.parseFromString(htmlText, 'text/html');

                doc.querySelectorAll('[class*="facet"], [class*="filter"]').forEach(group => {
                    const catName = group.querySelector('h3, h4, [class*="title"]')?.innerText?.trim() || 'Général';
                    group.querySelectorAll('input[type="checkbox"], a[data-filter]').forEach(item => {
                        const filterId = item.value || item.getAttribute('data-filter');
                        const label = item.labels?.[0]?.innerText?.trim() || item.innerText?.trim();
                        if (filterId && label) {
                            ajaxFilters.push({ id: filterId, rawId: filterId, label: label, category: catName, groupToken: '', isSelected: false });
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

    // Mettre à jour l'onglet Avancé avec les données de debug
    const ajaxUrlEl = document.getElementById('ajaxUrl');
    if (ajaxUrlEl) ajaxUrlEl.innerText = ajaxUrlString;

    const ajaxResultEl = document.getElementById('ajaxResult');
    if (ajaxResultEl) ajaxResultEl.innerText = ajaxResponseRaw;

    // 6. Mise à jour du registre de filtres et affichage IHM structuré
    const knownFilters = storageData.knownFilters || {};
    const activeAjaxIds = new Set(ajaxFilters.map(f => f.id));

    // Enregistrement / Mise à jour des filtres
    ajaxFilters.forEach(f => {
        knownFilters[f.id] = {
            label: f.label,
            category: f.category || 'Général',
            groupToken: f.groupToken || '',
            last_seen: new Date().toISOString()
        };
    });

    // Découpage des filtres dans l'URL (gestion des espaces encodés ou +)
    const rawUrlParam = searchParams.get('filters') || '';
    const rawUrlFilters = rawUrlParam ? rawUrlParam.split(/\s+/) : [];

    const activeFiltersContainer = document.getElementById('activeFiltersList');
    const historyFiltersContainer = document.getElementById('historyFiltersList');
    if (activeFiltersContainer) activeFiltersContainer.innerHTML = '';
    if (historyFiltersContainer) historyFiltersContainer.innerHTML = '';

    let historyCount = 0;

    // Organiser les filtres connus par catégorie
    const categoriesActiveMap = {};
    const categoriesHistoryMap = {};

    Object.keys(knownFilters).forEach(filterId => {
        const isPresentInAjax = activeAjaxIds.has(filterId);
        const ajaxItem = ajaxFilters.find(f => f.id === filterId);

        // Vérification de sélection (URL ou isSelected AJAX)
        const isChecked = rawUrlFilters.includes(filterId) || (ajaxItem && ajaxItem.isSelected);

        const filterObj = {
            id: filterId,
            label: knownFilters[filterId].label,
            category: knownFilters[filterId].category || 'Général',
            isChecked
        };

        if (isPresentInAjax || isChecked) {
            if (!categoriesActiveMap[filterObj.category]) categoriesActiveMap[filterObj.category] = [];
            categoriesActiveMap[filterObj.category].push(filterObj);
        } else {
            if (!categoriesHistoryMap[filterObj.category]) categoriesHistoryMap[filterObj.category] = [];
            categoriesHistoryMap[filterObj.category].push(filterObj);
            historyCount++;
        }
    });

    // Rendu sous forme d'accordéons HTML5 (<details> / <summary>)
    function renderGroupedFilters(container, categoryMap) {
        Object.keys(categoryMap).forEach(categoryName => {
            const filters = categoryMap[categoryName];
            const hasCheckedItems = filters.some(f => f.isChecked);

            const details = document.createElement('details');
            details.className = 'filter-category-accordion';
            if (hasCheckedItems) {
                details.open = true;
            }

            const summary = document.createElement('summary');
            summary.className = 'filter-category-summary';
            summary.innerHTML = `
        <strong>${categoryName}</strong> 
        <span class="category-badge">${filters.length}</span>
      `;
            details.appendChild(summary);

            const itemsList = document.createElement('div');
            itemsList.className = 'filter-category-items';

            filters.forEach(filter => {
                const item = document.createElement('div');
                item.className = 'filter-item';
                item.innerHTML = `
          <input type="checkbox" value="${filter.id}" ${filter.isChecked ? 'checked' : ''} class="filter-checkbox">
          <label>${filter.label}</label>
        `;
                itemsList.appendChild(item);
            });

            details.appendChild(itemsList);
            container.appendChild(details);
        });
    }

    if (activeFiltersContainer) renderGroupedFilters(activeFiltersContainer, categoriesActiveMap);
    if (historyFiltersContainer) renderGroupedFilters(historyFiltersContainer, categoriesHistoryMap);

    const historyCountEl = document.getElementById('historyCount');
    if (historyCountEl) historyCountEl.innerText = historyCount;

    await chrome.storage.local.set({ knownFilters });

    // 7. Paramètres de suivi dans l'onglet Avancé
    const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action'];
    const trackingData = {};
    trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
    const trackingInfoEl = document.getElementById('trackingInfo');
    if (trackingInfoEl) trackingInfoEl.innerText = JSON.stringify(trackingData, null, 2);

    // 8. Génération dynamique de l'URL finale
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