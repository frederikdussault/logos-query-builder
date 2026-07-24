/**
 * ============================================================================
 * 1. STORAGE SERVICE : Gestion de la persistance (chrome.storage.local)
 * ============================================================================
 */
const StorageService = {
    async get(keys) {
        return await chrome.storage.local.get(keys);
    },

    async set(data) {
        return await chrome.storage.local.set(data);
    },

    async saveLastVisited(domain, culture) {
        await this.set({ lastVisitedDomain: domain, lastVisitedCulture: culture });
    },

    async updateKnownFilters(ajaxFilters, knownFilters) {
        ajaxFilters.forEach(f => {
            knownFilters[f.id] = {
                label: f.label,
                category: f.category || 'Général',
                groupToken: f.groupToken || '',
                last_seen: new Date().toISOString()
            };
        });
        await this.set({ knownFilters });
        return knownFilters;
    },

    async purgeHistory(ajaxFilters, knownFilters) {
        const freshFilters = {};
        ajaxFilters.forEach(f => {
            if (knownFilters[f.id]) {
                freshFilters[f.id] = knownFilters[f.id];
            }
        });
        await this.set({ knownFilters: freshFilters });
    }
};

/**
 * ============================================================================
 * 2. URL BUILDER : Moteur de génération et parsing d'URL Logos
 * ============================================================================
 */
const UrlBuilder = {
    /**
     * Parse les filtres depuis le paramètre 'filters' de l'URL Logos.
     * Exemple : "resourcetype-commentaries_Resource Type+topic-theology_Topic"
     * Renvoie un tableau des IDs exacts (ex: ["resourcetype-commentaries_Resource Type", ...])
     */
    parseUrlFilters(searchParams) {
        const rawUrlParam = searchParams.get('filters') || '';
        if (!rawUrlParam) return [];

        // Séparation par le '+' ou espaces
        return rawUrlParam
            .split(/\+|\s+/)
            .map(item => decodeURIComponent(item).trim())
            .filter(Boolean);
    },

    extractTrackingData(searchParams) {
        const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action'];
        const trackingData = {};
        trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
        return trackingData;
    },

    /**
     * Construit l'URL finale avec les paramètres généraux et les filtres reliés par '+'
     */
    buildNewUrl(baseUrl, searchParams, trackingData) {
        const newUrl = new URL(baseUrl);

        // Mots-clés de recherche
        const queryInput = document.getElementById('queryInput');
        const q = queryInput ? queryInput.value.trim() : '';
        if (q) newUrl.searchParams.set('query', q);
        else newUrl.searchParams.delete('query');

        // Paramètres standards
        const sortByEl = document.getElementById('sortBySelect');
        const limitEl = document.getElementById('limitSelect');
        const ownershipEl = document.getElementById('ownershipSelect');

        if (sortByEl) newUrl.searchParams.set('sortBy', sortByEl.value);
        if (limitEl) newUrl.searchParams.set('limit', limitEl.value);
        if (ownershipEl) newUrl.searchParams.set('ownership', ownershipEl.value);

        // Conservation des états de pagination/vue
        if (searchParams.has('page')) newUrl.searchParams.set('page', searchParams.get('page'));
        if (searchParams.has('viewMode')) newUrl.searchParams.set('viewMode', searchParams.get('viewMode'));
        if (searchParams.has('geographicAvailability')) newUrl.searchParams.set('geographicAvailability', searchParams.get('geographicAvailability'));

        ['useFuzzySearch', 'autoFacets'].forEach(param => {
            if (searchParams.has(param)) newUrl.searchParams.set(param, searchParams.get(param));
        });

        // Construction du paramètre multi-filtres relié par '+'
        const selectedFilters = Array.from(document.querySelectorAll('.filter-checkbox:checked')).map(cb => cb.value);
        if (selectedFilters.length > 0) {
            newUrl.searchParams.set('filters', selectedFilters.join('+'));
        } else {
            newUrl.searchParams.delete('filters');
        }

        // Conservation des données de tracking
        Object.keys(trackingData).forEach(k => newUrl.searchParams.set(k, trackingData[k]));

        // Supprimer explicitement les paramètres temporaires
        newUrl.searchParams.delete('isAjax');

        // Préserver le '+' brut dans 'filters' (éviter le remplacement automatique par %2B)
        return newUrl.toString().replace(/filters=([^&]+)/, (match, p1) => {
            return 'filters=' + p1.replace(/%2B/gi, '+');
        });
    }
};

/**
 * ============================================================================
 * 3. API SERVICE : Communication avec l'API Logos & Fetch
 * ============================================================================
 */
