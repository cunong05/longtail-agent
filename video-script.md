# LongTail Agent — Demo video script (3 minutes)

Format per segment: **SAY** = what to speak literally, **SCREEN** = what happens on screen, **ID** = terjemahan Indonesia per paragraf.

---

## Segment 1 — Hook (0:00–0:15)

**SAY:** "3,000 new tokens launch on Solana every day. The ones that actually move are ranked 500 to 3,000 by market cap. And that's exactly where your tools stop looking. This is LongTail Agent — it watches that blind spot for you, inside Telegram."

**SCREEN:** Fast cuts: Telegram chat opening, then `/scan` typed and sent, three coin results appearing with volume spike numbers.

**ID:** "Setiap hari 3.000 token baru muncul di Solana. Yang benar-benar bergerak justru yang ranking 500 sampai 3.000. Di situ alat kamu berhenti melihat. Ini LongTail Agent — dia mengawasi titik buta itu untuk kamu, langsung di Telegram."

---

## Segment 2 — The problem (0:15–0:40)

**SAY:** "Here's the problem. Aggregators cover the top 100 coins. Dashboards stop where data gets expensive. So retail traders find out about a mid-cap move after it already happened — from screenshots in a group chat. I don't want to guess. I want numbers, on demand."

**SCREEN:** Side-by-side: a mainstream chart with only BTC and ETH, then a Telegram group full of screenshots, then transition back to the bot typing indicator.

**ID:** "Masalahnya begini. Agregator cuma cover 100 koin teratas. Dashboard berhenti di titik data jadi mahal. Jadi trader retail tahu pergerakan koin mid-cap setelah kejadian — dari screenshot di grup chat. Saya tidak mau menebak. Saya mau angka, kapan pun saya minta."

---

## Segment 3 — Feature demo (0:40–2:05)

**SAY (/scan):** "`/scan` gives me the tail right now. It looks for abnormal volume across the long tail and ranks what's flashing. Look at the top hit: volume up 14x its 7-day average, price up 22% today, liquidity 640K. That's not a tip from a group. That's math on live data."

**SCREEN:** `/scan` sent → bot replies with a ranked list: coin, volume spike multiple, 24h change, liquidity. Cursor highlights the top entry.

**ID:** "`/scan` kasih saya ekor pasar saat ini juga. Dia cari lonjakan volume yang tidak wajar dan meranking yang sedang menyala. Lihat hasil teratas: volume 14 kali rata-rata 7 hari, harga naik 22% hari ini, likuiditas 640 ribu. Itu bukan tips dari grup. Itu hitungan dari data live."

**SAY (/coin):** "`/coin` goes deeper on one token. Price history for 30 and 90 days, whether volume is growing or just spiky, liquidity trend, category peers to compare against. Every number shows its window, so I know if I'm looking at a two-week wonder or a real trend."

**SCREEN:** `/coin <ticker>` → brief card: 30d/90d change, volume trend sparkline text, liquidity, category peers table, data-window labels on each row.

**ID:** "`/coin` gali satu token lebih dalam. Riwayat harga 30 dan 90 hari, volume sedang naik atau cuma spike sementara, tren likuiditas, peernya di kategori yang sama. Setiap angka menunjukkan jendela datanya, jadi saya tahu ini fenomena dua minggu atau tren beneran."

**SAY (/compare):** "`/compare` answers the question I actually have: which one? Two or three tokens, ranked on liquidity, volatility and momentum, side by side. No vibes, just the table."

**SCREEN:** `/compare TOKENA TOKENB TOKENC` → three-column table; winner highlighted per metric.

**ID:** "`/compare` jawab pertanyaan yang sebenarnya saya punya: pilih yang mana? Dua atau tiga token, dibandingkan di likuiditas, volatilitas dan momentum, berdampingan. Bukan feeling, murni tabel."

**SAY (/risk):** "`/risk` tells me what can hurt me. Thin liquidity. Pool barely a week old. Price gaps that look like a rug pattern. Holder concentration signals. It doesn't tell me to buy or sell — it tells me what a careful person would want to know first."

**SCREEN:** `/risk <ticker>` → red flag list, then "no obvious flags" example for a second token.

