# 🗺️ Feuille de route du projet (*Roadmap*)

---

## 🔹 Étape 1 : Refonte CSS & Fluidité UI *(Court terme)*

* [x] **Dimensionnement & Unités :**
  * Redimensionner la fenêtre popup.
  * Passer l'ensemble des marges, espacements et tailles de polices en unités `rem`.
  * Agrandir la largeur et la hauteur globale du popup.
* [x] **Nettoyage CSS :**
  * Supprimer tous les styles `in-line` (ex: `style="display: none;"`).
  * Créer et utiliser des classes utilitaires globales dans `popup.css` (ex: `.hidden`, `.badge-remove`).
* [ ] **Maintien du DOM sans rechargement :** ANNULÉ pour le moment
  * Supprimer l'usage de `location.reload()` après un import ou une réinitialisation.
  * Mettre en place un rafraîchissement ciblé des composants du DOM (`UIManager.renderPresets()`, `UIManager.renderFilters()`).

---

## 🔹 Étape 2 : Import / Export Avancé & Validation JSON *(Moyen terme)*

* [ ] **Validation de schéma JSON :**
  * Créer le moteur `validateImportSchema(data)`.
  * Contrôler la présence du numéro de version (`version: "1.0"`).
  * Vérifier la conformité de la structure des données transmises.
* [ ] **Module d'Exportation Sélective :**
  * Ajouter une interface/modal de sélection des éléments à exporter (`currentFilters`, `historyFilters`, `presets`).
  * Générer un fichier `.json` de sauvegarde horodaté.
* [ ] **Module d'Importation Sélective & Fusion :**
  * Proposer une interface d'importation avec choix du mode :
    * **Fusion (*Merge*) :** Enrichit le stockage local sans supprimer les éléments existants.
    * **Remplacement (*Overwrite*) :** Écrase et remplace la totalité des données.
  * Appliquer les modifications directement en mémoire local storage.
* [ ] **Gestion des filtres :**
  * **Nettoyage sélectif :** Permettre la suppression individuelle ou par lots de filtres/présets sans faire un reset complet.

---

## 🔹 Étape 3 : Performances & Optimisations *(Avancé)*

* [ ] **Optimisation des rendus DOM :**
  * Implémenter `DocumentFragment` pour injecter la liste des filtres et facettes en une seule manipulation du DOM.
* [ ] **Recherche fluide (Debouncing) :**
  * Ajouter un *debounce* (200 à 300 ms) sur la barre de recherche interne des filtres afin d'éviter les filtrages excessifs lors de la saisie.

* [ ] **Robustesse :**
  * **Gestion des erreurs :** Ajouter des messages explicites en cas d'échec de lecture du chrome.storage.
  * **Validation Cross-browser :** S'assurer du bon fonctionnement dans les navigateurs basés sur Chromium.

---

## 🔹 Étape 4 : Tests, Recette & Packaging *(Finalisation)*

* [ ] **Tests d'intégration complets :**
  * Valider la boucle complète d'exportation et d'importation (modes Fusion et Remplacement).
  * Tester l'application et la génération des filtres en direct sur un onglet Logos actif.
  * Tester la résistance aux erreurs (importation de fichiers JSON invalides ou altérés).
* [ ] **Manifest & Icônes :**
  * Déclarer les icônes requises (16x16, 48x48, 128x128) dans `manifest.json`.
  * Vérifier l'exactitude des permissions requises (`storage`, `tabs`, `activeTab`).
* [ ] **Documentation & Livrables :**
  * Documenter l'ensemble des fonctions JS en JSDoc.
  * Mettre à jour le fichier `README.md` avec la nouvelle documentation d'import/export avancé.
  * Générer le fichier ZIP d'empaquetage final prêt pour la distribution.
  