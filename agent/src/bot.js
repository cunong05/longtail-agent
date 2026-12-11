// Telegram bot entry (long polling). Run: BOT_TOKEN=... node src/bot.js
// Without BOT_TOKEN use `node src/cli.js` (dry-run REPL, same agent logic).
const { Telegraf } = require('telegraf');
const commands = require('./commands');
const { watchOnChain } = require('./solana');

if (!(process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN)) {
  console.error('No BOT_TOKEN set — dry-run mode: use `node src/cli.js` instead.');
  process.exit(1);
}

const bot = new Telegraf(process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN);

bot.start((ctx) => ctx.reply(
  'LongTail Agent — crypto analysis for long-tail coins (rank 500-3000).\n' +
  'Commands: /scan /coin <id> /compare <id1> <id2> /risk <id> /watch <id>\n' +
  'Alias (ID): /koin /risiko /bandingkan /pantau. Bahasa otomatis: Indonesia / English.'
));

async function runScan(args, lang) { return commands.fmtScan(await commands.scan(lang)); }
async function runCoin(args, lang) {
  if (!args[0]) return 'Usage: /coin <id>   e.g. /coin jupiter-exchange-solana';
  return commands.fmtCoin(await commands.coinProfile(args[0], lang));
}
async function runCompare(args, lang) {
  if (args.length < 2) return 'Usage: /compare <id1> <id2>';
  return commands.compare(args[0], args[1], lang);
}
async function runRisk(args, lang) {
  if (!args[0]) return 'Usage: /risk <id>';
  return commands.risk(args[0], lang);
}
async function runWatch(args, lang) {
  if (!args[0]) return 'Usage: /watch <id>';
  const snap = await commands.coinLite(args[0]);
  const res = await watchOnChain(args[0], snap);
  return res.dryRun
    ? `📝 On-chain note prepared (devnet funds unavailable for this wallet — fund ${res.payer} to go live):\n\`${res.memo}\``
    : `✅ On-chain note saved (devnet)\n${res.explorer}\n\`${res.memo}\``;
}

// register canonical commands + Bahasa Indonesia aliases
const HANDLERS = {
  scan: runScan, coin: runCoin, compare: runCompare, risk: runRisk, watch: runWatch,
  koin: runCoin, risiko: runRisk, bandingkan: runCompare, pantau: runWatch,
};
for (const [name, fn] of Object.entries(HANDLERS)) {
  bot.command(name, async (ctx) => {
    const args = ctx.message.text.split(/\s+/).slice(1);
    const lang = commands.detectLang(ctx.message.text);
    try { ctx.replyWithMarkdown(await fn(args, lang)); }
    catch (e) { ctx.reply('❌ ' + e.message); }
  });
}

bot.launch().then(() => console.log('[bot] long polling started'));
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
