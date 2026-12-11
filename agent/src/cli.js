// Dry-run REPL: exercises the exact same agent logic as the Telegram bot,
// with no Telegram token needed. Run: node src/cli.js [command...]
// e.g. node src/cli.js "/coin solana" "/risk raydium"  — or with no args, interactive.
const readline = require('readline');
const commands = require('./commands');
const { watchOnChain } = require('./solana');

const HELP = `LongTail Agent dry-run REPL — same agent logic as the Telegram bot.
  /scan                top long-tail movers (rank 500-3000)
  /coin <id>           coin profile + 30d volatility
  /compare <id1> <id2> side-by-side comparison
  /risk <id>           liquidity score + volatility verdict
  /watch <id>          save on-chain note (Solana memo tx, devnet)
  /lang id|en          force reply language (default: auto-detect)
  /exit                quit
Language auto-detection: type in Bahasa Indonesia or English.`;

// alias Bahasa Indonesia -> canonical commands
const ALIASES = { '/koin': '/coin', '/risiko': '/risk', '/bandingkan': '/compare', '/pantau': '/watch' };

async function handle(line, forcedLang) {
  const [cmd, ...rest] = line.trim().split(/\s+/);
  const canon = ALIASES[cmd] || cmd;
  const text = line.trim();
  const lang = forcedLang || commands.detectLang(text);
  if (canon === '/help' || canon === '/start') return HELP;
  if (canon === '/scan') return commands.fmtScan(await commands.scan(lang));
  if (canon === '/coin') {
    const id = rest[0];
    if (!id) return 'Usage: /coin <id>';
    return commands.fmtCoin(await commands.coinProfile(id, lang));
  }
  if (canon === '/compare') {
    const [id1, id2] = rest;
    if (!id1 || !id2) return 'Usage: /compare <id1> <id2>';
    return commands.compare(id1, id2, lang);
  }
  if (canon === '/risk') {
    if (!rest[0]) return 'Usage: /risk <id>';
    return commands.risk(rest[0], lang);
  }
  if (canon === '/watch') {
    if (!rest[0]) return 'Usage: /watch <id>';
    const snap = await commands.coinLite(rest[0]);
    const res = await watchOnChain(rest[0], snap);
    return res.dryRun
      ? `📝 On-chain note prepared (devnet funds unavailable for this wallet):\n   ${res.memo}\n   Payer: ${res.payer}`
      : `✅ On-chain note saved (devnet)\n   ${res.explorer}\n   ${res.memo}`;
  }
  if (cmd === '/lang') { forcedLang = rest[0] === 'id' ? 'id' : rest[0] === 'en' ? 'en' : null; return `Language: ${forcedLang || 'auto'}`; }
  if (cmd === '/exit') { process.exit(0); }
  return `Unknown command. ${HELP}`;
}

async function main() {
  const script = process.argv.slice(2);
  if (script.length) {
    for (const line of script) {
      console.log(`\n>>> ${line}`);
      try { console.log(await handle(line)); }
      catch (e) { console.log('❌ ' + e.message); }
    }
    return;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log(HELP);
  rl.setPrompt('longtail> ');
  rl.prompt();
  rl.on('line', async (line) => {
    try { console.log(await handle(line)); }
    catch (e) { console.log('❌ ' + e.message); }
    rl.prompt();
  });
}
main();

module.exports = { handle };
