/**
 * ============================================================================
 * 1. STORAGE SERVICE: Persistence management (chrome.storage.local)
 * ============================================================================
 */
/**
 * MODULE DECLARATION: StorageService
 * Role: Encapsulates all direct interactions with Chrome local storage API.
 * Used by: AppController.#setupDomainInfo(), AppController.#loadAndRenderFilters(), AppController.#bindEvents()
 */
const StorageService = {
    /**
     * DECLARATION: get
     * Reads data from chrome.storage.local.
     * @param {Array<string>|string|Object} keys - Keys to retrieve
     * @returns {Promise<Object>} Retrieved key-value pairs
     * USED IN: StorageService.removeHistoryFilter(), StorageService.exportAllData(), AppController.#setupDomainInfo(), AppController.#loadAndRenderFilters()
     */
    async get(keys) {
        return await chrome.storage.local.get(keys);
    },

    /**
     * DECLARATION: set
     * Writes data to chrome.storage.local.
     * @param {Object} data - Key-value pairs to store
     * @returns {Promise<void>}
     * USED IN: StorageService.saveLastVisited(), StorageService.updateKnownFilters(), StorageService.removeHistoryFilter(), StorageService.clearSection(), StorageService.savePreset(), StorageService.deletePreset(), StorageService.importAllData()
     */
    async set(data) {
        return await chrome.storage.local.set(data);
    },

    /**
     * DECLARATION: saveLastVisited
     * Stores the last visited Logos domain and culture settings.
     * @param {string} domain - Hostname of the visited site
     * @param {string} culture - Culture query parameter value
     * @returns {Promise<void>}
     * USED IN: AppController.#setupDomainInfo()
     */
    async saveLastVisited(domain, culture) {
        await this.set({ lastVisitedDomain: domain, lastVisitedCulture: culture });
    },

    /**
     * DECLARATION: updateKnownFilters
     * Merges newly discovered AJAX filters into the local known filters storage.
     * @param {Array<Object>} ajaxFilters - Filter list retrieved via fetch
     * @param {Object} knownFilters - Currently stored known filters
     * @returns {Promise<Object>} Updated known filters map
     * USED IN: AppController.#loadAndRenderFilters()
     */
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

    /**
     * DECLARATION: removeHistoryFilter
     * Removes an individual off-page filter entry from local storage history.
     * @param {string} filterId - ID of the filter to remove
     * @returns {Promise<Object>} Updated known filters object
     * USED IN: AppController.#bindEvents()
     */
    async removeHistoryFilter(filterId) {
        const data = await this.get(['knownFilters']);
        const knownFilters = data.knownFilters || {};

        if (knownFilters[filterId]) {
            delete knownFilters[filterId];
            await this.set({ knownFilters });
        }
        return knownFilters;
    },

    /**
     * DECLARATION: clearSection
     * Clears a specific section of local storage (history filters or presets).
     * @param {'historyFilters' | 'presets'} sectionKey - Storage section to clear
     * @returns {Promise<void>}
     * USED IN: AppController.#bindEvents()
     */
    async clearSection(sectionKey) {
        if (sectionKey === 'historyFilters') {
            await this.set({ knownFilters: {} });
        } else if (sectionKey === 'presets') {
            await this.set({ presets: {} });
        }
    },

    /**
     * DECLARATION: getPresets
     * Fetches all saved search presets from storage.
     * @returns {Promise<Object>} Map of named search presets
     * USED IN: StorageService.savePreset(), StorageService.deletePreset(), AppController.#loadAndRenderFilters(), AppController.#bindEvents()
     */
    async getPresets() {
        const data = await this.get(['presets']);
        return data.presets || {};
    },

    /**
     * DECLARATION: savePreset
     * Saves a full search form state under a given preset name.
     * @param {string} name - Unique preset identifier
     * @param {Object} presetData - Form state object containing query, parameters, and filters
     * @returns {Promise<Object>} Updated presets map
     * USED IN: AppController.#bindEvents()
     */
    async savePreset(name, presetData) {
        const presets = await this.getPresets();
        presets[name] = presetData;
        await this.set({ presets });
        return presets;
    },

    /**
     * DECLARATION: deletePreset
     * Deletes a search preset by name.
     * @param {string} name - Name of the preset to delete
     * @returns {Promise<Object>} Updated presets map
     * USED IN: AppController.#bindEvents()
     */
    async deletePreset(name) {
        const presets = await this.getPresets();
        delete presets[name];
        await this.set({ presets });
        return presets;
    },

    /**
     * DECLARATION: clearAll
     * Factory reset: Clears all chrome.storage.local content.
     * @returns {Promise<void>}
     * USED IN: AppController.#bindEvents()
     */
    async clearAll() {
        await chrome.storage.local.clear();
    },

    /**
     * DECLARATION: exportAllData
     * Exports all stored extension data to a downloadable JSON payload.
     * @returns {Promise<Object>} Entire storage contents
     * USED IN: AppController.#bindEvents()
     */
    async exportAllData() {
        return await this.get(null);
    },

    /**
     * DECLARATION: importAllData
     * Overwrites local storage with imported JSON dataset.
     * @param {Object} importedData - Parsed JSON data to restore
     * @returns {Promise<void>}
     * USED IN: AppController.#bindEvents()
     */
    async importAllData(importedData) {
        if (importedData && typeof importedData === 'object') {
            await chrome.storage.local.clear();
            await this.set(importedData);
        }
    }
};

