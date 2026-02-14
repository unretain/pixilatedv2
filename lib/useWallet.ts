'use client';

import { useState, useEffect, useCallback } from 'react';
import { Keypair, Connection, PublicKey, Transaction, sendAndConfirmTransaction } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount, createTransferInstruction, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import bs58 from 'bs58';

const WALLET_KEY = 'pixilated-wallet';
const RPC_URL = 'https://api.mainnet-beta.solana.com'; // Change to devnet for testing

// PLACEHOLDER - Replace with actual token mint address
const TOKEN_MINT = new PublicKey('11111111111111111111111111111111'); // <-- REPLACE WITH YOUR TOKEN CA
const TREASURY = new PublicKey('11111111111111111111111111111111'); // <-- REPLACE WITH TREASURY ADDRESS
const PIXELS_PER_PLACEMENT = 5;

export function useWallet() {
  const [wallet, setWallet] = useState<Keypair | null>(null);
  const [address, setAddress] = useState<string>('');
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Initialize wallet from localStorage or create new one
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const stored = localStorage.getItem(WALLET_KEY);
    let kp: Keypair;

    if (stored) {
      try {
        kp = Keypair.fromSecretKey(bs58.decode(stored));
      } catch {
        kp = Keypair.generate();
        localStorage.setItem(WALLET_KEY, bs58.encode(kp.secretKey));
      }
    } else {
      kp = Keypair.generate();
      localStorage.setItem(WALLET_KEY, bs58.encode(kp.secretKey));
    }

    setWallet(kp);
    setAddress(kp.publicKey.toBase58());
    setLoading(false);
  }, []);

  // Fetch token balance
  const refreshBalance = useCallback(async () => {
    if (!wallet) return;

    try {
      const connection = new Connection(RPC_URL);
      const tokenAccount = await getAssociatedTokenAddress(TOKEN_MINT, wallet.publicKey);

      try {
        const account = await getAccount(connection, tokenAccount);
        // Assuming 9 decimals (standard for most Solana tokens)
        setBalance(Number(account.amount) / 1e9);
      } catch {
        // Token account doesn't exist yet (no tokens received)
        setBalance(0);
      }
    } catch (err) {
      console.error('Failed to fetch balance:', err);
    }
  }, [wallet]);

  // Refresh balance on wallet change
  useEffect(() => {
    if (wallet) {
      refreshBalance();
      // Poll balance every 10 seconds
      const interval = setInterval(refreshBalance, 10000);
      return () => clearInterval(interval);
    }
  }, [wallet, refreshBalance]);

  // Pay for pixel placement (transfer tokens to treasury)
  const payForPixel = useCallback(async (): Promise<boolean> => {
    if (!wallet) return false;

    try {
      const connection = new Connection(RPC_URL);

      // Get user's token account
      const userTokenAccount = await getAssociatedTokenAddress(TOKEN_MINT, wallet.publicKey);

      // Get treasury's token account
      const treasuryTokenAccount = await getAssociatedTokenAddress(TOKEN_MINT, TREASURY);

      // Create transfer instruction (5 tokens * 10^9 for decimals)
      const transferIx = createTransferInstruction(
        userTokenAccount,
        treasuryTokenAccount,
        wallet.publicKey,
        BigInt(PIXELS_PER_PLACEMENT * 1e9),
        [],
        TOKEN_PROGRAM_ID
      );

      const transaction = new Transaction().add(transferIx);
      transaction.feePayer = wallet.publicKey;
      transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      // Sign and send transaction
      const signature = await sendAndConfirmTransaction(connection, transaction, [wallet]);
      console.log('Token transfer successful:', signature);

      // Refresh balance after transfer
      await refreshBalance();
      return true;
    } catch (err) {
      console.error('Token transfer failed:', err);
      return false;
    }
  }, [wallet, refreshBalance]);

  // Check if user has enough tokens
  const canAffordPixel = balance >= PIXELS_PER_PLACEMENT;

  return {
    wallet,
    address,
    balance,
    loading,
    canAffordPixel,
    pixelCost: PIXELS_PER_PLACEMENT,
    refreshBalance,
    payForPixel,
  };
}
