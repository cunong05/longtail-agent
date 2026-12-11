// /watch — save an on-chain note (Solana Memo transaction) on devnet.
// Proves "builds on Solana" without running a validator: each watch is an
// immutable memo tx containing the coin id + snapshot, signed by the bot wallet.
const {
  Connection, Keypair, PublicKey, Transaction,
  SystemProgram, LAMPORTS_PER_SOL,
} = require('@solana/web3.js');
const fs = require('fs');

const RPC = process.env.SOLANA_RPC || 'https://api.devnet.solana.com';
const KEYFILE = process.env.SOLANA_KEYFILE || '/root/longtail/agent/devnet-keypair.json';
const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'); // SPL Memo v2

function getConnection() { return new Connection(RPC, 'confirmed'); }

function loadKeypair() {
  if (fs.existsSync(KEYFILE)) {
    return Keypair.fromSecretKey(new Uint8Array(JSON.parse(fs.readFileSync(KEYFILE, 'utf8'))));
  }
  const kp = Keypair.generate();
  fs.writeFileSync(KEYFILE, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

// message text for a watch: "<id> price=$X mcap=$Y vol=$Z @ <iso>"
function buildMemo(coinId, snapshot) {
  return JSON.stringify({
    app: 'LongTailAgent', v: 1, watch: coinId,
    price: snapshot.price, mcap: snapshot.mcap, rank: snapshot.rank,
    ts: new Date().toISOString(),
  });
}

// Returns {signature, explorer, memo} — or dryRun info when airdrop/funds fail.
async function watchOnChain(coinId, snapshot) {
  const conn = new Connection(RPC, 'confirmed');
  const payer = loadKeypair();
  let balance = await conn.getBalance(payer.publicKey);

  if (balance < 0.005 * LAMPORTS_PER_SOL) {
    try {
      // api.devnet faucet is closed (410) — try public RPC airdrop anyway
      const sig = await conn.requestAirdrop(payer.publicKey, 0.05 * LAMPORTS_PER_SOL);
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
      await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed');
      balance = await conn.getBalance(payer.publicKey);
    } catch (e) {
      console.error('[solana] airdrop failed (devnet faucet may be dry):', e.message);
    }
  }

  if (balance < 5000) {
    // dry-run: no funds available — return the memo payload + payer address so
    // the demo still shows the exact tx that WOULD be sent.
    return { dryRun: true, payer: payer.publicKey.toBase58(), memo: buildMemo(coinId, snapshot) };
  }

  const memo = buildMemo(coinId, snapshot);
  const tx = new Transaction().add({
    keys: [{ pubkey: payer.publicKey, isSigner: true, isWritable: true }],
    programId: MEMO_PROGRAM,
    data: Buffer.from(memo, 'utf8'),
  });
  tx.feePayer = payer.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  tx.sign(payer);
  const signature = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction(signature, 'confirmed');
  return { signature, explorer: `https://explorer.solana.com/tx/${signature}?cluster=devnet`, payer: payer.publicKey.toBase58(), memo };
}

module.exports = { watchOnChain, buildMemo, loadKeypair, RPC };