/**
 * ============================================================================
 * 2. URL BUILDER: Logos URL parsing and generation engine
 * ============================================================================
 */
/**
 * MODULE DECLARATION: UrlBuilder
 * Role: Pure URL parsing and formatting logic completely decoupled from DOM access.
 * Used by: AppController.#loadAndRenderFilters(), AppController.#bindEvents()
 */
const UrlBuilder = {
    /**
     * DECLARATION: parseUrlFilters
     * Parses active filter IDs from the 'filters' query parameter in a Logos URL.
     * @param {URLSearchParams} searchParams - Current URL search parameters
     * @returns {Array<string>} Array of parsed filter IDs
     * USED IN: AppController.#loadAndRenderFilters()
     */
    parseUrlFilters(searchParams) {
        const rawUrlParam = searchParams.get('filters') || '';
        if (!rawUrlParam) return [];

        return rawUrlParam
            .split(/\+|\s+/)
            .map(item => decodeURIComponent(item).trim())
            .filter(Boolean);
    },

    /**
     * DECLARATION: extractTrackingData
     * Extracts marketing and tracking parameters to preserve them across URL updates.
     * @param {URLSearchParams} searchParams - Current URL search parameters
     * @returns {Object} Extracted tracking key-value pairs
     * USED IN: AppController.init()
     */
    extractTrackingData(searchParams) {
        const trackingKeys = ['irclickid', 'sharedid', 'irpid', 'irgwc', 'afsrc', 'utm_medium', 'utm_source', 'utm_auth_action'];
        const trackingData = {};
        trackingKeys.forEach(k => { if (searchParams.has(k)) trackingData[k] = searchParams.get(k); });
        return trackingData;
    },

    /**
     * DECLARATION: buildNewUrl
     * Constructs a formatted Logos search URL based on explicit state input.
     * @param {string} baseUrl - Base active tab URL
     * @param {URLSearchParams} searchParams - Initial search parameters
     * @param {Object} trackingData - Preserved tracking parameters
     * @param {Object} formState - User inputs extracted from UI { query, sortBy, limit, ownership, selectedFilters }
     * @returns {string} Fully constructed destination URL
     * USED IN: AppController.#bindEvents()
     */
    buildNewUrl(baseUrl, searchParams, trackingData, formState = {}) {
        const newUrl = new URL(baseUrl);

        // Search keywords
        const q = formState.query ? formState.query.trim() : '';
        if (q) newUrl.searchParams.set('query', q);
        else newUrl.searchParams.delete('query');

        // Standard parameters
        if (formState.sortBy) newUrl.searchParams.set('sortBy', formState.sortBy);
        if (formState.limit) newUrl.searchParams.set('limit', formState.limit);
        if (formState.ownership) newUrl.searchParams.set('ownership', formState.ownership);

        // Retain view and pagination states
        if (searchParams.has('page')) newUrl.searchParams.set('page', searchParams.get('page'));
        if (searchParams.has('viewMode')) newUrl.searchParams.set('viewMode', searchParams.get('viewMode'));
        if (searchParams.has('geographicAvailability')) newUrl.searchParams.set('geographicAvailability', searchParams.get('geographicAvailability'));

        ['useFuzzySearch', 'autoFacets'].forEach(param => {
            if (searchParams.has(param)) newUrl.searchParams.set(param, searchParams.get(param));
        });

        // Multi-filter string construction linked with '+'
        const selectedFilters = formState.selectedFilters || [];
        if (selectedFilters.length > 0) {
            newUrl.searchParams.set('filters', selectedFilters.join('+'));
        } else {
            newUrl.searchParams.delete('filters');
        }

        // Preserve tracking parameters
        Object.keys(trackingData).forEach(k => newUrl.searchParams.set(k, trackingData[k]));

        // Explicitly remove temporary parameters
        newUrl.searchParams.delete('isAjax');

        // Preserve raw '+' in 'filters' parameter
        return newUrl.toString().replace(/filters=([^&]+)/, (match, p1) => {
            return 'filters=' + p1.replace(/%2B/gi, '+');
        });
    }
};

