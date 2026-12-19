const assert = require('node:assert/strict');
const { test } = require('node:test');
const request = require('supertest');
const { createApp } = require('../src/app');
const { loadConfig, parseTrustProxy } = require('../src/config');

function buildApp(env = {}) {
    return createApp({
        config: loadConfig(env),
        ssoClient: {}, backendClient: {}, categorizerClient: {}, telegramClient: {},
    });
}

// Requests left in the window, from the draft-8 header: RateLimit: "120-in-30sec"; r=119; t=30
async function remaining(app, forwardedFor) {
    const req = request(app).get('/health');
    if (forwardedFor) req.set('X-Forwarded-For', forwardedFor);
    const res = await req;
    assert.equal(res.status, 200);
    return Number(/\br=(\d+)/.exec(res.headers.ratelimit)[1]);
}

test('with TRUST_PROXY=1 each client behind the proxy has its own count', async () => {
    const app = buildApp({ TRUST_PROXY: '1' });
    assert.equal(await remaining(app, '203.0.113.1'), 119);
    assert.equal(await remaining(app, '203.0.113.1'), 118);
    assert.equal(await remaining(app, '203.0.113.2'), 119);
});

test('with TRUST_PROXY=1 a client cannot spoof its address', async () => {
    // nginx appends the real address: only the last entry is trusted
    const app = buildApp({ TRUST_PROXY: '1' });
    assert.equal(await remaining(app, '198.51.100.7, 203.0.113.1'), 119);
    assert.equal(await remaining(app, '198.51.100.8, 203.0.113.1'), 118);
});

test('without TRUST_PROXY all requests from the proxy share one count', async () => {
    const app = buildApp();
    assert.equal(app.get('trust proxy'), false);
    assert.equal(await remaining(app), 119);
    assert.equal(await remaining(app), 118);
});

test('TRUST_PROXY is parsed into the Express setting', () => {
    assert.equal(parseTrustProxy(undefined), undefined);
    assert.equal(parseTrustProxy(''), undefined);
    assert.equal(parseTrustProxy('  '), undefined);
    assert.equal(parseTrustProxy('1'), 1);
    assert.equal(parseTrustProxy('0'), 0);
    assert.equal(parseTrustProxy('false'), false);
    assert.equal(parseTrustProxy('loopback, 172.16.0.0/12'), 'loopback, 172.16.0.0/12');
    assert.throws(() => parseTrustProxy('true'), /TRUST_PROXY=true/);
    assert.throws(() => parseTrustProxy('TRUE'), /TRUST_PROXY=true/);
    assert.throws(() => loadConfig({ TRUST_PROXY: 'true' }), /TRUST_PROXY=true/);
});

test('a subnet list is accepted by Express', () => {
    const app = buildApp({ TRUST_PROXY: 'loopback, 172.16.0.0/12' });
    const trust = app.get('trust proxy fn');
    assert.equal(trust('172.18.0.5', 0), true);
    assert.equal(trust('203.0.113.1', 0), false);
});
