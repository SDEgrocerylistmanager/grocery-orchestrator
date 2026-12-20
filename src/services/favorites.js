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
            // When the department was seen (working field, removed before returning)
            categoryAt: row.category ? time(row.action_ts) : -Infinity,
        };
        const seen = byName.get(key);
        if (seen) foldInto(seen, entry);
        else byName.set(key, entry);
    }
    return [...byName.values()]
        .sort((a, b) => b.score - a.score || time(b.last_used) - time(a.last_used))
        .slice(0, MAX_FAVORITES)
        .map(({ categoryAt, ...favorite }) => favorite);
}

// Folds `entry` into `seen`, two history rows of the same product (same name,
// case ignored), met in score order, not time order. The scores add up; the name
// and last_used come from the newer row; the department from the newest row
// that has one, so a newer row without a department does not erase it.
function foldInto(seen, entry) {
    seen.score += entry.score;
    if (time(entry.last_used) > time(seen.last_used)) {
        seen.name = entry.name;
        seen.last_used = entry.last_used;
    }
    if (entry.categoryAt > seen.categoryAt) {
        seen.category = entry.category;
        seen.categoryAt = entry.categoryAt;
    }
}

module.exports = { mergeHistory };
