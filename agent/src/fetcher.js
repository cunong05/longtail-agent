// Coingecko fetcher: cache (5 min) + rate-limit handling + graceful 429 backoff.
const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

// tiny .env loader (no dependency): walks up from this file to find .env
for (let d = __dirname; !process.env.LONGTAIL_ENV_LOADED; d = path.dirname(d)) {
  const f = path.join(d, '.env');
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
    process.env.LONGTAIL_ENV_LOADED = '1';
    break;
  }
  if (d === path.parse(d).root) break;
}

const BASE_URL = process.env.CG_BASE_URL || 'https://api.coingecko.com/api/v3';
const API_KEY = process.env.COINGECKO_API_KEY || '';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MIN_INTERVAL_MS = API_KEY ? 250 : 2200; // free tier ~30 req/min

const cache = new Map(); // key -> {t, data}
let lastCall = 0;

async function cg(path, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const key = path + '?' + qs;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.data;

  // simple pacing to stay under free-tier rate limit
  const wait = lastCall + (process.env.CG_PACE ? parseFloat(process.env.CG_PACE) : MIN_INTERVAL_MS) - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastCall = Date.now();

  const url = `${BASE_URL}${path}` + (qs ? `?${qs}` : '');
  const headers = {};
  if (API_KEY) {
    // CG-xxx keys are Coingecko PRO/Analyst keys -> pro-api.coingecko.com
    if (BASE_URL.includes('pro-api')) headers['x-cg-pro-api-key'] = API_KEY;
    else headers['x-cg-demo-api-key'] = API_KEY;
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers });
    if (res.status === 429 || res.status === 418) {
      const retryAfter = parseInt(res.headers.get('retry-after') || '0', 10);
      const backoff = Math.min(60000, (retryAfter ? retryAfter * 1000 : 15000) * (attempt + 1));
      console.error(`[cg] 429 rate-limited, backing off ${backoff}ms: ${path}`);
      await new Promise(r => setTimeout(r, backoff));
      continue;
    }
    if (res.status >= 500) {
      await new Promise(r => setTimeout(r, 3000));
      continue;
    }
    if (!res.ok) throw new Error(`Coingecko ${res.status} for ${path}`);
    const data = await res.json();
    cache.set(key, { t: Date.now(), data });
    return data;
  }
  throw new Error('Coingecko request failed after retries (rate limit). Try again shortly.');
}

module.exports = { cg, BASE_URL, CACHE_TTL_MS };
