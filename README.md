# LongTail Agent 🐋🔍

**AI-powered crypto analysis agent for long-tail coins (rank 500–3000) — built on Solana, powered by Coingecko.**

Superteam × Coingecko **Long Tail Hackathon** — Track: **AI Agents**.

> 21,000+ tokens exist. Most analytics tools only cover the top 500. LongTail Agent is a Telegram bot that gives traders the same depth of analysis on the long tail: momentum scans, liquidity risk scoring, side-by-side comparison, and on-chain watch notes — in English and Bahasa Indonesia, automatically.

## Demo

Dry-run mode (no Telegram token needed):

```bash
cd agent
npm install
node src/cli.js                       # interactive REPL
node src/cli.js "/scan" "/risk jupiter-exchange-solana" "/watch metaplex"
```

With a real bot (long polling):

```bash
cp .env.example .env   # fill in BOT_TOKEN (and optionally Coingecko API key)
node src/bot.js
```

## Commands

| Command | Alias (ID) | What it does |
|---|---|---|
| `/scan` | | Top movers among long-tail coins (rank ~500–3000), volume filtered |
| `/coin <id>` `/koin` | Full profile: price, mcap, Vol/Mcap, 7d, from-ATH, 30d annualized volatility | |
| `/compare <id1> <id2>` `/bandingkan` | Side-by-side: price, mcap, volume, liquidity score | |
| `/risk <id>` `/risiko` | Liquidity score (0–100) + 30d annualized volatility + plain-language verdict | |
| `/watch <id>` `/pantau` | Saves the watch as an on-chain note (Solana memo transaction, devnet) | |

Language auto-detection: type in Bahasa Indonesia or English — the agent replies in the same language.

## Architecture (text diagram)

```
 Telegram user (ID/EN)                Dry-run CLI (node src/cli.js)
        └──────────────┬───────────────────┘
                       ▼
              telegraf bot.js  /  cli.js REPL   ← same agent logic (src/commands.js)
                       │
        ┌──────────────┼──────────────────┐
        ▼              ▼                  ▼
  fetcher.js      commands.js         solana.js
  Coingecko v3    scan/coin/compare/  SPL Memo v2 transaction
  cache 5 min     risk/watch logic    → devnet note (on-chain proof)
  429 backoff     liq score 0-100     (dry-run fallback if unfunded)
        │
        ▼
  Coingecko free API (api.coingecko.com) — swap BASE_URL+key for Analyst plan

 Offline analytics: backtest/run_backtest.py (Python)
 200 long-tail coins × 90d → liquidity-momentum score → CSV + PNG chart
```

## Data layer

- **Coingecko free/public API** (`/coins/markets`, `/coins/<id>/market_chart`), ~30 req/min.
- Fetcher (`agent/src/fetcher.js`): 5-minute response cache, request pacing, exponential backoff on 429/418, cached stale-free reads for repeated queries.
- **Upgrade to Analyst plan**: set `CG_BASE_URL=https://pro-api.coingecko.com/api/v3` and `COINGECKO_API_KEY` in `.env` — nothing else changes.

## Solana integration

`/watch <id>` records the coin snapshot (price, mcap, rank, timestamp) as an **SPL Memo v2 transaction on devnet** (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) — a lightweight on-chain note proving the watch list lives on Solana. If the bot wallet has no devnet SOL (the public faucet is currently closed), it returns the exact memo payload and payer address so you can fund the wallet and go live: `Payer: 9p4Sk979ddt8eWS6AL8TZi6p5t9MoEd9kyP9msVMrRN4` (keyfile: `agent/.solana-key.json`, gitignored).

## Analytics module

```bash
backtest/.venv/bin/pip install -r backtest/requirements.txt   # or: pip install requests numpy matplotlib
backtest/.venv/bin/python backtest/run_backtest.py --sample 200   # auto-loads repo-root .env (Pro key -> fast, no 429s)
```

Samples 200 long-tail coins (rank 500–1000, liquidity floor), pulls 90 days of daily prices from Coingecko, computes a **liquidity momentum score**:

```
score = 0.6·mom90 + 0.4·mom30 − 0.35·volatility_ann + log10(avg_daily_volume)
```

Output: `backtest/backtest_results.csv` (ranked table), `backtest/backtest_chart.png` (top-20 bar chart + return distribution), `backtest/summary.json`.

## Repo layout

```
longtail/
├── agent/                 # Node.js Telegram bot
│   ├── src/fetcher.js     # Coingecko fetcher: cache + rate-limit + 429 backoff
│   ├── src/commands.js    # /scan /coin /compare /risk logic (ID/EN)
│   ├── src/bot.js         # telegraf long-polling entry
│   ├── src/cli.js         # dry-run REPL (no Telegram token needed)
│   ├── src/solana.js      # devnet memo-tx watch notes
│   ├── dryrun.log         # real dry-run output (live Coingecko data)
│   └── package.json
├── backtest/              # Python analytics (CSV + PNG)
├── video-script.md        # 3-minute demo script (EN + ID subtitles)
└── README.md
```

## Setup

```bash
cd agent && npm install
cp .env.example .env          # add BOT_TOKEN to go live; CLI works without it
node src/cli.js               # demo without token
node src/bot.js               # live Telegram bot
```

Environment variables (see `.env.example`): `BOT_TOKEN`, `COINGECKO_API_KEY` (optional), `CG_BASE_URL`, `SOLANA_RPC` (default devnet).

## Why this wins the AI Agents track

1. **Solves a real long-tail problem**: liquidity transparency where data is thinnest — 500–3000 rank coins are where exit risk bites hardest.
2. **Real agent behavior**: multi-step analysis (market scan → per-coin charts → liquidity scoring) orchestrated from a chat interface, in the user's language.
3. **Built on Solana**: watch notes are recorded on-chain (memo transactions, devnet), tying the agent's outputs to Solana as the source of truth.
4. **Robust data plumbing**: graceful Coingecko rate-limit handling with cache — designed for the free tier, one env-var switch to the Analyst plan.
5. **Verifiable**: dry-run REPL + committed logs reproduce every command's output without any credentials.


## Web dashboard (`dashboard/`)
A dependency-free dark-theme screener UI (open `dashboard/index.html` or `python3 -m http.server` in `dashboard/`): long-tail coin cards with scores & sparklines, plus a Solana on-chain tab (devnet memo notes). Reads `dashboard/data.csv` (analytics output sample) or live Coingecko public endpoints.

## Submission content
- `content-pitch.md` — product pitch
- `submission-form-draft.md` — draft answers for the Superteam submission form
- `video-script.md` — 3-minute demo script (EN voiceover + ID translation)

## Walk-forward analytics (`analytics/`)
Independent momentum-liquidity study (200 tokens × 90d, walk-forward weekly rebalance, BTC benchmark). Honest result: in the extreme bear window the top-10 momentum strategy -48.8% vs BTC -47.2% (-3.03 pp) — evidence that long-tail momentum needs a regime filter; methodology & charts in `analytics/ANALYTICS.md`, `out/equity_curves.png`, `out/weekly_returns.png`.
