const assert = require('node:assert/strict');
const { test } = require('node:test');
const SwaggerParser = require('@apidevtools/swagger-parser');
const Ajv2020 = require('ajv/dist/2020');
const addFormats = require('ajv-formats');
const request = require('supertest');
const { createApp } = require('../src/app');
const { loadSpec } = require('../src/docs');

const METHODS = ['get', 'put', 'post', 'delete', 'patch'];

function buildApp() {
    return createApp({
        ssoClient: {}, backendClient: {}, categorizerClient: {}, telegramClient: {},
    });
}

// Every "METHOD /path" the Express app answers, with :param written as {param}.
// Express 5 keeps the mount path of each router in layer.rawPath.
function expressRoutes(app) {
    const found = new Set();
    function walk(stack, prefix) {
        for (const layer of stack) {
            if (layer.route) {
                const full = `${prefix}${layer.route.path}`.replace(/\/$/, '') || '/';
                for (const method of Object.keys(layer.route.methods)) {
                    found.add(`${method.toUpperCase()} ${full.replace(/:(\w+)/g, '{$1}')}`);
                }
            } else if (layer.handle?.stack) {
                walk(layer.handle.stack, prefix + (layer.rawPath === '/' ? '' : layer.rawPath));
            }
        }
    }
    walk(app.router.stack, '');
    return found;
}

function specRoutes(spec) {
    const found = new Set();
    for (const [path, item] of Object.entries(spec.paths)) {
        for (const method of METHODS) {
            if (item[method]) found.add(`${method.toUpperCase()} ${path}`);
        }
    }
    return found;
}

test('openapi.yaml is a valid OpenAPI document', async () => {
    await SwaggerParser.validate(structuredClone(loadSpec()));
});

test('openapi.yaml documents exactly the routes of the app', () => {
    const routes = expressRoutes(buildApp());
    const documented = specRoutes(loadSpec());
    const missing = [...routes].filter((r) => !documented.has(r));
    const extra = [...documented].filter((r) => !routes.has(r));
    assert.deepEqual({ missing, extra }, { missing: [], extra: [] },
        'update openapi.yaml: "missing" routes are not documented, "extra" ones do not exist');
});

test('every JSON example matches its schema', async () => {
    const spec = await SwaggerParser.dereference(structuredClone(loadSpec()));
    const ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addFormat('int64', true);

    let checked = 0;
    const check = (where, schema, media) => {
        const examples = media.example !== undefined
            ? { example: media.example }
            : Object.fromEntries(Object.entries(media.examples || {}).map(([k, v]) => [k, v.value]));
        for (const [name, value] of Object.entries(examples)) {
            const valid = ajv.validate(schema, value);
            assert.ok(valid, `${where} (${name}): ${ajv.errorsText()}`);
            checked += 1;
        }
    };

    for (const [path, item] of Object.entries(spec.paths)) {
        for (const method of METHODS) {
            const op = item[method];
            if (!op) continue;
            const body = op.requestBody?.content?.['application/json'];
            if (body) check(`${method} ${path} request`, body.schema, body);
            for (const [status, response] of Object.entries(op.responses)) {
                const media = response.content?.['application/json'];
                if (media) check(`${method} ${path} ${status}`, media.schema, media);
            }
        }
    }
    assert.ok(checked > 30, `only ${checked} examples found`);
});

test('the document is served at /openapi.json and /api/docs without a token', async () => {
    const app = buildApp();
    const json = await request(app).get('/openapi.json');
    assert.equal(json.status, 200);
    assert.equal(json.body.info.title, 'Grocery Orchestrator');

    const ui = await request(app).get('/api/docs/');
    assert.equal(ui.status, 200);
    assert.match(ui.text, /swagger-ui/);
});
