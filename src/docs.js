const fs = require('node:fs');
const path = require('node:path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');

// The OpenAPI document is written by hand in openapi.yaml, at the root of the repository.
const SPEC_PATH = path.join(__dirname, '..', 'openapi.yaml');

function loadSpec() {
    return YAML.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
}

// A copy of the spec whose only server is publicUrl, so that "Try it out" calls the URL the
// browser opened the docs from (behind the reverse proxy, not localhost:8004).
function withServer(spec, publicUrl) {
    if (!publicUrl) return spec;
    return { ...spec, servers: [{ url: publicUrl, description: 'This orchestrator' }] };
}

// GET /openapi.json (the raw document) and /api/docs (Swagger UI), no token needed.
// serveFiles binds the Swagger UI files to this spec: serve keeps one spec for the whole process.
function mountDocs(app, { publicUrl, spec = loadSpec() } = {}) {
    const served = withServer(spec, publicUrl);
    app.get('/openapi.json', (req, res) => res.json(served));
    app.use('/api/docs', swaggerUi.serveFiles(served), swaggerUi.setup(served));
}

module.exports = { loadSpec, mountDocs, SPEC_PATH };