const ApiService = {
    async fetchFilters(tabUrl) {
        const ajaxUrl = new URL(tabUrl);
        ajaxUrl.searchParams.set('isAjax', 'true');
        const ajaxUrlString = ajaxUrl.toString();

        let ajaxFilters = [];
        let ajaxResponseRaw = '';

        try {
            const response = await fetch(ajaxUrlString);

            if (response.ok) {
                const contentType = response.headers.get('content-type') || '';

                if (contentType.includes('application/json')) {
                    const data = await response.json();
                    ajaxResponseRaw = JSON.stringify(data, null, 2);

                    const facetGroups = data?.facetBrowser?.orderedFacetGroups || [];
                    facetGroups.forEach(group => {
                        const catName = group.groupDisplayName || 'Général';
                        const groupToken = group.groupToken || '';
                        const facetsList = group.facets || [];

                        facetsList.forEach(item => {
                            if (item.id && item.displayName) {
                                // Id complet au format requis par Logos : facetId_GroupName
                                const fullFilterId = catName !== 'Général' ? `${item.id}_${catName}` : String(item.id);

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
                    // Fallback HTML en cas de réponse non-JSON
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
                                const fullFilterId = catName !== 'Général' ? `${filterId}_${catName}` : filterId;
                                ajaxFilters.push({ id: fullFilterId, rawId: filterId, label: label, category: catName, groupToken: '', isSelected: false });
                            }
                        });
                    });
                }
            } else {
                ajaxResponseRaw = `Erreur HTTP : ${response.status} ${response.statusText}`;
            }
        } catch (err) {
            console.error("Erreur Fetch Ajax :", err);
            ajaxResponseRaw = `Erreur de requête : ${err.message}`;
        }

        return { ajaxFilters, ajaxUrlString, ajaxResponseRaw };
    }
};

/**
 * ============================================================================
 * 4. UI MANAGER : Rendu et manipulation du DOM
 * ============================================================================
 */
