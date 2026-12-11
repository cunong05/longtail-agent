// Command logic shared by the Telegram bot and the dry-run CLI.
const { cg } = require('./fetcher');

function detectLang(text) {
  const idWords = ['apa','bagaimana','kenapa','koin','dan','atau','tidak','bisa','saya','kamu','yang','dengan','untuk','harga','risiko','tolong','cek','lihat','gimana','berapa'];
  const t = ' ' + text.toLowerCase() + ' ';
  return idWords.some(w => t.includes(` ${w} `)) ? 'id' : 'en';
}

const L = {
  en: {
    scanTitle: '🔍 Long-tail movers (rank 500-3000)',
    coin: '📈 Coin profile', compare: '⚖️ Compare', risk: '⚠️ Risk check',
    price: 'Price', mcap: 'Mcap', vol: '24h vol', chg: '24h', chg7: '7d',
    rank: 'Rank', liq: 'Liquidity score', volMcap: 'Vol/Mcap', ath: 'From ATH',
    verdict: 'Verdict', vs: 'vs',
  },
  id: {
    scanTitle: '🔍 Koin long-tail bergerak (rank 500-3000)',
    coin: '📈 Profil koin', compare: '⚖️ Perbandingan', risk: '⚠️ Analisis risiko',
    price: 'Harga', mcap: 'Kap. pasar', vol: 'Volume 24j', chg: '24 jam', chg7: '7 hari',
    rank: 'Peringkat', liq: 'Skor likuiditas', volMcap: 'Vol/Mkap', ath: 'Dari ATH',
    verdict: 'Kesimpulan', vs: 'vs',
  },
};

function fmtNum(n) {
  if (n == null || isNaN(n)) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

function pct(x) {
  return (x == null || isNaN(x)) ? 'n/a' : `${x >= 0 ? '+' : ''}${x.toFixed(2)}%`;
}

// Liquidity score 0-100: log-scaled absolute volume + daily turnover (vol/mcap).
function liqScore(c) {
  const vol = c.total_volume || 0, mcap = c.market_cap || 0;
  const volPart = Math.min(100, (Math.log10(vol + 1) / 9) * 100); // $100M+ volume ≈ 100
  const turnover = mcap > 0 ? Math.min(1, vol / mcap) : 0;
  const turnPart = Math.min(100, turnover * 500); // 20% daily turnover ≈ 100
  return Math.round(0.5 * volPart + 0.5 * turnPart);
}

function verdictText(score, vola) {
  const v = [];
  if (score < 20) v.push('🟡 illiquid — hard to exit positions');
  else if (score < 50) v.push('🟠 thin liquidity — size positions carefully');
  else v.push('🟢 liquidity acceptable');
  if (vola != null && vola > 1.5) v.push('⚠️ high volatility (>150% ann.)');
  return v.join('; ');
}

// /scan — top movers among long-tail coins (ranks ~500-3000)
async function scan(lang = 'en') {
  const markets = await cg('/coins/markets', {
    vs_currency: 'usd', order: 'market_cap_desc',
    per_page: '250', page: '3', price_change_percentage: '24h,7d', sparkline: 'false',
  });
  const items = markets
    .filter(x => (x.total_volume || 0) > 5000)
    .sort((a, b) => Math.abs(b.price_change_percentage_24h || 0) - Math.abs(a.price_change_percentage_24h || 0))
    .slice(0, 10);
  return { lang, items };
}

function fmtScan(res) {
  const t = L[res.lang];
  let out = `${t.scanTitle}\n\n`;
  for (const c of res.items) {
    out += `*${c.name}* (${String(c.symbol).toUpperCase()}) #${c.market_cap_rank ?? '?'}\n`;
    out += `  ${t.price}: $${fmtNum(c.current_price)}  ${t.chg}: ${pct(c.price_change_percentage_24h)}\n`;
    out += `  ${t.vol}: $${fmtNum(c.total_volume)} | ${t.mcap}: $${fmtNum(c.market_cap)}\n\n`;
  }
  return out;
}

// /coin — full profile + 30d volatility
async function coinProfile(id, lang = 'en') {
  const [summ, chart] = await Promise.all([
    cg('/coins/markets', { vs_currency: 'usd', ids: id, price_change_percentage: '24h,7d' }),
    cg(`/coins/${id}/market_chart`, { vs_currency: 'usd', days: '30' }).catch(() => null),
  ]);
  if (!summ || !summ.length) throw new Error(`Unknown coin id: ${id}`);
  const c = summ[0];
  let vola = null;
  if (chart && chart.prices && chart.prices.length > 2) {
    const rets = chart.prices.slice(1).map((p, i) => Math.log(chart.prices[i + 1][1] / chart.prices[i][1]));
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    vola = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) * Math.sqrt(365);
  }
  return {
    lang, id, name: c.name, symbol: c.symbol, rank: c.market_cap_rank,
    price: c.current_price, mcap: c.market_cap, vol: c.total_volume,
    chg24h: c.price_change_percentage_24h, chg7d: c.price_change_percentage_7d_in_currency,
    vola, ath: c.ath_change_percentage,
  };
}

