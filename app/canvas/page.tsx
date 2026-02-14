'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useCanvas } from '@/lib/useCanvas';
import { useWallet } from '@/lib/useWallet';
import Link from 'next/link';

const SIZE = 400;
const COLORS = [
  '#6D001A', '#BE0039', '#FF4500', '#FFA800', '#FFD635', '#FFF8B8',
  '#00A368', '#00CC78', '#7EED56', '#00756F', '#009EAA', '#00CCC0',
  '#2450A4', '#3690EA', '#51E9F4', '#493AC1', '#6A5CFF', '#94B3FF',
  '#811E9F', '#B44AC0', '#E4ABFF', '#DE107F', '#FF3881', '#FF99AA',
  '#6D482F', '#9C6926', '#FFB470', '#000000', '#515252', '#898D90',
  '#D4D7D9', '#FFFFFF',
];

export default function CanvasPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { pixels, online, cooldown, placePixel } = useCanvas();
  const { address, balance, canAffordPixel, pixelCost, payForPixel } = useWallet();

  const [color, setColor] = useState(27);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(8);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [lastMouse, setLastMouse] = useState({ x: 0, y: 0 });
  const [placing, setPlacing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [showTutorial, setShowTutorial] = useState(true);

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    const W = canvas.width;
    const H = canvas.height;
    const total = SIZE * zoom;
    const ox = Math.floor(W / 2 - total / 2 + pan.x);
    const oy = Math.floor(H / 2 - total / 2 + pan.y);

    // White background
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, W, H);

    // Only draw visible pixels for performance
    const startX = Math.max(0, Math.floor(-ox / zoom));
    const endX = Math.min(SIZE, Math.ceil((W - ox) / zoom));
    const startY = Math.max(0, Math.floor(-oy / zoom));
    const endY = Math.min(SIZE, Math.ceil((H - oy) / zoom));

    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const colorIdx = pixels[y * SIZE + x];
        ctx.fillStyle = colorIdx === 0 || colorIdx === 31 ? '#FFFFFF' : (COLORS[colorIdx] || '#FFFFFF');
        ctx.fillRect(ox + x * zoom, oy + y * zoom, zoom, zoom);
      }
    }

    // Grid lines - only when zoomed in enough
    if (zoom >= 4) {
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1;
      for (let i = Math.max(0, startX); i <= Math.min(SIZE, endX); i++) {
        ctx.beginPath();
        ctx.moveTo(ox + i * zoom + 0.5, Math.max(0, oy));
        ctx.lineTo(ox + i * zoom + 0.5, Math.min(H, oy + SIZE * zoom));
        ctx.stroke();
      }
      for (let i = Math.max(0, startY); i <= Math.min(SIZE, endY); i++) {
        ctx.beginPath();
        ctx.moveTo(Math.max(0, ox), oy + i * zoom + 0.5);
        ctx.lineTo(Math.min(W, ox + SIZE * zoom), oy + i * zoom + 0.5);
        ctx.stroke();
      }
    }

    // Canvas border
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox, oy, SIZE * zoom, SIZE * zoom);

    // Hover highlight
    if (hover && !selected) {
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + hover.x * zoom, oy + hover.y * zoom, zoom, zoom);
    }

    // Selected pixel preview
    if (selected) {
      ctx.fillStyle = COLORS[color];
      ctx.fillRect(ox + selected.x * zoom, oy + selected.y * zoom, zoom, zoom);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.strokeRect(ox + selected.x * zoom - 1, oy + selected.y * zoom - 1, zoom + 2, zoom + 2);
    }
  }, [pixels, zoom, pan, hover, selected, color]);

  // Resize canvas
  useEffect(() => {
    const resize = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const getCoords = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const total = SIZE * zoom;
    const ox = canvas.width / 2 - total / 2 + pan.x;
    const oy = canvas.height / 2 - total / 2 + pan.y;
    const x = Math.floor((e.clientX - rect.left - ox) / zoom);
    const y = Math.floor((e.clientY - rect.top - oy) / zoom);
    return x >= 0 && x < SIZE && y >= 0 && y < SIZE ? { x, y } : null;
  }, [zoom, pan]);

  const onMouseMove = (e: React.MouseEvent) => {
    if (dragging) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      setPan(p => ({ x: p.x + dx, y: p.y + dy }));
      setLastMouse({ x: e.clientX, y: e.clientY });
    } else {
      setHover(getCoords(e));
    }
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) {
      setDragging(true);
      setLastMouse({ x: e.clientX, y: e.clientY });
    }
  };

  const onMouseUp = (e: React.MouseEvent) => {
    if (dragging) {
      const dx = Math.abs(e.clientX - lastMouse.x);
      const dy = Math.abs(e.clientY - lastMouse.y);
      if (dx < 5 && dy < 5) {
        const c = getCoords(e);
        if (c) setSelected(c);
      }
    }
    setDragging(false);
  };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1 : -1;
    setZoom(z => Math.max(1, Math.min(50, z + delta)));
  };

  const place = async () => {
    if (!selected || cooldown > 0 || placing) return;
    if (!canAffordPixel) {
      setShowWallet(true);
      return;
    }

    setPlacing(true);
    try {
      // Pay for pixel first
      const paid = await payForPixel();
      if (paid) {
        // Then place the pixel
        placePixel(selected.x, selected.y, color);
        setSelected(null);
      } else {
        alert('Payment failed. Make sure you have enough tokens.');
      }
    } catch (err) {
      console.error('Failed to place pixel:', err);
    } finally {
      setPlacing(false);
    }
  };

  const copyAddress = () => {
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const cd = Math.ceil(cooldown / 1000);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#f0f0f0]">
      <canvas
        ref={canvasRef}
        className={`fixed inset-0 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseMove={onMouseMove}
        onMouseDown={onMouseDown}
        onMouseUp={onMouseUp}
        onMouseLeave={() => { setHover(null); setDragging(false); }}
        onWheel={onWheel}
        onContextMenu={e => e.preventDefault()}
      />

      {/* Top left - Logo */}
      <Link
        href="/"
        className="fixed top-4 left-4 z-20 bg-white border-4 border-black px-6 py-3 font-mono font-bold text-2xl text-black hover:bg-black hover:text-white transition-all"
        style={{ boxShadow: '4px 4px 0 #000' }}
      >
        PIXILATED
      </Link>

      {/* Top right - Wallet + Online + Zoom */}
      <div className="fixed top-4 right-4 z-20 flex gap-3">
        {/* Wallet Button */}
        <button
          onClick={() => setShowWallet(!showWallet)}
          className="bg-white border-4 border-black px-4 py-3 font-mono text-black flex items-center gap-2 hover:bg-black hover:text-white transition-all"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          <span className="font-bold">{balance.toFixed(0)}</span>
          <span className="text-xs">TOKENS</span>
        </button>

        <div
          className="bg-white border-4 border-black px-4 py-3 font-mono text-black flex items-center gap-2"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse" />
          <span className="font-bold">{online}</span>
        </div>
        <div
          className="bg-white border-4 border-black px-4 py-3 font-mono text-black flex items-center gap-2"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          <button onClick={() => setZoom(z => Math.max(1, z - 1))} className="hover:text-red-500 font-bold">−</button>
          <span className="px-2 min-w-[3rem] text-center">{zoom}x</span>
          <button onClick={() => setZoom(z => Math.min(50, z + 1))} className="hover:text-green-500 font-bold">+</button>
        </div>
      </div>

      {/* Wallet Panel */}
      {showWallet && (
        <div
          className="fixed top-20 right-4 z-30 bg-white border-4 border-black p-4 font-mono w-80"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="font-bold text-black">YOUR WALLET</span>
            <button onClick={() => setShowWallet(false)} className="text-black hover:text-red-500 font-bold">✕</button>
          </div>

          <div className="mb-3">
            <div className="text-xs text-gray-600 font-bold mb-1">SEND TOKENS TO:</div>
            <div
              onClick={copyAddress}
              className="bg-black text-white border-2 border-black p-3 text-xs break-all cursor-pointer hover:bg-gray-800 font-mono"
            >
              {address || 'Loading...'}
            </div>
            {copied && <div className="text-green-600 text-xs mt-1 font-bold">COPIED!</div>}
          </div>

          <div className="mb-3">
            <div className="text-xs text-gray-600 font-bold mb-1">BALANCE</div>
            <div className="text-2xl font-bold text-black">{balance.toFixed(2)} <span className="text-sm">TOKENS</span></div>
          </div>

          <div className="bg-gray-100 border-2 border-black p-3 text-xs text-black">
            Each pixel costs <span className="font-bold">{pixelCost} tokens</span>. Send tokens to your wallet address above to place pixels!
          </div>
        </div>
      )}

      {/* How to Play Tutorial */}
      {showTutorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
          <div
            className="bg-white border-4 border-black p-8 font-mono max-w-lg mx-4"
            style={{ boxShadow: '8px 8px 0 #000' }}
          >
            <h2 className="text-3xl font-bold text-black mb-6 text-center">HOW TO PLAY</h2>

            <div className="space-y-4 text-black">
              <div className="flex gap-3">
                <span className="bg-black text-white w-8 h-8 flex items-center justify-center font-bold flex-shrink-0">1</span>
                <p><span className="font-bold">GET TOKENS:</span> Copy your wallet address and send tokens to it. Each pixel costs {pixelCost} tokens.</p>
              </div>

              <div className="flex gap-3">
                <span className="bg-black text-white w-8 h-8 flex items-center justify-center font-bold flex-shrink-0">2</span>
                <p><span className="font-bold">SELECT A PIXEL:</span> Click anywhere on the canvas to select a pixel you want to color.</p>
              </div>

              <div className="flex gap-3">
                <span className="bg-black text-white w-8 h-8 flex items-center justify-center font-bold flex-shrink-0">3</span>
                <p><span className="font-bold">PICK A COLOR:</span> Choose from the color palette at the bottom of the screen.</p>
              </div>

              <div className="flex gap-3">
                <span className="bg-black text-white w-8 h-8 flex items-center justify-center font-bold flex-shrink-0">4</span>
                <p><span className="font-bold">PLACE IT:</span> Click the PLACE button. Tokens will be deducted automatically.</p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t-2 border-black text-sm text-gray-600">
              <p><span className="font-bold">CONTROLS:</span> Drag to pan • Scroll to zoom</p>
            </div>

            <button
              onClick={() => setShowTutorial(false)}
              className="mt-6 w-full bg-black text-white font-bold text-xl py-4 border-4 border-black hover:bg-green-500 hover:text-black transition-all"
              style={{ boxShadow: '4px 4px 0 #000' }}
            >
              GOT IT - LET'S GO!
            </button>
          </div>
        </div>
      )}

      {/* Coordinates on hover */}
      {hover && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-20 bg-white border-4 border-black px-4 py-2 font-mono text-black"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          ({hover.x}, {hover.y})
        </div>
      )}

      {/* Bottom - Color palette + Place button */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20">
        <div
          className="bg-white border-4 border-black p-4 flex items-center gap-4"
          style={{ boxShadow: '4px 4px 0 #000' }}
        >
          <div className="grid grid-cols-8 gap-1">
            {COLORS.map((c, i) => (
              <button
                key={i}
                onClick={() => setColor(i)}
                className={`w-8 h-8 border-2 transition-transform ${
                  color === i ? 'border-black scale-125 z-10' : 'border-gray-300 hover:scale-110'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="w-px h-16 bg-black" />

          {selected ? (
            <div className="flex flex-col items-center gap-2">
              <span className="font-mono text-sm">({selected.x}, {selected.y})</span>
              <button
                onClick={place}
                disabled={cd > 0 || placing}
                className={`font-mono font-bold text-lg px-6 py-3 border-4 border-black transition-all ${
                  cd > 0 || placing
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : canAffordPixel
                      ? 'bg-black text-white hover:bg-green-500 hover:text-black'
                      : 'bg-red-500 text-white'
                }`}
                style={{ boxShadow: cd > 0 || placing ? 'none' : '4px 4px 0 #000' }}
              >
                {placing ? 'PAYING...' : cd > 0 ? `WAIT ${cd}s` : canAffordPixel ? `PLACE (${pixelCost})` : 'NEED TOKENS'}
              </button>
            </div>
          ) : (
            <div className="font-mono text-gray-400 px-6 py-3 border-4 border-gray-300 border-dashed">
              CLICK A PIXEL
            </div>
          )}
        </div>
      </div>

      {/* Help text */}
      <div className="fixed bottom-4 left-4 z-20 font-mono text-xs text-gray-500">
        DRAG TO PAN • SCROLL TO ZOOM • {pixelCost} TOKENS PER PIXEL
      </div>
    </div>
  );
}
