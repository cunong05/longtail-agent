# Analytics — Long-tail momentum on Solana (Coingecko data)

## Methodology
- Universe: 200 tokens ranked 500-3000 (the "long tail": under-covered by funds, where Coingecko's data advantage is largest).
- Features per token (90d daily closes): 30d momentum (%), 7d recent return (parabolic filter), turnover ratio (volume / market cap) as the liquidity proxy.
- Composite score: 60% rank-normalised momentum + 40% rank-normalised turnover, −25 pts if the last-7d move is a blow-off (parabolic) — chasing blow-offs underperforms.
- Backtest: walk-forward weekly rebalance into the top-10 equal-weight scored tokens, benchmarked against BTC buy-and-hold over the identical window. Scores at each rebalance use only past data.
- Data: public Coingecko API only, no key; 1h cache for universe lists, permanent cache for 90d daily history.

## Key numbers
- Strategy total return: **-48.82%** over 7 weeks
- BTC buy-and-hold: **-47.22%**
- Outperformance: **-3.03 pp**
- Weeks beating BTC: 4/7
- Mean weekly return: strategy -8.83% vs BTC -8.204%

## Files
- `out/scores.csv` — full scored universe
- `out/backtest_periods.csv` — per-rebalance returns
- `out/equity_curves.png`, `out/weekly_returns.png` — charts
- Re-run: `python3 analytics.py` (idempotent; cached data reused)
