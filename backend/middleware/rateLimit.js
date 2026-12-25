
function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Too many requests, slow down' }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, e] of hits) if (e.reset < now) hits.delete(k);
  }, Math.min(windowMs, 60000)).unref();

  return (req, res, next) => {
    const k = key(req);
    const now = Date.now();
    let e = hits.get(k);
    if (!e || e.reset < now) {
      e = { count: 0, reset: now + windowMs };
      hits.set(k, e);
    }
    e.count += 1;
    if (e.count > max) {
      res.set('Retry-After', String(Math.ceil((e.reset - now) / 1000)));
      return res.status(429).json({ message });
    }
    next();
  };
}

module.exports = rateLimit;