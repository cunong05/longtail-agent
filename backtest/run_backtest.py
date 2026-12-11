#!/usr/bin/env python3
"""LongTail Agent — momentum/liquidity backtest.

Samples long-tail coins (ranks 500-1000, up to --sample 200), pulls 90d daily
prices from Coingecko (free tier, rate-limited + graceful 429), computes a
liquidity-weighted momentum score, outputs CSV + PNG chart + summary.json.

Run: backtest/.venv/bin/python backtest/run_backtest.py [--sample 200]
Env: CG_BASE_URL, COINGECKO_API_KEY (optional).
"""
import argparse, csv, json, math, os, random, re, time
from datetime import datetime, timezone

import requests

OUT = os.path.dirname(os.path.abspath(__file__))
# repo-root .env (provides CG_BASE_URL / COINGECKO_API_KEY when present)
_envf = os.path.join(os.path.dirname(OUT), ".env")
if os.path.exists(_envf):
    for line in open(_envf):
        m = re.match(r"^\s*([A-Z_]+)\s*=\s*(.*)\s*$", line)
        if m and not os.environ.get(m.group(1)):
            os.environ[m.group(1)] = m.group(2)
BASE = os.environ.get("CG_BASE_URL", "https://api.coingecko.com/api/v3")
KEY = os.environ.get("COINGECKO_API_KEY", "")
HEADERS = {"x-cg-pro-api-key": KEY} if KEY and "pro-api" in BASE else ({"x-cg-demo-api-key": KEY} if KEY else {})
PAGES = [3, 4]  # market_cap pages covering ranks ~500-1000
MIN_VOL_USD = 1000

_rate = {"last": 0.0}


def cg_get(path, params=None, retries=5):
    for attempt in range(retries):
        # pacing: stay under free-tier limit (env IP often throttled harder)
        wait = _rate["last"] + float(os.environ.get("CG_PACE", "8.0")) - time.time()
        if wait > 0:
            time.sleep(wait)
        _rate["last"] = time.time()
        r = requests.get(f"{BASE}{path}", params=params or {}, headers=HEADERS, timeout=30)
        if r.status_code == 429:
            back = min(75, 20 * (attempt + 1))
            print(f"  [cg] 429, backing off {back:.0f}s")
            time.sleep(back)
            continue
        r.raise_for_status()
        return r.json()
    raise RuntimeError(f"rate limited: {path}")


def sample_universe(target):
    """Long-tail universe: ranks ~500-1000, liquidity floor, seeded sample."""
    pool = []
    for page in PAGES:
        data = cg_get("/coins/markets", {
            "vs_currency": "usd", "order": "market_cap_desc",
            "per_page": "250", "page": str(page), "sparkline": "false",
        })
        pool += [c for c in data if (c.get("total_volume") or 0) > MIN_VOL_USD]
    random.seed(42)
    if len(pool) > target:
        pool = random.sample(pool, target)
    return pool


def momentum_90d(coin_id):
    """Return dict with 90d/30d momentum, annualized vol, avg volume — or None."""
    chart = cg_get(f"/coins/{coin_id}/market_chart", {"vs_currency": "usd", "days": "90"})
    prices = [p[1] for p in chart["prices"]]
    vols = [v[1] for v in chart.get("total_volumes", [])]
    if len(prices) < 60 or prices[0] <= 0:
        return None
    mom90 = prices[-1] / prices[0] - 1
    mom30 = prices[-1] / prices[-31] - 1 if len(prices) > 30 else 0.0
    rets = [math.log(prices[i + 1] / prices[i]) for i in range(len(prices) - 1)]
    mean = sum(rets) / len(rets)
    vola = (sum((r - mean) ** 2 for r in rets) / len(rets)) ** 0.5 * math.sqrt(365)
    return {"mom90": mom90, "mom30": mom30, "vola": vola, "avg_vol": sum(vols) / len(vols)}


def liq_momentum_score(m):
    """Momentum trend, penalized by volatility, floored by absolute liquidity."""
    score = 0.6 * m["mom90"] * 100 + 0.4 * m["mom30"] * 100
    score -= 0.35 * m["vola"] * 100
    score += math.log10(m["avg_vol"] + 1)
    return round(score, 2)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", type=int, default=200)
    ap.add_argument("--max-minutes", type=float, default=25,
                    help="time budget; writes results with coins analyzed so far")
    args = ap.parse_args()
    deadline = time.time() + args.max_minutes * 60

    print(f"[1/3] Sampling universe (long-tail ranks 500-1000, target {args.sample} coins)...")
    universe = sample_universe(args.sample)
    print(f"      universe: {len(universe)} coins")

    rows = []
    for i, c in enumerate(universe):
        if time.time() > deadline:
            print(f"      time budget reached — stopping at {len(rows)} coins analyzed")
            break
        try:
            m = momentum_90d(c["id"])
        except Exception as e:
            print(f"      skip {c['id']}: {e}")
            continue
        if not m:
            continue
        rows.append({
            "id": c["id"], "symbol": c["symbol"], "name": c["name"],
            "rank": c.get("market_cap_rank"), "price_usd": c["current_price"],
            "mcap_usd": c.get("market_cap"), "avg_vol_usd": round(m["avg_vol"]),
            "mom_90d_pct": round(m["mom90"] * 100, 2),
            "mom_30d_pct": round(m["mom30"] * 100, 2),
            "vola_ann_pct": round(m["vola"] * 100, 1),
            "liq_momentum_score": liq_momentum_score(m),
        })
        print(f"      [{i + 1}/{len(universe)}] {c['id']}: score {rows[-1]['liq_momentum_score']}")

    rows.sort(key=lambda r: r["liq_momentum_score"], reverse=True)

    csv_path = os.path.join(OUT, "backtest_results.csv")
    with open(csv_path, "w") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 6))
    top = rows[:20]
    ax1.barh([r["symbol"].upper() for r in top][::-1],
             [r["liq_momentum_score"] for r in top], color="#14F195")
    ax1.set_title("Top 20 long-tail coins — liquidity momentum score (90d)")
    ax1.set_xlabel("score")
    ax2.hist([r["mom_90d_pct"] for r in rows], bins=40, color="#9945FF", edgecolor="black")
    ax2.set_title("90d momentum distribution (long-tail sample)")
    ax2.set_xlabel("90d return %")
    fig.tight_layout()
    png = os.path.join(OUT, "backtest_chart.png")
    fig.savefig(png, dpi=120)

    summary = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "universe_sampled": len(universe),
        "analyzed": len(rows),
        "median_90d_return_pct": sorted(r["mom_90d_pct"] for r in rows)[len(rows) // 2],
        "top5": [(r["id"], r["liq_momentum_score"]) for r in rows[:5]],
    }
    with open(os.path.join(OUT, "summary.json"), "w") as f:
        json.dump(summary, f, indent=2)
    print(f"\n[done] {len(rows)} coins -> {csv_path} + {png}")


if __name__ == "__main__":
    main()
