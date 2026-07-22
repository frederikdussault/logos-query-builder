<<<<<<< HEAD
document.addEventListener('DOMContentLoaded', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // 1. Gestion du dernier site visité enregistré
    const storageData = await chrome.storage.local.get(['knownFilters', 'lastVisitedDomain', 'lastVisitedCulture']);
    let lastDomain = storageData.lastVisitedDomain || 'www.logos.com';
    let lastCulture = storageData.lastVisitedCulture || '';

    const domainLabelEl = document.getElementById('lastDomainLabel');
    domainLabelEl.innerText = lastDomain;

    // Si on est sur un site Logos validé, enregistrer le domaine et la culture courante
    if (tab && tab.url && tab.url.includes('logos.com')) {
        const activeUrlObj = new URL(tab.url);
        lastDomain = activeUrlObj.hostname; // ex: fr.logos.com, es.logos.com, www.logos.com

        const cultureParam = activeUrlObj.searchParams.get('culture');
        if (cultureParam) {
            lastCulture = cultureParam;
        }

        // Enregistrer localement
        await chrome.storage.local.set({
            lastVisitedDomain: lastDomain,
            lastVisitedCulture: lastCulture
        });
        domainLabelEl.innerText = lastDomain;
    }

    // Action du bouton "Ouvrir le dernier site visité"
    document.getElementById('openLastSiteBtn').addEventListener('click', () => {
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

    // 2. Validation de la page courante pour le reste de l'extension
    if (!tab || !tab.url || !tab.url.includes('logos.com/search')) {
        document.getElementById('tab-search').innerHTML = '<div style="padding:10px; color:#c00; text-align:center;">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        return;
    }

    const currentUrl = new URL(tab.url);
    const searchParams = currentUrl.searchParams;

    // 3. Gestion des Onglets
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        });
    });

    // 4. Pré-remplissage des champs généraux
    document.getElementById('queryInput').value = searchParams.get('query') || '';
    document.getElementById('sortBySelect').value = searchParams.get('sortBy') || 'Relevance';
    document.getElementById('limitSelect').value = searchParams.get('limit') || '30';
    document.getElementById('ownershipSelect').value = searchParams.get('ownership') || 'unowned';

    // 5. Scraper des Filtres par Catégorie
    const [{ result: domFilters }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
            const filters = [];
            const categoryPrefixMap = {
                'sujet': { prefix: 'topic', suffix: 'Topic' },
                'topic': { prefix: 'topic', suffix: 'Topic' },
                'auteur': { prefix: 'author', suffix: 'Author' },
                'author': { prefix: 'author', suffix: 'Author' },
                'type de ressource': { prefix: 'resourcetype', suffix: 'ResourceType' },
                'resource type': { prefix: 'resourcetype', suffix: 'ResourceType' },
                'langue': { prefix: 'language', suffix: 'Language' },
                'language': { prefix: 'language', suffix: 'Language' },
                'éditeur': { prefix: 'publisher', suffix: 'Publisher' },
                'publisher': { prefix: 'publisher', suffix: 'Publisher' },
                'série': { prefix: 'series', suffix: 'Series' },
                'series': { prefix: 'series', suffix: 'Series' },
                'statut': { prefix: 'status', suffix: 'Status' },
                'status': { prefix: 'status', suffix: 'Status' }
            };

            document.querySelectorAll('[class*="facet"], [class*="Facet"], [class*="filter-group"]').forEach(group => {
                const titleEl = group.querySelector('h3, h4, [class*="title"], [class*="header"]');
                const catName = titleEl ? titleEl.innerText.trim() : 'Autres';
                const catKey = catName.toLowerCase();

                const typeInfo = categoryPrefixMap[catKey] || { prefix: 'topic', suffix: catName.replace(/\s+/g, '') };

                group.querySelectorAll('button, a, label, [class*="item"]').forEach(el => {
                    const labelText = el.innerText?.trim();
                    if (labelText && labelText.length > 1 && labelText.length < 50) {
                        const cleanLabel = labelText.replace(/\s*\(\d+\)$/, '').trim();
                        const slug = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '');

                        if (slug) {
                            filters.push({
                                id: `${typeInfo.prefix}-${slug}_${typeInfo.suffix}`,
                                label: cleanLabel,
                                category: catName
                            });
                        }
                    }
                });
            });

            return filters;
        }
    });

    // 6. Gestion du stockage local et affichage des filtres par catégorie
    const knownFilters = storageData.knownFilters || {};
    const activeDomIds = new Set(domFilters.map(f => f.id));

    domFilters.forEach(f => {
        knownFilters[f.id] = {
            label: f.label,
            category: f.category || 'Autres',
            last_seen: new Date().toISOString()
        };
    });

    const rawUrlFilters = searchParams.get('filters')
        ? searchParams.get('filters').split(/[\s+]+/)
        : [];

    const activeFiltersContainer = document.getElementById('activeFiltersList');
    const historyFiltersContainer = document.getElementById('historyFiltersList');
    activeFiltersContainer.innerHTML = '';
    historyFiltersContainer.innerHTML = '';

    let historyCount = 0;

    const categoriesMap = {};
    Object.keys(knownFilters).forEach(filterId => {
        const f = knownFilters[filterId];
        const cat = f.category || 'Général';
        if (!categoriesMap[cat]) categoriesMap[cat] = [];
        categoriesMap[cat].push({ id: filterId, ...f });
    });

    Object.keys(categoriesMap).forEach(catName => {
        const activeItems = [];
        const historyItems = [];

        categoriesMap[catName].forEach(filter => {
            const isVisibleOnPage = activeDomIds.has(filter.id);
            const isCheckedInUrl = rawUrlFilters.includes(filter.id);

            const item = document.createElement('div');
            item.className = 'filter-item';
            item.innerHTML = `
        <input type="checkbox" value="${filter.id}" ${isCheckedInUrl ? 'checked' : ''} class="filter-checkbox">
        <label title="${filter.id}">${filter.label}</label>
      `;

            if (isVisibleOnPage || isCheckedInUrl) {
                activeItems.push(item);
            } else {
                historyItems.push(item);
            }
        });

        if (activeItems.length > 0) {
            const catHeader = document.createElement('div');
            catHeader.className = 'filter-category-title';
            catHeader.innerText = catName;
            activeFiltersContainer.appendChild(catHeader);
            activeItems.forEach(el => activeFiltersContainer.appendChild(el));
        }

        if (historyItems.length > 0) {
            const catHeader = document.createElement('div');
            catHeader.className = 'filter-category-title';
            catHeader.innerText = catName;
            historyFiltersContainer.appendChild(catHeader);
            historyItems.forEach(el => historyFiltersContainer.appendChild(el));
            historyCount += historyItems.length;
        }
    });

    document.getElementById('historyCount').innerText = historyCount;
    await chrome.storage.local.set({ knownFilters });

    // 7. Conservation des paramètres d'affiliation et secondaires
    const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action', 'culture'];
    const trackingData = {};
    trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
    document.getElementById('trackingInfo').innerText = JSON.stringify(trackingData, null, 2);

    // 8. Génération temps réel de l'URL
    function buildUrl() {
        const newUrl = new URL(currentUrl.origin + currentUrl.pathname);

        const q = document.getElementById('queryInput').value.trim();
        if (q) newUrl.searchParams.set('query', q);

        newUrl.searchParams.set('sortBy', document.getElementById('sortBySelect').value);
        newUrl.searchParams.set('limit', document.getElementById('limitSelect').value);
        newUrl.searchParams.set('ownership', document.getElementById('ownershipSelect').value);
        newUrl.searchParams.set('geographicAvailability', searchParams.get('geographicAvailability') || 'availableToMe');
        newUrl.searchParams.set('viewMode', searchParams.get('viewMode') || 'grid');

        if (searchParams.has('page')) {
            newUrl.searchParams.set('page', searchParams.get('page'));
        }

        ['useFuzzySearch', 'autoFacets'].forEach(param => {
            if (searchParams.has(param)) {
                newUrl.searchParams.set(param, searchParams.get(param));
            }
        });

        const selectedFilters = Array.from(document.querySelectorAll('.filter-checkbox:checked')).map(cb => cb.value);
        if (selectedFilters.length > 0) {
            newUrl.searchParams.set('filters', selectedFilters.join('+'));
        }

        Object.keys(trackingData).forEach(k => newUrl.searchParams.set(k, trackingData[k]));

        document.getElementById('urlPreview').value = newUrl.toString();
        return newUrl.toString();
    }

    document.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('change', () => buildUrl());
        el.addEventListener('input', () => buildUrl());
    });

    buildUrl();

    // 9. Actions Boutons
    document.getElementById('copyUrlBtn').addEventListener('click', () => {
        navigator.clipboard.writeText(document.getElementById('urlPreview').value);
        alert('URL copiée dans le presse-papier !');
    });

    document.getElementById('applyUrlBtn').addEventListener('click', () => {
        chrome.tabs.update(tab.id, { url: buildUrl() });
        window.close();
    });

    document.getElementById('purgeHistoryBtn').addEventListener('click', async () => {
        const freshFilters = {};
        domFilters.forEach(f => freshFilters[f.id] = knownFilters[f.id]);
        await chrome.storage.local.set({ knownFilters: freshFilters });
        location.reload();
    });
