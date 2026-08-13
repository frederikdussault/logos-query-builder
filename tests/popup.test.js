/**
 * Test de fumée (Smoke Test) pour valider l'environnement Jest / JSDOM.
 * 
 * @jest-environment jsdom
 */

const fs = require('fs');
const path = require('path');

describe('Validation de l\'environnement Jest et de popup.html', () => {
    beforeEach(() => {
        // 1. Charger le contenu HTML de popup.html dans JSDOM
        const htmlPath = path.resolve(__dirname, '../src/popup.html');
        const htmlContent = fs.readFileSync(htmlPath, 'utf8');
        document.body.innerHTML = htmlContent;
    });

    test('charge correctement les éléments du DOM dans popup.html', () => {
        // Vérifie la présence d'éléments clés du formulaire
        const queryInput = document.getElementById('queryInput');
        const sortBySelect = document.getElementById('sortBySelect');

        expect(queryInput).not.toBeNull();
        expect(sortBySelect).not.toBeNull();
    });

    test('exécute les opérations JS simples', () => {
        const queryInput = document.getElementById('queryInput');
        queryInput.value = 'grace';

        expect(queryInput.value).toBe('grace');
    });
});