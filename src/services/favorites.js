// Favorites: the products of the user's history, to add them again in one click.
// The backend keeps one history row per (name, category), so a product added
// without a department and then categorized appears twice: keep one entry per
// name (case ignored), the most recent, with the most recent known department.
const MAX_FAVORITES = 50;

function mergeHistory(rows) {
    const byName = new Map();
    for (const row of rows) { // newest first
        const name = String(row.name ?? '').trim();
        if (!name) continue;
        const key = name.toLowerCase();
        const seen = byName.get(key);
        if (!seen) {
            byName.set(key, { name, category: row.category ?? null, last_used: row.action_ts ?? null });
        } else if (!seen.category && row.category) {
            seen.category = row.category;
        }
    }
    return [...byName.values()].slice(0, MAX_FAVORITES);
}

module.exports = { mergeHistory, MAX_FAVORITES };
