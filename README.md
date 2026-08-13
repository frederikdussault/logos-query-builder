# 🔍 Logos Query Builder

**Logos Query Builder** est une extension Chrome conçue pour optimiser et faciliter la recherche sur les sites **Logos Bible Software** (`*.logos.com/search`). 

Elle permet de manipuler facilement les paramètres d'URL, de filtrer les résultats avec précision, de sauvegarder vos configurations de recherche sous forme de présets et de gérer l'historique de vos filtres.

## ✨ Fonctionnalités principales

### ⚡ 1. Constructeur de recherche dynamique
* **Gestion des paramètres standards :** Ajustez rapidement les mots-clés de recherche (`query`), le tri (`sortBy`), la limite de résultats (`limit`) et l'état de possession (`ownership`).
* **Sélecteur de filtres/facettes :**
  * **Filtres actifs :** Récupération dynamique via Ajax des facettes disponibles sur la page courante.
  * **Historique des filtres :** Conservation des filtres précédemment utilisés même s'ils n'apparaissent pas sur la page actuelle.
  * **Barre de recherche interne :** Filtrez instantanément les facettes par mot-clé avec ouverture automatique des accordéons correspondants.
  * **Suppression individuelle :** Retirez facilement un filtre spécifique de votre historique d'un simple clic (`×`).
* **Aperçu et actions directes :** Génération de l'URL finale en temps réel avec boutons pour **Copier** ou **Appliquer** directement l'URL à l'onglet actif.

---

### 💾 2. Gestion des présets (Sauvegardes)
* **Sauvegarde en un clic :** Enregistrez l'état complet de votre formulaire (terme de recherche, filtres cochés, tris et limites) sous un nom personnalisé.
* **Chargement instantané :** Basculez d'un préset à un autre via un menu déroulant pour réappliquer immédiatement vos filtres favoris.
* **Suppression de présets :** Nettoyez facilement vos présets obsolètes.

---

### 🌐 3. Mémorisation du domaine et accès rapide
* **Sauvegarde automatique du domaine :** L'extension mémorise automatiquement le dernier sous-domaine Logos visité (ex: `www.logos.com`, `fr.logos.com`) ainsi que la culture appliquée (`culture=fr`).
* **Bouton de retour rapide :** Ouvre ou redirige votre onglet actif vers la page de recherche du dernier domaine visité.

---

### 📦 4. Import, Export et Réinitialisation (Paramètres)
* ** Exportation des données :** Téléchargez l'intégralité de vos filtres connus et de vos présets enregistrés sous forme de fichier `.json`.
* ** Importation des données :** Restaurez facilement votre configuration complète à partir d'un fichier JSON de sauvegarde.
* ** Effacement de l'historique :** Videz uniquement l'historique des filtres hors-page sans toucher à vos présets.
* ** Réinitialisation d'usine :** Remettez à zéro l'extension et effacez tout le stockage local en cas de besoin.

---

### 🛠️ 5. Onglet Débogage (Technique)
* **Inspection des requêtes :** Visualisez l'URL Ajax générée en arrière-plan.
* **Réponse brute :** Examinez les données brutes (JSON ou HTML) renvoyées par le serveur de Logos.
* **Données de suivi :** Vérifiez les paramètres marketing et de suivi de session conservés (`utm_*`, `irclickid`, etc.).

---

## 🚀 Installation en mode développeur

1. Téléchargez ou clonez ce dépôt sur votre ordinateur.
2. Ouvrez Google Chrome et accédez à `chrome://extensions/`.
3. Activez le **Mode développeur** (interrupteur en haut à droite).
4. Cliquez sur **Charger l'extension non empaquetée**.
5. Sélectionnez le dossier contenant le projet (`logos-query-builder`).

---

## 📂 Structure du projet

```text
logos-query-builder/
├── README.md          # Documentation du projet
└── src
    ├── manifest.json      # Configuration du Manifest V3 de l'extension
    ├── popup.html         # Structure HTML de l'interface utilisateur
    ├── popup.css          # Styles CSS modernes et responsive
    ├── popup.js           # Logique JavaScript (Architecture modulaire : Storage, UrlBuilder, ApiService, UIManager, AppController)
    └── icon.png
```

## Installation développement du projet

```bash
npm install --save-dev @eslint/js globals jest jest-environment-jsdom
```