/**
 * ============================================================================
 * 3. API SERVICE: Communication with Logos API & Fetching
 * ============================================================================
 */
/**
 * MODULE DECLARATION: ApiService
 * Role: Network requests execution and response processing for Logos facets.
 * Used by: AppController.#loadAndRenderFilters()
 */
const ApiService = {
    /**
     * DECLARATION: fetchFilters
     * Sends background Ajax request to fetch current page available facets.
     * @param {string} tabUrl - Active tab URL
     * @returns {Promise<Object>} Contains parsed ajaxFilters, used ajaxUrlString, and ajaxResponseRaw
     * USED IN: AppController.#loadAndRenderFilters()
     */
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
                    // Fallback HTML parsing if response is not JSON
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
                ajaxResponseRaw = `HTTP Error: ${response.status} ${response.statusText}`;
            }
        } catch (err) {
            console.error("Ajax Fetch Error:", err);
            ajaxResponseRaw = `Request Error: ${err.message}`;
        }

        return { ajaxFilters, ajaxUrlString, ajaxResponseRaw };
    }
};

/**
 * ============================================================================
 * 4. FILTER PROCESSOR: Logical processing and filter grouping
 * ============================================================================
 */
/**
 * MODULE DECLARATION: FilterProcessor
 * Role: Domain logic for intersecting, checking, and splitting filters into Active vs History categories.
 * Used by: AppController.#loadAndRenderFilters()
 */
