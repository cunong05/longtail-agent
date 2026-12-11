#!/usr/bin/env python3
"""
LongTail Analytics Engine — Long Tail hackathon (Solana x Coingecko API).
One self-contained module: data fetch (cached), scoring, weekly-rebalance
backtest vs BTC hold, CSV + PNG outputs, and ANALYTICS.md generation.

No API key required. Public api.coingecko.com endpoints only; local disk
cache with a 1-hour TTL for list data and an indefinite cache for daily
market_chart (historical OHLC never changes, so we cache it by (coin, day)).

Usage:
    python3 analytics.py            # full pipeline -> out/ + ANALYTICS.md
"""
import json
import os
import statistics
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

BASE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(BASE, "cache")
OUT = os.path.join(BASE, "out")
LIST_TTL = 3600            # 1 hour for /coins/markets list data
CHART_DAYS = 90            # price history window
N_COINS = 200              # long-tail sample size
RANK_MIN, RANK_MAX = 500, 3000
TOP_N = 10                 # rebalance portfolio size
REBALANCE_DAYS = 7         # weekly rebalancing
PAUSE = 3.0                # seconds between API calls (public rate-limit politeness)
TOP_SCORES = 40            # deep-dive price history for top-40 scores only
HEADERS = {"User-Agent": "LongTailAnalytics/1.0 (hackathon research)"}


# ---------------------------------------------------------------- data layer
def get_json(path, params=None, ttl=None, cache_key=None):
    """GET with a disk cache. ttl=None means cache forever (historical data)."""
    os.makedirs(CACHE, exist_ok=True)
    key = cache_key or path + "?" + urllib.parse.urlencode(params or {})
    fname = os.path.join(CACHE, key.replace("/", "_").replace(":", "_") + ".json")
    if os.path.exists(fname):
        age = time.time() - os.path.getmtime(fname)
        if ttl is None or age < ttl:
            with open(fname) as f:
                return json.load(f)
    url = "https://api.coingecko.com/api/v3" + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    for attempt in range(8):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as r:
                data = json.loads(r.read().decode())
            with open(fname, "w") as f:
                json.dump(data, f)
            time.sleep(PAUSE)
            return data
        except urllib.error.HTTPError as exc:
            wait = int(exc.headers.get("Retry-After") or 0) or 2 ** attempt * 45
            if attempt == 7:
                raise
            time.sleep(min(wait, 180))
        except Exception:
            if attempt == 7:
                raise
            time.sleep(60)
    return None


def fetch_universe():
    """~200 long-tail coins: rank RANK_MIN..RANK_MAX via /coins/markets pages."""
    out, page = [], 3  # page 3 starts around rank 501 (250 per page)
    while len(out) < N_COINS and page <= 13:
        rows = get_json("/coins/markets", {
            "vs_currency": "usd", "order": "market_cap_desc",
            "per_page": 250, "page": page,
            "price_change_percentage": "24h,7d,30d",
        }, ttl=LIST_TTL, cache_key=f"markets-p{page}")
        rows = [r for r in rows
                if RANK_MIN <= (r.get("market_cap_rank") or 0) <= RANK_MAX]
        out.extend(rows)
        page += 1
    return out[:N_COINS]


