# Plan de travail pour l'IA

## 🚦 État des Lieux : Où nous en sommes

Étape 4 (Gestion granulaire des données dans la mémoire locale) : TERMINÉE ! ✅

Suppression individuelle d'un filtre dans l'historique (icône ×).

Nettoyage ciblé de l'historique hors-page ou des présets.

Réinitialisation complète (Reset Usine).

Conservation du comportement dynamique des badges d'accordéon (updateBadgeState).

## 🎯 Prochaine Étape : Étape 5 (Import / Export & Validation JSON)

Lorsque vous serez de retour, nous pourrons attaquer l'Étape 5 selon le déroulé prévu :

5.1 Validation de schéma JSON : Création du moteur validateImportSchema (contrôle du numéro de version v1.0 et vérification de la structure des données).

5.2 Module d'Exportation Sélective : Interface de sélection (currentFilters, historyFilters, presets) et génération du fichier .json horodaté.

5.3 Module d'Importation Sélective & Fusion : Interface d'importation avec option de mode (Fusion/Merge ou Remplacement/Overwrite) et application dans la mémoire.

## 🗺️ Rappel de la suite de la feuille de route

Étape 6 : Corrections diverses & Optimisations UX

6.1 Maintien de l'onglet actif et suppression dynamique du DOM (sans location.reload()).

6.2 Refonte des dimensions (agrandissement de la fenêtre, passage aux unités rem et augmentation des polices).

6.3 Conversion des styles in-line en classes CSS (.hidden, etc.).

## Étape 7 : Recette finale, Polissage & Performances

7.1 Améliorations de performance (rendu via DocumentFragment, debouncing sur la recherche).

7.2 Recette finale et validation du manifest.
