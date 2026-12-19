const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { loadConfig } = require('./config');
const { createSsoClient } = require('./clients/ssoClient');
const { createBackendClient } = require('./clients/backendClient');
const { createCategorizerClient } = require('./clients/categorizerClient');
const { createTelegramClient } = require('./clients/telegramClient');
const { createListService } = require('./services/listService');
const { createCategorizeService } = require('./services/categorizeService');
const { createShareService } = require('./services/shareService');
const { authenticate } = require('./middleware/authenticate');
const { errorHandler } = require('./middleware/errorHandler');
const { createApiRouter } = require('./routes/api');
const { mountDocs } = require('./docs');

// Dependencies can be replaced (tests inject fake clients).
function createApp({
    config = loadConfig(), ssoClient, backendClient, categorizerClient, telegramClient,
} = {}) {
    const sso = ssoClient || createSsoClient({ baseUrl: config.ssoUrl, timeoutMs: config.timeoutMs });
    const backend = backendClient
        || createBackendClient({ baseUrl: config.backendUrl, timeoutMs: config.timeoutMs });
    const categorizer = categorizerClient
        || createCategorizerClient({
            baseUrl: config.categorizerUrl, timeoutMs: config.categorizerTimeoutMs,
        });
    const telegram = telegramClient
        || createTelegramClient({ baseUrl: config.telegramAdapterUrl, timeoutMs: config.timeoutMs });
    const listService = createListService({ backend });
    const categorizeService = createCategorizeService({ backend, categorizer });
    const shareService = createShareService({ backend, categorizer, telegram });
    const app = express();

    // Behind the reverse proxy req.ip must be the client, not the proxy: the limiter keys on it
    if (config.trustProxy !== undefined) app.set('trust proxy', config.trustProxy);
    app.use(rateLimit({
        windowMs: 30 * 1000,
        limit: 120,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        handler: (req, res) => res.status(429).json({ error: 'Too many requests.' }),
    }));
    app.use(cors({
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        optionsSuccessStatus: 200,
    }));
    app.use(express.json());

    app.get('/health', (req, res) => res.json({ status: 'ok' }));
    mountDocs(app, { publicUrl: config.publicUrl });
    app.use('/api/v1', authenticate(sso), createApiRouter({
        backend, categorizer, listService, categorizeService, shareService,
    }));

    app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
    app.use(errorHandler);

    return app;
}

module.exports = { createApp };
