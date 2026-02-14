import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

const KEY = 'solplace-wallet';

export function getOrCreateWallet(): Keypair {
  if (typeof window === 'undefined') return Keypair.generate();

  const stored = localStorage.getItem(KEY);
  if (stored) {
    try {
      return Keypair.fromSecretKey(bs58.decode(stored));
    } catch {}
  }

  const wallet = Keypair.generate();
  localStorage.setItem(KEY, bs58.encode(wallet.secretKey));
  return wallet;
}