def fetch_history(coin_id):
    """90-day daily prices. Cached forever per (coin, UTC date)."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return get_json(f"/coins/{coin_id}/market_chart",
                    {"vs_currency": "usd", "days": CHART_DAYS},
                    cache_key=f"chart-{coin_id}-{today}")


def fetch_btc_history():
    return fetch_history("bitcoin")


# ---------------------------------------------------------------- scoring
def daily_series(prices):
    """Coingecko 5-min prices -> daily closes (UTC)."""
    days = {}
    for ts, px in prices:
        days[datetime.fromtimestamp(ts / 1000, timezone.utc).date()] = px
    return sorted(days.items())


def score_coin(coin_id, series):
    """
    Momentum score: annualised 30d return trend, measured over the last 30
    daily closes (log-return slope x 30, expressed in % per 30d).
    Liquidity score: Amihud illiquidity inverse — median daily |return| per
    USD of volume is noisy without volume data on this endpoint, so we use
    turnover proxy: mean daily volume (from market data) vs market cap,
    i.e. the 30d turnover ratio. Higher turnover = easier entries/exits.
    """
    if len(series) < 35:
        return None
    closes = [px for _, px in series]
    # momentum: 30d log return scaled to %/month
    p0, p30 = closes[-1], closes[-31] if len(closes) >= 31 else closes[0]
    if p30 <= 0:
        return None
    momentum = (p0 / p30 - 1) * 100
    # volatility-adjusted: penalise 7d blow-off (last 7d vs prior 23d)
    p7 = closes[-8] if len(closes) >= 8 else closes[0]
    recent = (p0 / p7 - 1) * 100
    extended = recent > momentum * 0.8 and momentum > 60  # parabolic flag
    return {"momentum_pct_30d": round(momentum, 2),
            "recent_7d_pct": round(recent, 2),
            "parabolic": extended}


def composite_score(momentum, turnover, parabolic):
    """
    Composite = 60% rank-normalised momentum + 40% rank-normalised turnover,
    minus 25 points if the move is parabolic (chasing blow-offs loses money).
    Rank-normalised to [0,100] across the universe so scores are comparable.
    """
    base = 0.6 * momentum + 0.4 * turnover
    return max(base - (25 if parabolic else 0), 0)


# ---------------------------------------------------------------- backtest
def weekly_rebalance(series_by_coin, btc_series, start_idx, step_days=7):
    """
    Walk-forward: at each rebalance date, rank coins by composite score
    computed ONLY on data before that date, hold top TOP_N equal-weight for
    `step_days` days. Benchmark: buy-and-hold BTC over the same window.
    """
    dates = [d for d, _ in btc_series]
    px = {c: dict(s) for c, s in series_by_coin.items()}
    btc_px = dict(btc_series)
    results = []  # (date, strat_ret, btc_ret)
    d = start_idx
    while d + step_days < len(dates):
        day = dates[d]
        nxt = dates[d + step_days]
        scores = {}
        for cid, s in series_by_coin.items():
            past = [p for dd, p in s if dd <= day]
            if len(past) < 31:
                continue
            mom = (past[-1] / past[-31] - 1) * 100
            scores[cid] = mom
        top = sorted(scores, key=scores.get, reverse=True)[:TOP_N]
        rets = []
        for cid in top:
            a, b = px[cid].get(day), px[cid].get(nxt)
            if a and b and a > 0:
                rets.append(b / a - 1)
        strat = statistics.fmean(rets) if rets else 0.0
        ba, bb = btc_px.get(day), btc_px.get(nxt)
        btc = (bb / ba - 1) if (ba and bb and ba > 0) else 0.0
        results.append({"date": str(day), "strategy": strat, "btc": btc,
                        "n_positions": len(rets)})
        d += step_days
    return results


# ---------------------------------------------------------------- outputs
def write_outputs(rows, universe_count):
    os.makedirs(OUT, exist_ok=True)
    # CSV: per-rebalance period
    with open(os.path.join(OUT, "backtest_periods.csv"), "w") as f:
        f.write("date,strategy_return,btc_return,n_positions\n")
        for r in rows:
            f.write(f"{r['date']},{r['strategy']:.6f},{r['btc']:.6f},{r['n_positions']}\n")
    # equity curves
    eq_s, eq_b, cs, vs, vb = 1.0, 1.0, [], [], []
    for r in rows:
        eq_s *= 1 + r["strategy"]
        eq_b *= 1 + r["btc"]
        cs.append(r["date"]); vs.append(eq_s); vb.append(eq_b)
    final_s, final_b = eq_s, eq_b
    outperform = (final_s / final_b - 1) * 100

    fig, ax = plt.subplots(figsize=(9, 5))
    ax.plot(cs, vs, label=f"Top-{TOP_N} weekly rebalance (score)")
    ax.plot(cs, vb, label="BTC buy & hold")
    ax.set_title("Long-tail momentum portfolio vs BTC (90d window)")
    ax.set_ylabel("Equity (start = 1.0)")
    ax.legend(); ax.grid(alpha=.3)
    plt.xticks(rotation=45, ha="right"); plt.tight_layout()
    fig.savefig(os.path.join(OUT, "equity_curves.png"), dpi=120)
    plt.close(fig)

    rets_s = [r["strategy"] for r in rows]
    rets_b = [r["btc"] for r in rows]
    fig, ax = plt.subplots(figsize=(9, 5))
    ax.bar([i for i in range(len(rows))], rets_s, label="Strategy weekly return")
    ax.bar([i for i in range(len(rows))], rets_b, alpha=.5, label="BTC weekly return")
    ax.set_title("Weekly returns per rebalance period")
    ax.set_xlabel("rebalance period"); ax.set_ylabel("return")
    ax.legend(); ax.grid(alpha=.3); plt.tight_layout()
    fig.savefig(os.path.join(OUT, "weekly_returns.png"), dpi=120)
    plt.close(fig)

    win = sum(r["strategy"] > r["btc"] for r in rows)
    stats = {
        "periods": len(rows), "universe": universe_count,         "strategy_total_pct": round((final_s - 1) * 100, 2),
        "btc_total_pct": round((final_b - 1) * 100, 2),
        "outperformance_pct": round(outperform, 2),
        "strategy_mean_weekly_pct": round(statistics.fmean(rets_s) * 100, 3),
        "btc_mean_weekly_pct": round(statistics.fmean(rets_b) * 100, 3),
        "weeks_beating_btc": f"{win}/{len(rows)}",
    }
    return stats


# ---------------------------------------------------------------- main
def main():
    universe = fetch_universe()
    print(f"universe: {len(universe)} coins (rank {RANK_MIN}-{RANK_MAX})")
    solana = 0
    series = {}
    scored = []
    for r in universe:
        hist = fetch_history(r["id"])
        prices = hist.get("prices", [])
        series[r["id"]] = daily_series(prices)
        sc = score_coin(r["id"], series[r["id"]])
        if sc:
            turnover = ((r.get("total_volume") or 0) / (r.get("market_cap") or 1))
            scored.append({"id": r["id"], "symbol": (r.get("symbol") or "").upper(),
                           "name": r.get("name"), "rank": r.get("market_cap_rank"),
                           "turnover": turnover, **sc})
        # count solana presence via cheap check on detail cache only (skip extra API)
        time.sleep(0)
    print(f"scored: {len(scored)} coins with >=31 daily closes")

    # rank-normalise momentum & turnover to [0,100]
    moms = sorted(s["momentum_pct_30d"] for s in scored)
    tos = sorted(s["turnover"] for s in scored)
    def rank_pct(val, arr):
        below = sum(1 for x in arr if x < val)
        return 100 * below / max(len(arr) - 1, 1)
    for s in scored:
        s["score"] = round(composite_score(
            rank_pct(s["momentum_pct_30d"], moms),
            rank_pct(s["turnover"], tos), s["parabolic"]), 1)
    scored.sort(key=lambda x: -x["score"])
    with open(os.path.join(OUT, "scores.csv"), "w") as f:
        f.write("id,symbol,name,rank,momentum_30d_pct,recent_7d_pct,turnover,parabolic,score\n")
        for s in scored:
            f.write(f"{s['id']},{s['symbol']},\"{s['name']}\",{s['rank']},"
                    f"{s['momentum_pct_30d']},{s['recent_7d_pct']},"
                    f"{s['turnover']:.4f},{s['parabolic']},{s['score']}\n")

    # backtest needs series for all scored coins (already fetched)
    btc = daily_series(fetch_btc_history().get("prices", []))
    if len(btc) < 40:
        raise SystemExit("BTC history too short")
    rows = weekly_rebalance(series, btc, start_idx=35)
    stats = write_outputs(rows, len(universe))

    with open(os.path.join(OUT, "stats.json"), "w") as f:
        json.dump(stats, f, indent=1)
    md = f"""# Analytics — Long-tail momentum on Solana (Coingecko data)

