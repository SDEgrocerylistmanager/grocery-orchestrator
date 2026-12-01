const fs = require('node:fs');
const path = require('node:path');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');

// The OpenAPI document is written by hand in openapi.yaml, at the root of the repository.
const SPEC_PATH = path.join(__dirname, '..', 'openapi.yaml');

function loadSpec() {
    return YAML.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
}

// GET /openapi.json (the raw document) and /api/docs (Swagger UI), no token needed.
function mountDocs(app, spec = loadSpec()) {
    app.get('/openapi.json', (req, res) => res.json(spec));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
}

module.exports = { loadSpec, mountDocs, SPEC_PATH };
