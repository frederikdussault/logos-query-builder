/**
 * Configuration de Jest pour un projet CommonJS
 * @type {import('jest').Config}
 */
const config = {
    // Indique à Jest de simuler un environnement de navigateur DOM (ex: window, document)
    testEnvironment: 'jsdom',

    // Pattern pour détecter les fichiers de tests
    testMatch: [
        '**/tests/**/*.js',
        '**/?(*.)+(spec|test).js',
    ],

    // Active la collecte de couverture de code lors des tests
    collectCoverage: false,

    // Nettoie automatiquement les mocks entre chaque test
    clearMocks: true,

    // Dossier où exporter les rapports de couverture de code
    coverageDirectory: 'coverage',

    // Extensions de fichiers traitées par Jest
    moduleFileExtensions: ['js', 'json', 'node'],
};

module.exports = config;