**ID:** "`/risk` kasih tahu apa yang bisa merugikan saya. Likuiditas tipis. Pool baru seumur seminggu. Gap harga yang mirip pola rug. Sinyal konsentrasi holder. Dia tidak menyuruh beli atau jual — dia kasih tahu hal yang orang hati-hati mau tahu duluan."

**SAY (/watch):** "`/watch` pins my reasoning on-chain. It writes a Solana memo transaction on devnet with the token and my note, so the watchlist survives chat wipes and phone changes. Small feature, but it's the one judges remember."

**SCREEN:** `/watch <ticker> note` → bot replies with a devnet transaction signature and a Solana Explorer devnet link.

**ID:** "`/watch` menyematkan alasan saya ke on-chain. Dia menulis transaksi memo Solana di devnet berisi token dan catatan saya, jadi watchlist selamat dari chat terhapus dan ganti HP. Fitur kecil, tapi ini yang diingat juri."

**SAY (backtest):** "And when it says 'momentum is working,' there's a momentum backtest over 200 long-tail coins behind that claim — with fees and slippage printed next to every result, so I never mistake a gross number for a real one."

**SCREEN:** Backtest summary: trades, pnl, win rate, max drawdown, and the cost assumptions line highlighted.

**ID:** "Dan ketika dia bilang 'momentum sedang bekerja', ada backtest momentum atas 200 koin long-tail di balik klaim itu — dengan fee dan slippage dicetak di samping setiap hasil, supaya angka kotor tidak pernah saya kira angka bersih."

---

## Segment 4 — Architecture (2:05–2:40)

**SAY:** "How it's built. One Python process, long-polling Telegram. Coingecko API is the entire data spine: prices, OHLCV history, volume and categories. A cache layer keeps history for coins that fall out of the rankings — that's the anti-survivorship-bias store, the thing most backtests get wrong. A rules layer turns raw endpoints into spikes, risk flags and comparisons. And Solana does the one thing only Solana does here cheaply: devnet memo transactions for the watchlist. Solana because that's where the long tail actually lives. Coingecko because it's the only data layer with depth at rank 500 to 3,000."

**SCREEN:** Simple diagram: Telegram ↔ Bot process ↔ (Coingecko API, Cache/History store, Rules layer) ↔ Solana devnet memo. Arrows labeled.

**ID:** "Cara kerjanya. Satu proses Python, long-polling Telegram. Coingecko API adalah tulang punggung seluruh data: harga, riwayat OHLCV, volume dan kategori. Lapisan cache menyimpan riwayat koin yang keluar dari ranking — inilah penyimpan anti-survivorship-bias, hal yang paling sering salah di backtest orang. Lapisan aturan mengubah endpoint mentah jadi lonjakan, bendera risiko dan perbandingan. Dan Solana melakukan satu hal yang cuma murah di Solana: transaksi memo devnet untuk watchlist. Solana karena di situlah ekor panjang benar-benar hidup. Coingecko karena hanya dia punya kedalaman data di ranking 500 sampai 3.000."

---

## Segment 5 — Closing (2:40–3:00)

**SAY:** "LongTail Agent doesn't promise profits. It promises coverage — the 2,500 coins nobody else is watching, answered in the chat app you already have open. Clone the repo, add your Coingecko key, send `/scan`. That's the whole onboarding. The long tail is where the market is least efficient — now you can actually see it."

**SCREEN:** Terminal: three commands (`pip install -r requirements.txt`, set key, `python bot.py`), then Telegram `/scan` first response. End card: repo URL + product name.

**ID:** "LongTail Agent tidak menjanjikan profit. Yang dijanjikan adalah cakupan — 2.500 koin yang tidak diawasi siapa pun, dijawab di aplikasi chat yang sudah kamu buka. Clone repo, pasang key Coingecko, kirim `/scan`. Itu seluruh onboarding-nya. Ekor panjang adalah tempat pasar paling tidak efisien — sekarang kamu bisa benar-benar melihatnya."

---

## Recording checklist
- [ ] Bot hidup, data cache terisi minimal 200 koin sebelum rekam
- [ ] Semua command didemokan dengan token nyata (bukan mock)
- [ ] Angka di narasi disamakan dengan yang muncul di layar saat rekam
- [ ] Subtitle EN hardcoded + terjemahan ID tersedia di deskripsi
- [ ] Durasi ≤3:00, resolusi 1080p
