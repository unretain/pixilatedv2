import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import { createTransferInstruction, getAssociatedTokenAddress, getAccount } from '@solana/spl-token';

// ============ CONFIG - SET THESE ============
export const TOKEN_MINT = new PublicKey('11111111111111111111111111111111'); // Replace with your token mint
export const TREASURY = new PublicKey('11111111111111111111111111111111'); // Replace with your treasury wallet
export const PIXEL_COST = 5;
export const DECIMALS = 9;
export const RPC = 'https://api.mainnet-beta.solana.com';
// ============================================

export async function sendPayment(connection: Connection, wallet: Keypair): Promise<string> {
  const userAta = await getAssociatedTokenAddress(TOKEN_MINT, wallet.publicKey);
  const treasuryAta = await getAssociatedTokenAddress(TOKEN_MINT, TREASURY);

  const amount = PIXEL_COST * 10 ** DECIMALS;

  const ix = createTransferInstruction(userAta, treasuryAta, wallet.publicKey, amount);
  const tx = new Transaction().add(ix);
  tx.feePayer = wallet.publicKey;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  return await sendAndConfirmTransaction(connection, tx, [wallet]);
}

export async function getBalance(connection: Connection, wallet: PublicKey): Promise<number> {
  try {
    const ata = await getAssociatedTokenAddress(TOKEN_MINT, wallet);
    const account = await getAccount(connection, ata);
    return Number(account.amount) / 10 ** DECIMALS;
  } catch {
    return 0;
  }
}

export async function getSol(connection: Connection, wallet: PublicKey): Promise<number> {
  return (await connection.getBalance(wallet)) / 1e9;
}
