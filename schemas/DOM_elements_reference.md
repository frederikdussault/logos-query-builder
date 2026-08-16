# Tables des éléments DOM de popup.html référencés par popup.js

Généré par IA Gemini

## Buts

* Lister tous les éléments que le code JS gère
* S'assurer que le schéma html_structure.json inventorit tous ces éléments
* Bonus: vérifier si le CSS couvre chacun de ces éléments

## Table

| Portée (Module / Fonction) | Type d'élément | Identifiant / Sélecteur CSS | Informations complémentaires (Classes, Filtres, Rôle) |
| :--- | :--- | :--- | :--- |
| **UIManager.initTabs** | Bouton | `.tab-btn` | Boutons d'onglets de l'interface (utilise `data-tab`) |
| **UIManager.initTabs** | Conteneur | `.tab-content` | Contenu lié aux onglets |
| **UIManager.initTabs** | Conteneur | `#<btn.dataset.tab>` | Cible dynamique lors du clic sur un onglet |
| **UIManager.fillInputs** / **getFormState** / **applyPresetToForm** | Champ Texte | `#queryInput` | Champ de recherche principale |
| **UIManager.fillInputs** / **getFormState** / **applyPresetToForm** | Sélecteur | `#sortBySelect` | Option de tri (`Relevance`, etc.) |
| **UIManager.fillInputs** / **getFormState** / **applyPresetToForm** | Sélecteur | `#limitSelect` | Limite d'éléments affichés (ex: `30`) |
| **UIManager.fillInputs** / **getFormState** / **applyPresetToForm** | Sélecteur | `#ownershipSelect` | Filtre de possession (`all`, etc.) |
| **UIManager.getFormState** / **applyPresetToForm** | Cases à cocher | `.filter-checkbox` | Filtres actifs (sélectionnés via `:checked`) |
| **UIManager.applyPresetToForm** / **updateBadgeState** | Conteneur | `.filter-category-accordion` | Accordéon regroupant une catégorie de filtres |
| **UIManager.renderDebugInfo** | Élément Texte | `#ajaxUrl` | Zone d'affichage de l'URL Ajax générée |
| **UIManager.renderDebugInfo** | Élément Texte | `#ajaxResult` | Zone d'affichage de la réponse Ajax brute |
| **UIManager.renderDebugInfo** | Élément Texte | `#trackingInfo` | Zone d'affichage des paramètres de suivi |
| **UIManager.updateBadgeState** | Indicateur | `input[type="checkbox"]` | Checkboxes comptées au sein d'un accordéon |
| **UIManager.updateBadgeState** | Conteneur | `.category-badge` | Badge affichant le nombre de filtres sélectionnés |
| **UIManager.decrementHistoryCount** | Élément Texte | `#historyCount` | Compteur des filtres enregistrés dans l'historique |
| **ApiService.fetchFilters** *(fallback)* | Éléments divers | `[class*="facet"], [class*="filter"]` | Regroupements de filtres dans la réponse HTML |
| **ApiService.fetchFilters** *(fallback)* | Titre | `h3, h4, [class*="title"]` | Titre/Nom de la catégorie de filtres |
| **ApiService.fetchFilters** *(fallback)* | Interactions | `input[type="checkbox"], a[data-filter]` | Éléments d'interaction/filtre individuels |
