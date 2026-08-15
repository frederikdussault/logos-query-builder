const fs = require('node:fs');
const path = require('node:path');
const { TextEncoder, TextDecoder } = require('node:util');

global.TextEncoder = global.TextEncoder || TextEncoder;
global.TextDecoder = global.TextDecoder || TextDecoder;

const { JSDOM } = require('jsdom');

const projectRoot = path.resolve(__dirname, '..');
const popupHtmlPath = path.join(projectRoot, 'src', 'popup.html');
const schemaJsonPath = path.join(projectRoot, 'schemas', 'html_structure.json');

const popupHtml = fs.readFileSync(popupHtmlPath, 'utf8');
const schema = JSON.parse(fs.readFileSync(schemaJsonPath, 'utf8'));
const dom = new JSDOM(popupHtml);
const document = dom.window.document;

function walkSchema(node, pathTokens = []) {
    if (!node || typeof node !== 'object') {
        return;
    }

    if (node.cssSelector) {
        const matched = document.querySelector(node.cssSelector);
        expect(matched).not.toBeNull();

        if (node.cssSelector.startsWith('#')) {
            expect(matched?.id).toBe(node.cssSelector.slice(1));
        }
    }

    if (node.children) {
        Object.entries(node.children).forEach(([key, childNode]) => {
            walkSchema(childNode, [...pathTokens, key]);
        });
    }
}

describe('popup.html schema consistency', () => {
    test('schema includes the expected top-level sections from popup.html', () => {
        expect(Object.keys(schema)).toEqual(['header', 'main', 'footer']);

        expect(schema.header.cssSelector).toBe('header.header');
        expect(schema.main.cssSelector).toBe('main.tab-content-container');
        expect(schema.footer.cssSelector).toBe('footer.footer');

        expect(document.querySelector(schema.header.cssSelector)).not.toBeNull();
        expect(document.querySelector(schema.main.cssSelector)).not.toBeNull();
        expect(document.querySelector(schema.footer.cssSelector)).not.toBeNull();
    });

    test('schema references real DOM IDs used in popup.html', () => {
        const expectedIds = [
            'openLastSiteBtn',
            'tabs',
            'queryInput',
            'sortBySelect',
            'limitSelect',
            'ownershipSelect',
            'presetSelect',
            'presetNameInput',
            'filterSearchInput',
            'activeFiltersList',
            'historyCount',
            'ajaxUrl',
            'ajaxResult',
            'trackingInfo',
            'exportDataBtn',
            'importFileInput',
            'importDataBtn',
            'resetAllDataBtn',
            'urlPreview',
            'copyUrlBtn',
            'applyUrlBtn'
        ];

        expectedIds.forEach((id) => {
            expect(document.getElementById(id)).not.toBeNull();
        });
    });

    test('every schema node resolves to an actual element in the popup HTML', () => {
        walkSchema(schema.header);
        walkSchema(schema.main);
        walkSchema(schema.footer);
    });

    test('selects that rely on data-tab and button classes match the actual tabs', () => {
        const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));
        expect(tabButtons.length).toBe(4);

        const tabSelector = schema.header.children.tabs.children.tabSearchBtn.cssSelector;
        expect(tabSelector).toBe('button.tab-btn.active');
        expect(document.querySelector(tabSelector)).not.toBeNull();

        const searchTabId = document.querySelector('#tab-search');
        expect(searchTabId).not.toBeNull();
        expect(searchTabId?.querySelector('#queryInput')).not.toBeNull();
    });
});