function fmtCoin(r) {
  const t = L[r.lang];
  return `${t.coin}: *${r.name}* (${String(r.symbol).toUpperCase()})\n` +
    `${t.rank}: #${r.rank ?? '?'}\n${t.price}: $${fmtNum(r.price)}\n` +
    `${t.mcap}: $${fmtNum(r.mcap)}\n${t.vol}: $${fmtNum(r.vol)}` +
    ` (${t.volMcap}: ${r.mcap > 0 ? ((r.vol / r.mcap) * 100).toFixed(2) : 'n/a'}%)\n` +
    `${t.chg}: ${pct(r.chg24h)} | ${t.chg7}: ${pct(r.chg7d)}\n` +
    `${t.ath}: ${pct(r.ath)}\n` +
    `Volatility (30d ann.): ${r.vola != null ? (r.vola * 100).toFixed(0) + '%' : 'n/a'}`;
}

async function coinLite(id) {
  const d = await cg('/coins/markets', { vs_currency: 'usd', ids: id, price_change_percentage: '24h' });
  if (!d || !d.length) throw new Error(`Unknown coin id: ${id}`);
  const c = d[0];
  return {
    name: c.name, symbol: c.symbol, rank: c.market_cap_rank, price: c.current_price,
    mcap: c.market_cap, vol: c.total_volume, chg24: c.price_change_percentage_24h,
    liq: liqScore(c),
  };
}

async function compare(id1, id2, lang) {
  const [a, b] = await Promise.all([coinLite(id1), coinLite(id2)]);
  const t = L[lang];
  const row = (r) => `*${r.name}* (${String(r.symbol).toUpperCase()}) #${r.rank ?? '?'}\n` +
    `  ${t.price}: $${fmtNum(r.price)} | ${t.mcap}: $${fmtNum(r.mcap)} | ${t.vol}: $${fmtNum(r.vol)}\n` +
    `  ${t.chg}: ${pct(r.chg24)} | ${t.liq}: ${r.liq}/100`;
  return `${t.compare}: ${id1} ${t.vs} ${id2}\n\n${row(a)}\n\n${row(b)}`;
}

async function risk(id, lang = 'en') {
  const [summ, chart] = await Promise.all([
    cg('/coins/markets', { vs_currency: 'usd', ids: id, price_change_percentage: '7d' }),
    cg(`/coins/${id}/market_chart`, { vs_currency: 'usd', days: '30' }).catch(() => null),
  ]);
  if (!summ || !summ.length) throw new Error(`Unknown coin id: ${id}`);
  const d = summ[0];
  const score = liqScore(d);
  let vola = null;
  if (chart && chart.prices && chart.prices.length > 2) {
    const rets = chart.prices.slice(1).map((p, i) => Math.log(chart.prices[i + 1][1] / chart.prices[i][1]));
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
    vola = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / rets.length) * Math.sqrt(365);
  }
  const t = L[lang];
  return `${t.risk}: *${d.name}*\n` +
    `${t.liq}: ${score}/100 (${t.volMcap}: ${d.market_cap > 0 ? ((d.total_volume / d.market_cap) * 100).toFixed(2) : 'n/a'}%)\n` +
    `Volatility (30d ann.): ${vola != null ? (vola * 100).toFixed(0) + '%' : 'n/a'}\n` +
    `${t.chg7}: ${pct(d.price_change_percentage_7d_in_currency)}\n` +
    `${t.verdict}: ${verdictText(score, vola)}`;
}

module.exports = { detectLang, scan, coinProfile, coinLite, compare, risk, fmtScan, fmtCoin, fmtNum, pct, liqScore };
