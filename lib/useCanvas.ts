'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

const SIZE = 100;

export function useCanvas() {
  const [pixels, setPixels] = useState<number[]>(() => new Array(SIZE * SIZE).fill(0));
  const [online, setOnline] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const cooldownRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}`);
    wsRef.current = ws;

    ws.onopen = () => console.log('Connected to server');

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      switch (msg.type) {
        case 'init':
          setPixels(msg.canvas);
          setOnline(msg.online);
          setUserId(msg.userId);
          setUsername(msg.username);
          break;

        case 'pixel':
          setPixels(prev => {
            const next = [...prev];
            next[msg.y * SIZE + msg.x] = msg.color;
            return next;
          });
          break;

        case 'online':
          setOnline(msg.count);
          break;

        case 'cooldown':
          setCooldown(msg.ms);
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          const start = Date.now();
          cooldownRef.current = setInterval(() => {
            const remaining = msg.ms - (Date.now() - start);
            if (remaining <= 0) {
              setCooldown(0);
              if (cooldownRef.current) clearInterval(cooldownRef.current);
            } else {
              setCooldown(remaining);
            }
          }, 100);
          break;

        case 'error':
          console.error('Server error:', msg.message);
          break;
      }
    };

    ws.onclose = () => console.log('Disconnected');

    return () => {
      ws.close();
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  const placePixel = useCallback((x: number, y: number, color: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'place', x, y, color }));
    }
  }, []);

  const getPixelInfo = useCallback((x: number, y: number) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'get_pixel', x, y }));
    }
  }, []);

  return { pixels, online, cooldown, placePixel, getPixelInfo, userId, username };
}
