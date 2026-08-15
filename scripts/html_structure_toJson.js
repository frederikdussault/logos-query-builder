const fs = require('node:fs/promises');
const path = require('node:path');
const { JSDOM } = require('jsdom');

/**
 * Détermine le type d'un élément HTML pour le schéma.
 *
 * @param {Element} element - L'élément DOM à analyser.
 * @returns {string} Le type de l'élément (ex: "button", "input[type="text"]").
 */
function getElementType(element) {
    const tagName = element.tagName.toLowerCase();
    if (tagName === 'input') {
        const type = element.getAttribute('type') || 'text';
        return `input[type="${type}"]`;
    }
    return tagName;
}

/**
 * Construit le sélecteur CSS représentatif d'un élément.
 *
 * @param {Element} element - L'élément DOM.
 * @returns {string} Le sélecteur CSS.
 */
function buildCssSelector(element) {
    if (element.id) {
        return `#${element.id}`;
    }

    const tagName = element.tagName.toLowerCase();

    if (element.className && typeof element.className === 'string') {
        const classes = element.className.trim().split(/\s+/).filter(Boolean);
        if (classes.length > 0) {
            return `${tagName}.${classes.join('.')}`;
        }
    }

    const dataTab = element.getAttribute('data-tab');
    if (dataTab && element.parentElement && element.parentElement.id) {
        return `#${element.parentElement.id} > ${tagName}[data-tab="${dataTab}"]`;
    }

    return tagName;
}

/**
 * Génère une clé en camelCase pour le schéma JSON.
 *
 * @param {Element} element - L'élément DOM.
 * @param {number} index - Index numérique de secours.
 * @returns {string} La clé d'objet JSON.
 */
function generateKeyName(element, index) {
    if (element.id) {
        return element.id.replace(/[-_]([a-z])/gi, (_, letter) => letter.toUpperCase());
    }

    const dataTab = element.getAttribute('data-tab');
    if (dataTab) {
        const cleanTab = dataTab.replace(/[-_]([a-z])/gi, (_, letter) => letter.toUpperCase());
        return `${cleanTab}Btn`;
    }

    const tag = element.tagName.toLowerCase();
    return `${tag}${index}`;
}

/**
 * Vérifie si un élément contient des éléments enfants pertinents.
 *
 * @param {Element} element - L'élément DOM parent.
 * @returns {boolean} Vrai si des enfants d'intérêt sont présents.
 */
function hasRelevantChildren(element) {
    return element.querySelector('[id], button, input, select, textarea') !== null;
}

/**
 * Explore récursivement le DOM pour bâtir un nœud du schéma.
 *
 * @param {Element} element - L'élément DOM.
 * @returns {Object|null} Le nœud de schéma ou null si non pertinent.
 */
function buildSchemaFromElement(element) {
    if (!element || element.nodeType !== 1) {
        return null;
    }

    const schemaNode = {
        cssSelector: buildCssSelector(element),
        elementType: getElementType(element)
    };

    const childrenMap = {};
    let childIndex = 0;

    Array.from(element.children).forEach((child) => {
        const isTarget = Boolean(child.id) ||
            ['button', 'input', 'select', 'textarea', 'nav', 'section', 'main', 'header', 'footer'].includes(child.tagName.toLowerCase()) ||
            hasRelevantChildren(child);

        if (isTarget) {
            const childSchema = buildSchemaFromElement(child);
            if (childSchema) {
                const key = generateKeyName(child, childIndex++);
                childrenMap[key] = childSchema;
            }
        }
    });

    if (Object.keys(childrenMap).length > 0) {
        schemaNode.children = childrenMap;
    }

    return schemaNode;
}

/**
 * Charge un fichier HTML, génère son schéma JSON structuré et enregistre le résultat dans un fichier JSON.
 *
 * @param {string} relativeHtmlPath - Chemin relatif vers le fichier HTML source.
 * @param {string} relativeJsonPath - Chemin relatif vers le fichier JSON de destination.
 * @returns {Promise<void>}
 */
async function generateAndSaveHtmlSchema(relativeHtmlPath, relativeJsonPath) {
    try {
        const absoluteHtmlPath = path.resolve(process.cwd(), relativeHtmlPath);
        const absoluteJsonPath = path.resolve(process.cwd(), relativeJsonPath);

        const htmlContent = await fs.readFile(absoluteHtmlPath, 'utf-8');
        const dom = new JSDOM(htmlContent);
        const document = dom.window.document;

        const schemaResult = {};
        const mainSections = ['header', 'main', 'footer'];

        mainSections.forEach((tag) => {
            const sectionEl = document.querySelector(tag);
            if (sectionEl) {
                schemaResult[tag] = buildSchemaFromElement(sectionEl);
            } else {
                schemaResult[tag] = {
                    cssSelector: tag,
                    elementType: tag
                };
            }
        });

        const jsonOutput = JSON.stringify(schemaResult, null, 2);

        await fs.mkdir(path.dirname(absoluteJsonPath), { recursive: true });
        await fs.writeFile(absoluteJsonPath, jsonOutput, 'utf-8');

        console.log(`Schéma généré avec succès dans : ${relativeJsonPath}`);
    } catch (error) {
        console.error('Erreur lors de la génération du schéma HTML :', error);
        throw error;
    }
}

if (require.main === module) {
    const [, , inputFile, outputFile] = process.argv;

    if (!inputFile || !outputFile) {
        console.error('Usage: node ./scripts/html_structure_toJson.js <input-html-path> <output-json-path>');
        process.exitCode = 1;
    } else {
        generateAndSaveHtmlSchema(inputFile, outputFile)
            .catch((error) => {
                console.error('Erreur lors de l’exécution du script CLI :', error);
                process.exitCode = 1;
            });
    }
}

module.exports = {
    generateAndSaveHtmlSchema,
    buildSchemaFromElement,
    buildCssSelector,
    getElementType,
    generateKeyName,
    hasRelevantChildren
};