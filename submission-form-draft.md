# LongTail Agent — Submission form draft (Superteam Earn, Long Tail hackathon)

**Track:** AI Agents with Coingecko Data

---

**Project name:** LongTail Agent

**Tagline:** The AI Telegram agent that watches the Solana long tail — rank 500–3,000, answered in seconds, grounded in Coingecko data.

**One-line description:**
An AI agent on Telegram that scans, compares and risk-checks long-tail Solana coins (rank 500–3,000), pins watch notes on-chain via Solana devnet memos, and backtests its own momentum claims across 200 long-tail coins.

---

**What does your project do? (problem & solution)**

Retail traders are blind to the Solana long tail. Aggregators cover the top 100 coins and paid dashboards stop where data gets expensive, so moves in rank 500–3,000 tokens reach retail only after they happen — usually as screenshots in group chats. LongTail Agent puts a grounded analyst inside Telegram: `/scan` surfaces abnormal volume spikes across the long tail in real time; `/coin` produces a due-diligence brief (30/90-day price history, volume trend, liquidity, category peers) with every figure labeled with its data window; `/compare` ranks 2–3 tokens side by side on liquidity, volatility and momentum; `/risk` flags thin liquidity, very young pools and rug-like price gaps; `/watch` pins the user's reasoning on-chain with a Solana memo transaction on devnet so the watchlist survives chat history; and a momentum backtest across 200 long-tail coins validates the agent's market claims with fees and slippage shown next to every result.

**How did you build it? (tech stack)**

- **Telegram bot** (Node.js, telegraf, long polling) as the interface — traders already live there, no new app to install.
- **Coingecko API** as the single data spine: market ranks, price/volume history, OHLCV, and category metadata covering 21,000+ coins — the only source with depth at rank 500–3,000.
- **Persistent history cache**: coins that drop out of the rankings keep their candles on disk, so scans and backtests include the tail that died — an explicit anti-survivorship-bias store.
- **Rules layer** on top of the endpoints: volume-spike detection (current volume vs trailing 7-day average), risk heuristics (liquidity floor, pool age, gap patterns), and comparison scoring for `/compare`.
- **Solana devnet memo program** for `/watch`: the agent prepares the token snapshot and note as an on-chain memo transaction (SPL Memo v2 on devnet); with a funded devnet wallet it broadcasts and returns the signature, otherwise it returns the exact memo payload ready to send.
- **Momentum backtest engine**: same rules over a 200-coin long-tail universe, dual reporting with per-round-trip fee and slippage assumptions printed beside every result.

**Why Solana?**

The long tail is densest on Solana — thousands of tradable tokens with sub-second finality and negligible fees. That density makes both halves of the product practical at retail scale: the data surface (via Coingecko's onchain coverage) is largest there, and the on-chain memo watchlist costs effectively nothing per note.

**Why Coingecko API?**

Only Coingecko covers the tail with real depth: 21,000+ coins, historical prices back to 2013, onchain token and pool data across networks, and category metadata for comparables. The agent's core promise is grounding — every answer is traceable to a live endpoint with its data window shown, never invented.

**What was built during the hackathon window (1–15 Dec)?**

Everything: the bot, the cache layer, the spike/risk/comparison rules, the devnet memo watchlist, the backtest & analytics engines, and the web dashboard were all built during the window. The README describes the full feature list with run instructions.

**Run instructions (judge POV):**

1. Clone the repo; `pip install -r requirements.txt`.
2. Set `TELEGRAM_BOT_TOKEN` and `COINGECKO_API_KEY` in the environment.
3. `python bot.py` — then in Telegram: `/scan`, `/coin <ticker>`, `/compare A B C`, `/risk <ticker>`, `/watch <ticker> <note>`.
4. Optional: run `python backtest.py` to reproduce the momentum backtest report.

**Demo video:** https://youtube.com/shorts/VvxmixzbPfA
**Repository:** https://github.com/cunong05/longtail-agent

---

### Checklist sebelum submit (pemilik akun)
- [ ] Ganti placeholder video & repo
- [ ] Pastikan fitur di form = fitur yang benar-benar ada di demo
- [x] Video: youtube.com/shorts/VvxmixzbPfA
- [x] Repo: github.com/cunong05/longtail-agent
- [ ] Submit di listing AI Agents track sebelum 15 Des
