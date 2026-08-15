const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const scriptPath = path.join(projectRoot, 'scripts', 'html_structure_toJson.js');
const fixtureHtmlPath = path.join(projectRoot, 'src', 'popup.html');

describe('html_structure_toJson CLI', () => {
    let tempDir;

    beforeEach(async () => {
        tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'html-schema-'));
    });

    afterEach(async () => {
        await fs.rm(tempDir, { recursive: true, force: true });
    });

    test('creates the JSON schema file when invoked with source and destination paths', async () => {
        const outputPath = path.join(tempDir, 'generated', 'html_structure.json');

        const stdout = execFileSync(
            process.execPath,
            ['--trace-warnings', scriptPath, fixtureHtmlPath, outputPath],
            { cwd: projectRoot, encoding: 'utf8' }
        );

        expect(stdout).toContain('Schéma généré avec succès');

        const written = JSON.parse(await fs.readFile(outputPath, 'utf8'));
        expect(written).toHaveProperty('header');
        expect(written).toHaveProperty('main');
        expect(written).toHaveProperty('footer');
    });

    test('creates parent directories for the output file', async () => {
        const nestedOutput = path.join(tempDir, 'deep', 'folder', 'html_structure.json');

        expect(() => {
            execFileSync(
                process.execPath,
                ['--trace-warnings', scriptPath, fixtureHtmlPath, nestedOutput],
                { cwd: projectRoot, encoding: 'utf8' }
            );
        }).not.toThrow();

        await expect(fs.access(nestedOutput)).resolves.toBeUndefined();
    });

    test('writes a schema that preserves the HTML structure and key form controls', async () => {
        const outputPath = path.join(tempDir, 'schema.json');

        execFileSync(
            process.execPath,
            ['--trace-warnings', scriptPath, fixtureHtmlPath, outputPath],
            { cwd: projectRoot, encoding: 'utf8' }
        );

        const schema = JSON.parse(await fs.readFile(outputPath, 'utf8'));

        expect(schema.header).toMatchObject({
            cssSelector: expect.stringContaining('header'),
            elementType: 'header'
        });

        expect(schema.main).toMatchObject({
            cssSelector: expect.stringContaining('main'),
            elementType: 'main'
        });

        expect(schema.footer).toMatchObject({
            cssSelector: expect.stringContaining('footer'),
            elementType: 'footer'
        });

        const mainChildren = schema.main.children || {};
        const hasSearchSection = Object.keys(mainChildren).some((key) => key.includes('search') || key.includes('tab'));
        expect(hasSearchSection).toBe(true);

        const headerChildren = schema.header.children || {};
        expect(Object.keys(headerChildren).length).toBeGreaterThan(0);
    });

    test('throws a clear error when the HTML source is missing', () => {
        const missingInput = path.join(tempDir, 'missing.html');
        const outputPath = path.join(tempDir, 'schema.json');

        expect(() => {
            execFileSync(
                process.execPath,
                ['--trace-warnings', scriptPath, missingInput, outputPath],
                { cwd: projectRoot, encoding: 'utf8' }
            );
        }).toThrow();
    });

    test('accepts the exact package.json schema command contract', () => {
        const outputPath = path.join(tempDir, 'html_structure.json');

        const stdout = execFileSync(
            process.execPath,
            ['--trace-warnings', scriptPath, fixtureHtmlPath, outputPath],
            { cwd: projectRoot, encoding: 'utf8' }
        );

        expect(stdout).toContain('Schéma généré avec succès');
        expect(outputPath).toBeTruthy();
    });
});
