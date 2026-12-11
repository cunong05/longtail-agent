# LongTail Agent — Pitch

**LongTail Agent: the AI Telegram agent that gives retail traders eyes on the long tail.**

Every day roughly 3,000 new tokens appear on Solana, and the interesting ones — rank 500–3,000 by market cap — are exactly where retail traders are blind. Price aggregators cover the top 100. Coin-specific dashboards stop where coverage gets expensive. By the time a mid-cap token shows up in a mainstream feed, the move already happened. Retail traders are left refreshing Telegram groups and trusting screenshots.

LongTail Agent closes that gap where traders already live: Telegram. It's an AI agent that continuously watches Coingecko's long-tail data across Solana and answers in seconds:

- `/scan` — finds coins with abnormal volume spikes right now, and says which ones are worth a second look (and why).
- `/coin` — a full due-diligence brief on any token: price history, liquidity, volume trend, category comparables, with every figure tied to its data window.
- `/compare` — puts two or three tokens side by side on liquidity, volatility, and momentum, so you choose with numbers instead of vibes.
- `/risk` — flags what can hurt you: thin liquidity, fresh pools, erratic price gaps, holder concentration signals.
- `/watch` — pins an on-chain note to a token using a Solana memo transaction on devnet, so your watchlist reasoning lives on-chain, not in a chat scroll.
- Plus a momentum backtest across 200 long-tail coins — so when the agent says "momentum is working," you can check what that claim would have earned, with fees and slippage shown next to every number.

**Architecture.** A long-polling Telegram bot in Python; Coingecko API as the single data spine (prices, OHLCV, volume, categories); a lightweight cache layer that keeps history for coins that drop out of the rankings — the anti-survivorship-bias store; a rule layer for spikes, risk flags and comparisons; and Solana devnet memo transactions for on-chain watch notes.

**Why Solana.** The long tail is densest there: thousands of tradable tokens, sub-second finality, and near-zero-cost transactions make both the data surface and the on-chain memo feature practical at retail scale.

**Why Coingecko API.** Only Coingecko covers the tail with depth: 21,000+ coins, historical prices back to 2013, onchain token data across networks, and category metadata. The agent's value is grounding — every answer is traceable to a real endpoint, never invented.

Ship a command, get numbers you can check. That's it.
