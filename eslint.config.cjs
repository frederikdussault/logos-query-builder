/**
 * Configuration ESLint v9+ (Flat Config) pour CommonJS
 * @type {import('eslint').Linter.Config[]}
 */
const globals = require('globals');
const pluginJs = require('@eslint/js');

module.exports = [
    {
        ignores: [
            '_archives/**',
            'dist/**',
            'node_modules/**',
            'coverage/**',
            '*-temp.*',
        ],
    },
    pluginJs.configs.recommended,
    {
        languageOptions: {
            globals: {
                ...globals.browser,
                ...globals.node,
                ...globals.jest,
                chrome: 'readonly',
            },
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
        },
    },
];