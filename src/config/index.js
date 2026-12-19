// Settings read from environment variables. Downstream URLs have no trailing slash.
function trimSlash(url) {
    return url.replace(/\/+$/, '');
}

function loadConfig(env = process.env) {
    return {
        port: Number(env.PORT || 8004),
        // The URL browsers use to reach this service, shown as the server in the API docs
        publicUrl: trimSlash(env.PUBLIC_ORCHESTRATOR_URL || 'http://localhost:8004'),
        timeoutMs: Number(env.REQUEST_TIMEOUT_MS || 5000),
        // The categorizer may wait for USDA and for a local model: give it more time
        categorizerTimeoutMs: Number(env.CATEGORIZER_TIMEOUT_MS || 30000),
        ssoUrl: trimSlash(env.SSO_URL || 'http://localhost:8002'),
        backendUrl: trimSlash(env.BACKEND_URL || 'http://localhost:8080'),
        categorizerUrl: trimSlash(env.CATEGORIZER_URL || 'http://localhost:8003'),
        telegramAdapterUrl: trimSlash(env.TELEGRAM_ADAPTER_URL || 'http://localhost:8005'),
        trustProxy: parseTrustProxy(env.TRUST_PROXY),
    };
}

// The Express "trust proxy" setting, or undefined to leave it unset (reached directly).
// A number is a count of trusted hops: Express reads the string "1" as an IP address.
// Anything else is a comma-separated list of addresses, subnets, loopback, linklocal or
// uniquelocal. true is refused: it trusts every hop, so any client could spoof
// X-Forwarded-For and get a rate limit bucket of its own on every request.
function parseTrustProxy(value) {
    const text = (value ?? '').trim();
    if (text === '') return undefined;
    if (/^\d+$/.test(text)) return Number(text);
    if (text.toLowerCase() === 'false') return false;
    if (text.toLowerCase() === 'true') {
        throw new Error('TRUST_PROXY=true trusts every client to set X-Forwarded-For. '
            + 'Set the number of proxy hops (e.g. 1) or the proxy addresses instead.');
    }
    return text;
}

module.exports = { loadConfig, parseTrustProxy };