const UIManager = {
    initTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
                btn.classList.add('active');
                const targetContent = document.getElementById(btn.dataset.tab);
                if (targetContent) targetContent.classList.add('active');
            });
        });
    },

    fillInputs(searchParams) {
        const queryEl = document.getElementById('queryInput');
        const sortEl = document.getElementById('sortBySelect');
        const limitEl = document.getElementById('limitSelect');
        const ownershipEl = document.getElementById('ownershipSelect');

        if (queryEl) queryEl.value = searchParams.get('query') || '';
        if (sortEl) sortEl.value = searchParams.get('sortBy') || 'Relevance';
        if (limitEl) limitEl.value = searchParams.get('limit') || '30';
        if (ownershipEl) ownershipEl.value = searchParams.get('ownership') || 'all';
    },

    renderDebugInfo(ajaxUrlString, ajaxResponseRaw, trackingData) {
        const ajaxUrlEl = document.getElementById('ajaxUrl');
        if (ajaxUrlEl) ajaxUrlEl.innerText = ajaxUrlString;

        const ajaxResultEl = document.getElementById('ajaxResult');
        if (ajaxResultEl) ajaxResultEl.innerText = ajaxResponseRaw;

        const trackingInfoEl = document.getElementById('trackingInfo');
        if (trackingInfoEl) trackingInfoEl.innerText = JSON.stringify(trackingData, null, 2);
    },

    renderFilterAccordions(container, categoryMap) {
        if (!container) return;
        container.innerHTML = '';

        Object.keys(categoryMap).forEach(categoryName => {
            const filters = categoryMap[categoryName];
            const hasCheckedItems = filters.some(f => f.isChecked);

            const details = document.createElement('details');
            details.className = 'filter-category-accordion';
            if (hasCheckedItems) details.open = true;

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
    },

    updateBadgeState(accordionElement) {
        if (!accordionElement) return;

        // Compte toutes les checkboxes cochées dans cet accordéon
        const checkedCount = accordionElement.querySelectorAll('input[type="checkbox"]:checked').length;
        const badge = accordionElement.querySelector('.category-badge');

        if (badge) {
            badge.textContent = checkedCount;

            if (checkedCount > 0) {
                badge.classList.add('has-active');
                accordionElement.classList.add('has-active');
            } else {
                badge.classList.remove('has-active');
                accordionElement.classList.remove('has-active');
            }
        }
    },

    showInvalidPageError() {
        const tabSearch = document.getElementById('tab-search');
        if (tabSearch) {
            tabSearch.innerHTML = '<div style="padding:15px; color:#c00; text-align:center;">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        }
    }
};

/**
 * ============================================================================
 * 5. MAIN APP : Orchestrateur principal
 * ============================================================================
 */
const App = {
    async init() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        // 1. Gestion du dernier domaine visité
        const storageData = await StorageService.get(['knownFilters', 'lastVisitedDomain', 'lastVisitedCulture']);
        let lastDomain = storageData.lastVisitedDomain || 'www.logos.com';
        let lastCulture = storageData.lastVisitedCulture || '';

        const domainLabelEl = document.getElementById('lastDomainLabel');
        if (domainLabelEl) domainLabelEl.innerText = lastDomain;

        if (tab && tab.url && tab.url.includes('logos.com')) {
            const activeUrlObj = new URL(tab.url);
            lastDomain = activeUrlObj.hostname;
            const cultureParam = activeUrlObj.searchParams.get('culture');
            if (cultureParam) lastCulture = cultureParam;
            await StorageService.saveLastVisited(lastDomain, lastCulture);
            if (domainLabelEl) domainLabelEl.innerText = lastDomain;
        }

        // 2. Bouton réouverture dernier site
        const openLastSiteBtn = document.getElementById('openLastSiteBtn');
        if (openLastSiteBtn) {
            openLastSiteBtn.addEventListener('click', () => {
                let targetSearchUrl = `https://${lastDomain}/search`;
                if (lastCulture) targetSearchUrl += `?culture=${lastCulture}`;
                if (tab && tab.id) chrome.tabs.update(tab.id, { url: targetSearchUrl });
                else chrome.tabs.create({ url: targetSearchUrl });
                window.close();
            });
        }

        // 3. Validation de la page
        if (!tab || !tab.url || !tab.url.includes('logos.com/search')) {
            UIManager.showInvalidPageError();
            return;
        }

        const currentUrl = new URL(tab.url);
        const searchParams = currentUrl.searchParams;

        // 4. Initialisation UI de base
        UIManager.initTabs();
        UIManager.fillInputs(searchParams);

        // 5. Récupération des filtres AJAX
        const { ajaxFilters, ajaxUrlString, ajaxResponseRaw } = await ApiService.fetchFilters(tab.url);

        // 6. Mise à jour de l'historique dans le Storage
        let knownFilters = storageData.knownFilters || {};
        knownFilters = await StorageService.updateKnownFilters(ajaxFilters, knownFilters);

        // 7. Préparation des données par catégorie
        const rawUrlFilters = UrlBuilder.parseUrlFilters(searchParams);
        const activeAjaxIds = new Set(ajaxFilters.map(f => f.id));

        const categoriesActiveMap = {};
        const categoriesHistoryMap = {};
        let historyCount = 0;

        Object.keys(knownFilters).forEach(filterId => {
            const isPresentInAjax = activeAjaxIds.has(filterId);
            const ajaxItem = ajaxFilters.find(f => f.id === filterId);

            // Vérification si la facette est cochée dans l'URL ou dans le retour API
            const isChecked = rawUrlFilters.includes(filterId) ||
                rawUrlFilters.some(urlF => urlF.startsWith(filterId.split('_')[0])) ||
                Boolean(ajaxItem && ajaxItem.isSelected);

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

        // 8. Rendu des accordéons
        UIManager.renderFilterAccordions(document.getElementById('activeFiltersList'), categoriesActiveMap);
        UIManager.renderFilterAccordions(document.getElementById('historyFiltersList'), categoriesHistoryMap);

        const historyCountEl = document.getElementById('historyCount');
        if (historyCountEl) historyCountEl.innerText = historyCount;

        // 9. Tracking & Debug
        const trackingData = UrlBuilder.extractTrackingData(searchParams);
        UIManager.renderDebugInfo(ajaxUrlString, ajaxResponseRaw, trackingData);

        // 10. Mise à jour dynamique de l'URL
        const updatePreview = () => {
            const finalUrl = UrlBuilder.buildNewUrl(tab.url, searchParams, trackingData);
            const urlPreviewEl = document.getElementById('urlPreview');
            if (urlPreviewEl) urlPreviewEl.value = finalUrl;
            return finalUrl;
        };

        document.querySelectorAll('input, select').forEach(el => {
            el.addEventListener('change', updatePreview);
            el.addEventListener('input', updatePreview);
        });

        updatePreview();

        // 11. Actions Boutons
        const copyBtn = document.getElementById('copyUrlBtn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(updatePreview());
                alert('URL copiée dans le presse-papier !');
            });
        }

        const applyBtn = document.getElementById('applyUrlBtn');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => {
                chrome.tabs.update(tab.id, { url: updatePreview() });
                window.close();
            });
        }

        const purgeBtn = document.getElementById('purgeHistoryBtn');
        if (purgeBtn) {
            purgeBtn.addEventListener('click', async () => {
                await StorageService.purgeHistory(ajaxFilters, knownFilters);
                location.reload();
            });
        }
    }
};

// Démarrage
document.addEventListener('DOMContentLoaded', () => App.init());