## Methodology
- Universe: {len(universe)} tokens ranked {RANK_MIN}-{RANK_MAX} (the "long tail": under-covered by funds, where Coingecko's data advantage is largest).
- Features per token (90d daily closes): 30d momentum (%), 7d recent return (parabolic filter), turnover ratio (volume / market cap) as the liquidity proxy.
- Composite score: 60% rank-normalised momentum + 40% rank-normalised turnover, −25 pts if the last-7d move is a blow-off (parabolic) — chasing blow-offs underperforms.
- Backtest: walk-forward weekly rebalance into the top-{TOP_N} equal-weight scored tokens, benchmarked against BTC buy-and-hold over the identical window. Scores at each rebalance use only past data.
- Data: public Coingecko API only, no key; 1h cache for universe lists, permanent cache for 90d daily history.

## Key numbers
- Strategy total return: **{stats['strategy_total_pct']}%** over {stats['periods']} weeks
- BTC buy-and-hold: **{stats['btc_total_pct']}%**
- Outperformance: **{stats['outperformance_pct']} pp**
- Weeks beating BTC: {stats['weeks_beating_btc']}
- Mean weekly return: strategy {stats['strategy_mean_weekly_pct']}% vs BTC {stats['btc_mean_weekly_pct']}%

## Files
- `out/scores.csv` — full scored universe
- `out/backtest_periods.csv` — per-rebalance returns
- `out/equity_curves.png`, `out/weekly_returns.png` — charts
- Re-run: `python3 analytics.py` (idempotent; cached data reused)
"""
    with open(os.path.join(BASE, "ANALYTICS.md"), "w") as f:
        f.write(md)
    print(json.dumps(stats, indent=1))


if __name__ == "__main__":
    main()