const FilterProcessor = {
    /**
     * DECLARATION: groupFilters
     * Separates stored known filters into active page filters and off-page history filters.
     * @param {Object} knownFilters - Filter map from storage
     * @param {Array<Object>} ajaxFilters - Filters returned by current page fetch
     * @param {Array<string>} rawUrlFilters - Filter IDs parsed from active URL
     * @returns {Object} { categoriesActiveMap, categoriesHistoryMap, historyCount }
     * USED IN: AppController.#loadAndRenderFilters()
     */
    groupFilters(knownFilters, ajaxFilters, rawUrlFilters) {
        const activeAjaxIds = new Set(ajaxFilters.map(f => f.id));
        const categoriesActiveMap = {};
        const categoriesHistoryMap = {};
        let historyCount = 0;

        Object.keys(knownFilters).forEach(filterId => {
            const isPresentInAjax = activeAjaxIds.has(filterId);
            const ajaxItem = ajaxFilters.find(f => f.id === filterId);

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

        return { categoriesActiveMap, categoriesHistoryMap, historyCount };
    }
};

/**
 * ============================================================================
 * 5. UI MANAGER: DOM rendering and manipulation
 * ============================================================================
 */
/**
 * MODULE DECLARATION: UIManager
 * Role: DOM updates, accordion generation, form extraction, and event UI helpers.
 * Used by: AppController.#setupDomainInfo(), AppController.#loadAndRenderFilters(), AppController.#bindEvents()
 */
const UIManager = {
    elements: {
        header: {
            button: null,
            nav: {}
        },
        main: {
            tabSearch: {
                queryInput: null,
                sortBySelect: null,
                limitSelect: null,
                ownershipSelect: null,
            },
            tabFilters: {
                presetsBox: null,
                filterSearchBox: null,
                filterHistory: null,
            },
            tabAdvanced: {
                ajaxUrlEl: null,
                ajaxResultEl: null,
                trackingInfoEl: null,
            },
            tabSettings: {
                exportDataBtn: null,
                importDataBtn: null,
                resetDataBtn: null,
            },
        },
        footer: {

        },
    },

    /**
     * DECLARATION: initTabs
     * Binds tab switching clicks in popup UI.
     * USED IN: AppController.#loadAndRenderFilters()
     */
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

    /**
     * DECLARATION: fillInputs
     * Populates form controls from URL search parameters.
     * @param {URLSearchParams} searchParams - Active URL search parameters
     * USED IN: AppController.#loadAndRenderFilters()
     */
    fillInputs(searchParams) {
        const queryInput = document.getElementById('queryInput');
        const sortBySelect = document.getElementById('sortBySelect');
        const limitSelect = document.getElementById('limitSelect');
        const ownershipSelect = document.getElementById('ownershipSelect');

        if (queryInput) queryInput.value = searchParams.get('query') || '';
        if (sortBySelect) sortBySelect.value = searchParams.get('sortBy') || 'Relevance';
        if (limitSelect) limitSelect.value = searchParams.get('limit') || '30';
        if (ownershipSelect) ownershipSelect.value = searchParams.get('ownership') || 'all';
    },

    /**
     * DECLARATION: getFormState
     * Extracts current user input values from DOM form fields.
     * @returns {Object} { query, sortBy, limit, ownership, selectedFilters }
     * USED IN: AppController.#bindEvents()
     */
    getFormState() {
        const queryInput = document.getElementById('queryInput');
        const sortBySelect = document.getElementById('sortBySelect');
        const limitSelect = document.getElementById('limitSelect');
        const ownershipSelect = document.getElementById('ownershipSelect');

        const selectedFilters = Array.from(document.querySelectorAll('.filter-checkbox:checked')).map(cb => cb.value);

        return {
            query: queryInput ? queryInput.value : '',
            sortBy: sortBySelect ? sortBySelect.value : 'Relevance',
            limit: limitSelect ? limitSelect.value : '30',
            ownership: ownershipSelect ? ownershipSelect.value : 'all',
            selectedFilters
        };
    },

    /**
     * DECLARATION: applyPresetToForm
     * Applies preset object values to UI form controls and updates accordions.
     * @param {Object} presetData - Preset properties object
     * USED IN: AppController.#bindEvents()
     */
    applyPresetToForm(presetData) {
        if (!presetData) return;

        const queryInput = document.getElementById('queryInput');
        const sortBySelect = document.getElementById('sortBySelect');
        const limitSelect = document.getElementById('limitSelect');
        const ownershipSelect = document.getElementById('ownershipSelect');

        if (queryInput && presetData.query !== undefined) queryInput.value = presetData.query;
        if (sortBySelect && presetData.sortBy !== undefined) sortBySelect.value = presetData.sortBy;
        if (limitSelect && presetData.limit !== undefined) limitSelect.value = presetData.limit;
        if (ownershipSelect && presetData.ownership !== undefined) ownershipSelect.value = presetData.ownership;

        const targetFilters = presetData.selectedFilters || [];
        document.querySelectorAll('.filter-checkbox').forEach(cb => {
            cb.checked = targetFilters.includes(cb.value);
        });

        document.querySelectorAll('.filter-category-accordion').forEach(accordion => {
            this.updateBadgeState(accordion);
        });
    },

    /**
     * DECLARATION: renderDebugInfo
     * Fills technical debugging tab elements.
     * @param {string} ajaxUrlString - Fetch target URL
     * @param {string} ajaxResponseRaw - Raw response payload
     * @param {Object} trackingData - Preserved parameters
     * USED IN: AppController.#loadAndRenderFilters()
     */
    renderDebugInfo(ajaxUrlString, ajaxResponseRaw, trackingData) {
        const ajaxUrlEl = document.getElementById('ajaxUrl');
        if (ajaxUrlEl) ajaxUrlEl.innerText = ajaxUrlString;

        const ajaxResultEl = document.getElementById('ajaxResult');
        if (ajaxResultEl) ajaxResultEl.innerText = ajaxResponseRaw;

        const trackingInfoEl = document.getElementById('trackingInfo');
        if (trackingInfoEl) trackingInfoEl.innerText = JSON.stringify(trackingData, null, 2);
    },

    /**
     * DECLARATION: updateBadgeState
     * Recalculates and updates checked items badge for an accordion group.
     * @param {HTMLElement} accordionElement - Accordion container element
     * USED IN: UIManager.applyPresetToForm(), UIManager.renderFilterAccordions(), AppController.#bindEvents()
     */
    updateBadgeState(accordionElement) {
        if (!accordionElement) return;

        const checkedCount = accordionElement.querySelectorAll('input[type="checkbox"]:checked').length;
        const totalCount = accordionElement.querySelectorAll('input[type="checkbox"]').length;
        const badge = accordionElement.querySelector('.category-badge');

        if (badge) {
            badge.textContent = checkedCount > 0 ? checkedCount : totalCount;

            if (checkedCount > 0) {
                badge.classList.add('has-active');
                accordionElement.classList.add('has-active');
            } else {
                badge.classList.remove('has-active');
                accordionElement.classList.remove('has-active');
            }
        }
    },

    /**
     * DECLARATION: decrementHistoryCount
     * Decrements global history counter badge by 1.
     * USED IN: AppController.#bindEvents()
     */
    decrementHistoryCount() {
        const historyCountEl = document.getElementById('historyCount');
        if (historyCountEl) {
            let current = parseInt(historyCountEl.innerText, 10) || 0;
            historyCountEl.innerText = Math.max(0, current - 1);
        }
    },

    /**
     * DECLARATION: renderFilterAccordions
     * Generates HTML details/summary accordions for filter categories.
     * @param {HTMLElement} container - Target container element
     * @param {Object} categoryMap - Categorized filter lists
     * @param {boolean} isHistory - Flag indicating history filter rendering (adds delete button)
     * USED IN: AppController.#loadAndRenderFilters()
     */
    renderFilterAccordions(container, categoryMap, isHistory = false) {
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

                const deleteBtnHtml = isHistory
                    ? `<button type="button" class="btn-delete-filter" data-filter-id="${filter.id}" title="Supprimer ce filtre de l'historique">&times;</button>`
                    : '';

                item.innerHTML = `
                    <input type="checkbox" value="${filter.id}" ${filter.isChecked ? 'checked' : ''} class="filter-checkbox">
                    <label>${filter.label}</label>
                    ${deleteBtnHtml}
                `;
                itemsList.appendChild(item);
            });

            details.appendChild(itemsList);
            container.appendChild(details);

            this.updateBadgeState(details);
        });
    },

    /**
     * DECLARATION: showInvalidPageError
     * Displays invalid domain warning in popup interface.
     * USED IN: AppController.init()
     */
    showInvalidPageError() {
        const tabSearch = document.getElementById('tab-search');
        if (tabSearch) {
            tabSearch.innerHTML = '<div class="error-message">⚠️ Veuillez ouvrir l\'extension sur une page de recherche Logos.com (https://*.logos.com/search).</div>';
        }
    },

    /**
     * DECLARATION: showGlobalError
     * Displays top-level critical error message.
     * @param {string} message - Error text
     * USED IN: AppController.init()
     */
    showGlobalError(message) {
        const container = document.body;
        if (container) {
            container.innerHTML = `<div class="error-message">⚠️ ${message}</div>`;
        }
    },

    /**
     * DECLARATION: setupFilterSearch
     * Attaches dynamic text search listener to filter list input.
     * USED IN: AppController.#loadAndRenderFilters()
     */
    setupFilterSearch() {
        const searchInput = document.getElementById('filterSearchInput');
        const clearBtn = document.getElementById('clearFilterSearchBtn');

        if (!searchInput) return;

        const handleSearch = () => {
            const query = searchInput.value.toLowerCase().trim();

            if (clearBtn) {
                clearBtn.style.display = query.length > 0 ? 'inline-block' : 'none';
            }

            this.applyFilterSearch(query);
        };

        searchInput.addEventListener('input', handleSearch);

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                searchInput.value = '';
                handleSearch();
                searchInput.focus();
            });
        }
    },

    /**
     * DECLARATION: applyFilterSearch
     * Filters visibility of accordions and filter items based on keyword match.
     * @param {string} query - Keyword search query
     * USED IN: UIManager.setupFilterSearch()
     */
    applyFilterSearch(query) {
        const accordions = document.querySelectorAll('#tab-filters details.filter-category-accordion');

        accordions.forEach(accordion => {
            const categoryNameEl = accordion.querySelector('.filter-category-summary strong');
            const categoryName = categoryNameEl ? categoryNameEl.textContent.toLowerCase() : '';
            const items = accordion.querySelectorAll('.filter-item');

            let visibleItemsCount = 0;

            items.forEach(item => {
                const labelEl = item.querySelector('label');
                const labelText = labelEl ? labelEl.textContent.toLowerCase() : '';

                const isMatch = labelText.includes(query) || categoryName.includes(query);

                if (isMatch) {
                    item.style.display = '';
                    visibleItemsCount++;
                } else {
                    item.style.display = 'none';
                }
            });

            if (visibleItemsCount > 0) {
                accordion.style.display = '';
                if (query.length > 0) {
                    accordion.open = true;
                }
            } else {
                accordion.style.display = 'none';
            }
        });
    },

    /**
     * DECLARATION: renderPresetsList
     * Populates select dropdown options with saved presets.
     * @param {Object} presets - Presets object from storage
     * USED IN: AppController.#loadAndRenderFilters(), AppController.#bindEvents()
     */
    renderPresetsList(presets) {
        const select = document.getElementById('presetSelect');
        if (!select) return;

        select.innerHTML = '<option value="">-- Sélectionnez un filtre sauvegardé --</option>';
        Object.keys(presets).forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });
    },

    /**
     * DECLARATION: getSelectedPresetName
     * Returns currently selected preset name from select dropdown.
     * @returns {string} Selected option value
     * USED IN: AppController.#bindEvents()
     */
    getSelectedPresetName() {
        const select = document.getElementById('presetSelect');
        return select ? select.value : '';
    },

    /**
     * DECLARATION: triggerDownload
     * Triggers a browser file download from a string content.
     * @param {string} content - Text payload
     * @param {string} fileName - File name for download
     * USED IN: AppController.#bindEvents()
     */
    triggerDownload(content, fileName) {
        const blob = new Blob([content], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
};

/**
 * ============================================================================
 * 6. MAIN APP: Main Orchestrator
 * ============================================================================
 */
/**
 * CLASS DECLARATION: AppController
 * Role: Coordinates overall application life-cycle and event bindings.
 * Used by: Global script entry point
 */
class AppController {
    /**
     * DECLARATION: init
     * Main entrance point triggered when popup DOM content loads.
     * USED IN: Global DOMContentLoaded listener
     */
    async init() {
        try {
            const tab = await this.#getActiveTab();

            await this.#setupDomainInfo(tab);

            if (!this.#isValidLogosPage(tab)) {
                UIManager.showInvalidPageError();
                return;
            }

            const searchParams = new URL(tab.url).searchParams;
            const trackingData = UrlBuilder.extractTrackingData(searchParams);

            await this.#loadAndRenderFilters(tab, searchParams, trackingData);
            this.#bindEvents(tab, searchParams, trackingData);

        } catch (error) {
            console.error("Critical error during application initialization:", error);
            UIManager.showGlobalError("Impossible d'initialiser l'extension.");
        }
    }

    /**
     * DECLARATION (PRIVATE): #getActiveTab
     * Gets current active tab from Chrome extension API.
     * @returns {Promise<chrome.tabs.Tab>} Active browser tab
     * USED IN: AppController.init()
     */
    async #getActiveTab() {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        return tab;
    }

    /**
     * DECLARATION (PRIVATE): #isValidLogosPage
     * Validates if target tab URL points to a valid Logos search page.
     * @param {chrome.tabs.Tab} tab - Tab object to inspect
     * @returns {boolean} True if tab URL matches search path
     * USED IN: AppController.init()
     */
    #isValidLogosPage(tab) {
        return Boolean(tab && tab.url && tab.url.includes('logos.com/search'));
    }

    /**
     * DECLARATION (PRIVATE): #setupDomainInfo
     * Restores last visited domain state and handles button navigation.
     * @param {chrome.tabs.Tab} tab - Active browser tab
     * USED IN: AppController.init()
     */
    async #setupDomainInfo(tab) {
        const storageData = await StorageService.get(['lastVisitedDomain', 'lastVisitedCulture']);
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
    }

    /**
     * DECLARATION (PRIVATE): #loadAndRenderFilters
     * Pipeline method to load storage data, fetch page facets, and render components.
     * @param {chrome.tabs.Tab} tab - Active browser tab
     * @param {URLSearchParams} searchParams - Current search parameters
     * @param {Object} trackingData - Extracted tracking parameters
     * USED IN: AppController.init()
     */
    async #loadAndRenderFilters(tab, searchParams, trackingData) {
        UIManager.initTabs();
        UIManager.fillInputs(searchParams);
        UIManager.setupFilterSearch();

        const presets = await StorageService.getPresets();
        UIManager.renderPresetsList(presets);

        const storageData = await StorageService.get(['knownFilters']);
        let knownFilters = storageData.knownFilters || {};

        const { ajaxFilters, ajaxUrlString, ajaxResponseRaw } = await ApiService.fetchFilters(tab.url);
        knownFilters = await StorageService.updateKnownFilters(ajaxFilters, knownFilters);

        const rawUrlFilters = UrlBuilder.parseUrlFilters(searchParams);

        const { categoriesActiveMap, categoriesHistoryMap, historyCount } = FilterProcessor.groupFilters(knownFilters, ajaxFilters, rawUrlFilters);

        UIManager.renderFilterAccordions(document.getElementById('activeFiltersList'), categoriesActiveMap, false);
        UIManager.renderFilterAccordions(document.getElementById('historyFiltersList'), categoriesHistoryMap, true);

        const historyCountEl = document.getElementById('historyCount');
        if (historyCountEl) historyCountEl.innerText = historyCount;

        UIManager.renderDebugInfo(ajaxUrlString, ajaxResponseRaw, trackingData);
    }

    /**
     * DECLARATION (PRIVATE): #bindEvents
     * Centralized event listener registrations for user interaction.
     * @param {chrome.tabs.Tab} tab - Active browser tab
     * @param {URLSearchParams} searchParams - Current search parameters
     * @param {Object} trackingData - Extracted tracking parameters
     * USED IN: AppController.init()
     */
    #bindEvents(tab, searchParams, trackingData) {
        const updatePreview = () => {
            const formState = UIManager.getFormState();
            const finalUrl = UrlBuilder.buildNewUrl(tab.url, searchParams, trackingData, formState);
            const urlPreviewEl = document.getElementById('urlPreview');
            if (urlPreviewEl) urlPreviewEl.value = finalUrl;
            return finalUrl;
        };

        // Dynamic badge update on checkbox state change
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('filter-checkbox')) {
                const accordion = e.target.closest('.filter-category-accordion');
                if (accordion) {
                    UIManager.updateBadgeState(accordion);
                }
            }
        });

        // Recalculate preview URL on input changes
        document.querySelectorAll('input, select').forEach(el => {
            el.addEventListener('change', updatePreview);
            el.addEventListener('input', updatePreview);
        });

        // --- SINGLE HISTORY FILTER DELETION ---
        const historyListEl = document.getElementById('historyFiltersList');
        if (historyListEl) {
            historyListEl.addEventListener('click', async (e) => {
                const deleteBtn = e.target.closest('.btn-delete-filter');
                if (!deleteBtn) return;

                const filterId = deleteBtn.dataset.filterId;
                if (!filterId) return;

                // Delete entry from local storage
                await StorageService.removeHistoryFilter(filterId);

                // Delete item element from DOM
                const filterItem = deleteBtn.closest('.filter-item');
                const accordion = deleteBtn.closest('.filter-category-accordion');

                if (filterItem) filterItem.remove();

                // Update category badge or remove empty accordion
                if (accordion) {
                    const remainingItems = accordion.querySelectorAll('.filter-item');
                    if (remainingItems.length === 0) {
                        accordion.remove();
                    } else {
                        UIManager.updateBadgeState(accordion);
                    }
                }

                // Decrement global history counter
                UIManager.decrementHistoryCount();
                updatePreview();
            });
        }

        // --- RESET BUTTONS ---
        // Clear all history filters
        const clearHistoryBtn = document.getElementById('purgeHistoryBtn');
        if (clearHistoryBtn) {
            clearHistoryBtn.addEventListener('click', async () => {
                if (confirm("Voulez-vous vraiment effacer tout l'historique des filtres hors-page ?")) {
                    await StorageService.clearSection('historyFilters');
                    const historyContainer = document.getElementById('historyFiltersList');
                    if (historyContainer) historyContainer.innerHTML = '';

                    const historyCountEl = document.getElementById('historyCount');
                    if (historyCountEl) historyCountEl.innerText = '0';

                    updatePreview();
                }
            });
        }

        // Complete Factory Reset
        const resetAllBtn = document.getElementById('resetAllDataBtn');
        if (resetAllBtn) {
            resetAllBtn.addEventListener('click', async () => {
                if (confirm("⚠️ ATTENTION : Cela supprimera tous les filtres sauvegardés et vos présets. Continuer ?")) {
                    await StorageService.clearAll();

                    // Vider / Rendre à nouveau les vues
                    UIManager.renderPresetsList({});
                    await this.#loadAndRenderFilters();

                    // Mettre à jour la prévisualisation de l'URL
                    this.updatePreview();
                }
            });
        }

        // --- IMPORT / EXPORT DATA MANAGEMENT ---
        const exportBtn = document.getElementById('exportDataBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', async () => {
                const data = await StorageService.exportAllData();
                const jsonStr = JSON.stringify(data, null, 2);
                const fileName = `logos-query-builder-backup-${new Date().toISOString().slice(0, 10)}.json`;
                UIManager.triggerDownload(jsonStr, fileName);
            });
        }

        const importBtn = document.getElementById('importDataBtn');
        const fileInput = document.getElementById('importFileInput');

        if (importBtn && fileInput) {
            // Déclenche l'ouverture du sélecteur de fichier HTML existant
            importBtn.addEventListener('click', () => {
                fileInput.value = ''; // Réinitialise la sélection pour permettre d'importer le même fichier plusieurs fois
                fileInput.click();
            });

            // Écoute le changement sur l'input HTML existant
            fileInput.addEventListener('change', async (event) => {
                const file = event.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const importedData = JSON.parse(e.target.result);
                        if (confirm("L'importation va remplacer toutes vos données actuelles. Continuer ?")) {
                            await StorageService.importAllData(importedData);

                            // Rafraîchissement ciblé du DOM sans recharger la fenêtre
                            const presets = await StorageService.getPresets();
                            UIManager.renderPresetsList(presets);
                            await this.#loadAndRenderFilters();
                            this.updatePreview();

                            alert('Données importées avec succès !');
                        }
                    } catch (err) {
                        alert("Erreur lors de la lecture du fichier JSON : " + err.message);
                    }
                };
                reader.readAsText(file);
            });
        }

        // --- PRESET MANAGEMENT ---
        const savePresetBtn = document.getElementById('savePresetBtn');
        if (savePresetBtn) {
            savePresetBtn.addEventListener('click', async () => {
                const presetName = prompt("Entrez un nom pour ce préset :");
                if (!presetName || !presetName.trim()) return;

                const formState = UIManager.getFormState();
                const updatedPresets = await StorageService.savePreset(presetName.trim(), formState);

                UIManager.renderPresetsList(updatedPresets);
                const select = document.getElementById('presetSelect');
                if (select) select.value = presetName.trim();

                alert(`Préset "${presetName.trim()}" sauvegardé avec succès !`);
            });
        }

        const presetSelect = document.getElementById('presetSelect');
        if (presetSelect) {
            presetSelect.addEventListener('change', async () => {
                const selectedName = presetSelect.value;
                if (!selectedName) return;

                const presets = await StorageService.getPresets();
                const presetData = presets[selectedName];

                if (presetData) {
                    UIManager.applyPresetToForm(presetData);
                    updatePreview();
                }
            });
        }

        const deletePresetBtn = document.getElementById('deletePresetBtn');
        if (deletePresetBtn) {
            deletePresetBtn.addEventListener('click', async () => {
                const selectedName = UIManager.getSelectedPresetName();
                if (!selectedName) {
                    alert("Veuillez d'abord sélectionner un préset à supprimer.");
                    return;
                }

                if (confirm(`Voulez-vous vraiment supprimer le préset "${selectedName}" ?`)) {
                    const updatedPresets = await StorageService.deletePreset(selectedName);
                    UIManager.renderPresetsList(updatedPresets);
                    updatePreview();
                }
            });
        }

        // Initial preview calculation
        updatePreview();

        // Copy and Apply action button handlers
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
    }
}

// Global App Instance
const App = new AppController();

// Automatic startup upon DOM load
document.addEventListener('DOMContentLoaded', () => App.init());