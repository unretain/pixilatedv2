'use client';

import { Connection } from '@solana/web3.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getOrCreateWallet } from './wallet';
import { sendPayment, getBalance, getSol, RPC, PIXEL_COST } from './solana';

const CANVAS_SIZE = 100;

export function useSolplace() {
  const [wallet, setWallet] = useState<ReturnType<typeof getOrCreateWallet> | null>(null);
  const [pixels, setPixels] = useState<number[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('solplace-canvas');
      if (saved) return JSON.parse(saved);
    }
    return new Array(CANVAS_SIZE * CANVAS_SIZE).fill(0);
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [balance, setBalance] = useState(0);
  const [sol, setSol] = useState(0);

  const connection = useMemo(() => new Connection(RPC), []);

  useEffect(() => {
    setWallet(getOrCreateWallet());
  }, []);

  useEffect(() => {
    if (!wallet) return;
    const fetch = async () => {
      setBalance(await getBalance(connection, wallet.publicKey));
      setSol(await getSol(connection, wallet.publicKey));
    };
    fetch();
    const i = setInterval(fetch, 5000);
    return () => clearInterval(i);
  }, [connection, wallet]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('solplace-canvas', JSON.stringify(pixels));
    }
  }, [pixels]);

  const placePixel = useCallback(
    async (x: number, y: number, color: number) => {
      if (!wallet) return null;
      if (balance < PIXEL_COST) {
        setError(`Need ${PIXEL_COST} tokens`);
        return null;
      }
      if (sol < 0.001) {
        setError('Need SOL for fees');
        return null;
      }

      setLoading(true);
      setError(null);

      try {
        const sig = await sendPayment(connection, wallet);
        setPixels((p) => {
          const n = [...p];
          n[y * CANVAS_SIZE + x] = color;
          return n;
        });
        setBalance(await getBalance(connection, wallet.publicKey));
        return sig;
      } catch (e: any) {
        setError(e.message || 'Failed');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [wallet, balance, sol, connection]
  );

  return {
    pixels,
    placePixel,
    loading,
    error,
    balance,
    sol,
    address: wallet?.publicKey.toBase58() || null,
  };
}
