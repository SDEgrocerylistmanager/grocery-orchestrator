// Favorites: the products of the user's history, to add them again in one click.
// The backend keeps one history row per (name, category), so a product added
// without a department and then categorized appears more than once: keep one
// entry per name (case ignored). Rows come highest frecency score first, each
// score already decayed to now by the backend, so the scores of one product's
// rows can be added up. Most used first, the most recent first on equal scores.
const MAX_FAVORITES = 50;

// Milliseconds of a timestamp, for comparisons (missing = oldest)
const time = (ts) => (ts ? Date.parse(ts) : -Infinity);

function mergeHistory(rows) {
    const byName = new Map();
    for (const row of rows) {
        const name = String(row.name ?? '').trim();
        if (!name) continue;
        const key = name.toLowerCase();
        const entry = {
            name,
            category: row.category ?? null,
            last_used: row.action_ts ?? null,
            score: Number(row.score) || 0,
        };
        const seen = byName.get(key);
        if (seen) foldInto(seen, entry);
        else byName.set(key, entry);
    }
    return [...byName.values()]
        .sort((a, b) => b.score - a.score || time(b.last_used) - time(a.last_used))
        .slice(0, MAX_FAVORITES);
}

// `seen` and `entry` are two history rows of the same product (same name, case
// ignored), in score order, not time order. Change `seen` in place so that it
// stands for both: { name, category, last_used, score }.
function foldInto(seen, entry) {
    // TODO: your fold step (see the request in the conversation)
}

module.exports = { mergeHistory };
