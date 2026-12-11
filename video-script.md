# LongTail Agent — 3-minute demo video script

## English (voiceover) with Bahasa Indonesia subtitles

---

**[0:00–0:15] Hook**
- EN (VO): "There are more than 21,000 crypto tokens — but almost every analytics tool only watches the top 500. The long tail is where hidden momentum lives… and where exit risk is worst."
- ID subtitle: "Ada lebih dari 21.000 token crypto — tapi hampir semua alat analisis hanya melihat 500 besar. Long tail adalah tempat momentum tersembunyi... dan risiko likuiditas terbesar."

## [0:15–0:35] Problem + intro
- EN: "This is **LongTail Agent** — an AI analysis agent on Telegram for coins ranked 500 to 3000, built on Solana and powered by Coingecko data. It answers in your language — English or Bahasa Indonesia, automatically."
- ID: "Ini LongTail Agent — agen analisis crypto di Telegram untuk koin peringkat 500–3000, dibangun di atas Solana dengan data Coingecko. Bisa jawab dalam Bahasa Indonesia atau English — otomatis."

**[Screen: Telegram chat, `/scan`]**

**[0:35–1:00] /scan**
- EN: "One command — `/scan` — pulls the biggest 24-hour movers among long-tail coins, filtered by real volume, straight from Coingecko's live data."
- ID: "Satu perintah — /scan — menampilkan koin long-tail dengan pergerakan 24 jam terbesar, data langsung dari Coingecko."

**[1:00–1:40] /risk + /coin**
- EN: "For any coin, `/risk` computes a liquidity score from volume-to-market-cap turnover plus 30-day annualized volatility, then gives a plain-language verdict: is this coin actually exitable at size?"
- ID: "/risk menghitung skor likuiditas dari vol/mkap plus volatilitas 30 hari, lalu memberi kesimpulan sederhana: apakah koin ini bisa dikeluarkan dari posisi dengan aman?"
- EN: "`/compare` puts two coins side by side. And everything answers in Bahasa Indonesia when you ask in Bahasa Indonesia."
- ID: "/bandingkan membandingkan dua koin langsung — harga, kapitalisasi, volume, dan skor likuiditas."

**[1:40–2:20] Solana + on-chain**
- EN: "When you find something worth tracking, `/watch` writes it on-chain: a Solana memo transaction on devnet stores the snapshot — coin, price, market cap, timestamp — as a permanent note. The watch list isn't just in a database. It's on Solana."
- ID: "/watch menyimpan snapshot koin sebagai catatan on-chain — transaksi memo di devnet Solana. Watch list tersimpan permanen di Solana."

**[2:20–2:45] Analytics**
- EN: "Under the hood, a Python analytics module backtests the whole long tail: 200 coins, 90 days of Coingecko data, ranked by a liquidity-weighted momentum score — surfaced as the signals the agent uses."
- ID: "Di balik layar, modul analytics Python menguji 200 koin long-tail selama 90 hari dan menghitung skor momentum likuiditas — sinyal yang dipakai agen."

**[2:45–3:00] Close**
- EN: "LongTail Agent — the depth of a pro analytics terminal, for the 21,000 coins nobody covers. Built on Solana, powered by Coingecko. Thanks for watching."
- ID: "LongTail Agent — analisis profesional untuk koin long-tail, di Telegram, di atas Solana. Terima kasih!"

---

## Shot list
1. Terminal: `node src/cli.js "/scan"` → scroll output (0:00–0:35)
2. Telegram (phone frame): `/scan`, `/risiko jupiter-exchange-solana`, `/bandingkan raydium orca` (0:35–2:20)
3. Split screen: `backtest/backtest_chart.png` while narrating analytics (2:20–2:45)
4. Outro: repo + README on screen (2:45–3:00)