=======
document.addEventListener('DOMContentLoaded', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // 1. Gestion du dernier site visité enregistré
    const storageData = await chrome.storage.local.get(['knownFilters', 'lastVisitedDomain', 'lastVisitedCulture']);
    let lastDomain = storageData.lastVisitedDomain || 'www.logos.com';
    let lastCulture = storageData.lastVisitedCulture || '';

    const domainLabelEl = document.getElementById('lastDomainLabel');
    domainLabelEl.innerText = lastDomain;

    // Si on est sur un site Logos validé, enregistrer le domaine et la culture courante
    if (tab && tab.url && tab.url.includes('logos.com')) {
        const activeUrlObj = new URL(tab.url);
        lastDomain = activeUrlObj.hostname; // ex: fr.logos.com, es.logos.com, www.logos.com

        const cultureParam = activeUrlObj.searchParams.get('culture');
        if (cultureParam) {
            lastCulture = cultureParam;
        }

        // Enregistrer localement
        await chrome.storage.local.set({
            lastVisitedDomain: lastDomain,
            lastVisitedCulture: lastCulture
        });
        domainLabelEl.innerText = lastDomain;
    }

    // Action du bouton "Ouvrir le dernier site visité"
    document.getElementById('openLastSiteBtn').addEventListener('click', () => {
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

    // 2. Validation de la page courante pour le reste de l'extension
    if (!tab || !tab.url || !tab.url.includes('logos.com/search')) {
        document.getElementById('tab-search').innerHTML = '<div style="padding:10px; color:#c00; text-align:center;">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        return;
    }

    const currentUrl = new URL(tab.url);
    const searchParams = currentUrl.searchParams;

    // 3. Gestion des Onglets
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        });
    });

    // 4. Pré-remplissage des champs généraux
    document.getElementById('queryInput').value = searchParams.get('query') || '';
    document.getElementById('sortBySelect').value = searchParams.get('sortBy') || 'Relevance';
    document.getElementById('limitSelect').value = searchParams.get('limit') || '30';
    document.getElementById('ownershipSelect').value = searchParams.get('ownership') || 'unowned';

    // 5. Scraper des Filtres par Catégorie
    const [{ result: domFilters }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
            const filters = [];
            const categoryPrefixMap = {
                'sujet': { prefix: 'topic', suffix: 'Topic' },
                'topic': { prefix: 'topic', suffix: 'Topic' },
                'auteur': { prefix: 'author', suffix: 'Author' },
                'author': { prefix: 'author', suffix: 'Author' },
                'type de ressource': { prefix: 'resourcetype', suffix: 'ResourceType' },
                'resource type': { prefix: 'resourcetype', suffix: 'ResourceType' },
                'langue': { prefix: 'language', suffix: 'Language' },
                'language': { prefix: 'language', suffix: 'Language' },
                'éditeur': { prefix: 'publisher', suffix: 'Publisher' },
                'publisher': { prefix: 'publisher', suffix: 'Publisher' },
                'série': { prefix: 'series', suffix: 'Series' },
                'series': { prefix: 'series', suffix: 'Series' },
                'statut': { prefix: 'status', suffix: 'Status' },
                'status': { prefix: 'status', suffix: 'Status' }
            };

            document.querySelectorAll('[class*="facet"], [class*="Facet"], [class*="filter-group"]').forEach(group => {
                const titleEl = group.querySelector('h3, h4, [class*="title"], [class*="header"]');
                const catName = titleEl ? titleEl.innerText.trim() : 'Autres';
                const catKey = catName.toLowerCase();

                const typeInfo = categoryPrefixMap[catKey] || { prefix: 'topic', suffix: catName.replace(/\s+/g, '') };

                group.querySelectorAll('button, a, label, [class*="item"]').forEach(el => {
                    const labelText = el.innerText?.trim();
                    if (labelText && labelText.length > 1 && labelText.length < 50) {
                        const cleanLabel = labelText.replace(/\s*\(\d+\)$/, '').trim();
                        const slug = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '');

                        if (slug) {
                            filters.push({
                                id: `${typeInfo.prefix}-${slug}_${typeInfo.suffix}`,
                                label: cleanLabel,
                                category: catName
                            });
                        }
                    }
                });
            });

            return filters;
        }
    });

    // 6. Gestion du stockage local et affichage des filtres par catégorie
    const knownFilters = storageData.knownFilters || {};
    const activeDomIds = new Set(domFilters.map(f => f.id));

    domFilters.forEach(f => {
        knownFilters[f.id] = {
            label: f.label,
            category: f.category || 'Autres',
            last_seen: new Date().toISOString()
        };
    });

    const rawUrlFilters = searchParams.get('filters')
        ? searchParams.get('filters').split(/[\s+]+/)
        : [];

    const activeFiltersContainer = document.getElementById('activeFiltersList');
    const historyFiltersContainer = document.getElementById('historyFiltersList');
    activeFiltersContainer.innerHTML = '';
    historyFiltersContainer.innerHTML = '';

    let historyCount = 0;

    const categoriesMap = {};
    Object.keys(knownFilters).forEach(filterId => {
        const f = knownFilters[filterId];
        const cat = f.category || 'Général';
        if (!categoriesMap[cat]) categoriesMap[cat] = [];
        categoriesMap[cat].push({ id: filterId, ...f });
    });

    Object.keys(categoriesMap).forEach(catName => {
        const activeItems = [];
        const historyItems = [];

        categoriesMap[catName].forEach(filter => {
            const isVisibleOnPage = activeDomIds.has(filter.id);
            const isCheckedInUrl = rawUrlFilters.includes(filter.id);

            const item = document.createElement('div');
            item.className = 'filter-item';
            item.innerHTML = `
        <input type="checkbox" value="${filter.id}" ${isCheckedInUrl ? 'checked' : ''} class="filter-checkbox">
        <label title="${filter.id}">${filter.label}</label>
      `;

            if (isVisibleOnPage || isCheckedInUrl) {
                activeItems.push(item);
            } else {
                historyItems.push(item);
            }
        });

        if (activeItems.length > 0) {
            const catHeader = document.createElement('div');
            catHeader.className = 'filter-category-title';
            catHeader.innerText = catName;
            activeFiltersContainer.appendChild(catHeader);
            activeItems.forEach(el => activeFiltersContainer.appendChild(el));
        }

        if (historyItems.length > 0) {
            const catHeader = document.createElement('div');
            catHeader.className = 'filter-category-title';
            catHeader.innerText = catName;
            historyFiltersContainer.appendChild(catHeader);
            historyItems.forEach(el => historyFiltersContainer.appendChild(el));
            historyCount += historyItems.length;
        }
    });

    document.getElementById('historyCount').innerText = historyCount;
    await chrome.storage.local.set({ knownFilters });

    // 7. Conservation des paramètres d'affiliation et secondaires
    const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action', 'culture'];
    const trackingData = {};
    trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
    document.getElementById('trackingInfo').innerText = JSON.stringify(trackingData, null, 2);

    // 8. Génération temps réel de l'URL
    function buildUrl() {
        const newUrl = new URL(currentUrl.origin + currentUrl.pathname);

        const q = document.getElementById('queryInput').value.trim();
        if (q) newUrl.searchParams.set('query', q);

        newUrl.searchParams.set('sortBy', document.getElementById('sortBySelect').value);
        newUrl.searchParams.set('limit', document.getElementById('limitSelect').value);
        newUrl.searchParams.set('ownership', document.getElementById('ownershipSelect').value);
        newUrl.searchParams.set('geographicAvailability', searchParams.get('geographicAvailability') || 'availableToMe');
        newUrl.searchParams.set('viewMode', searchParams.get('viewMode') || 'grid');

        if (searchParams.has('page')) {
            newUrl.searchParams.set('page', searchParams.get('page'));
        }

        ['useFuzzySearch', 'autoFacets'].forEach(param => {
            if (searchParams.has(param)) {
                newUrl.searchParams.set(param, searchParams.get(param));
            }
        });

        const selectedFilters = Array.from(document.querySelectorAll('.filter-checkbox:checked')).map(cb => cb.value);
        if (selectedFilters.length > 0) {
            newUrl.searchParams.set('filters', selectedFilters.join('+'));
        }

        Object.keys(trackingData).forEach(k => newUrl.searchParams.set(k, trackingData[k]));

        document.getElementById('urlPreview').value = newUrl.toString();
        return newUrl.toString();
    }

    document.querySelectorAll('input, select').forEach(el => {
        el.addEventListener('change', () => buildUrl());
        el.addEventListener('input', () => buildUrl());
    });

    buildUrl();

    // 9. Actions Boutons
    document.getElementById('copyUrlBtn').addEventListener('click', () => {
        navigator.clipboard.writeText(document.getElementById('urlPreview').value);
        alert('URL copiée dans le presse-papier !');
    });

    document.getElementById('applyUrlBtn').addEventListener('click', () => {
        chrome.tabs.update(tab.id, { url: buildUrl() });
        window.close();
    });

    document.getElementById('purgeHistoryBtn').addEventListener('click', async () => {
        const freshFilters = {};
        domFilters.forEach(f => freshFilters[f.id] = knownFilters[f.id]);
        await chrome.storage.local.set({ knownFilters: freshFilters });
        location.reload();
    });
>>>>>>> 972fa0e25bdc651acd4d198826a0dc9a59d84eae
});