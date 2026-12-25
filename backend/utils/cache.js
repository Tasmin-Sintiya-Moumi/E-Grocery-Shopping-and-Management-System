
const store = new Map();
const TTL_MS = Number(process.env.CACHE_TTL_SEC || 60) * 1000;
const MAX_ENTRIES = 200;

function get(key) {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (hit.until < Date.now()) { store.delete(key); return undefined; }
  return hit.body;
}

function set(key, body) {
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value);
  store.set(key, { body, until: Date.now() + TTL_MS });
}

function clear() { store.clear(); }

module.exports = { get, set, clear };