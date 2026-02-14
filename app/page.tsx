'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

const COLORS = [
  '#ff0000', '#ff3300', '#ff6600', '#ff9900', '#ffcc00', '#ffff00',
  '#ccff00', '#99ff00', '#66ff00', '#33ff00', '#00ff00', '#00ff33',
  '#00ff66', '#00ff99', '#00ffcc', '#00ffff', '#00ccff', '#0099ff',
  '#0066ff', '#0033ff', '#0000ff', '#3300ff', '#6600ff', '#9900ff',
  '#cc00ff', '#ff00ff', '#ff00cc', '#ff0099', '#ff0066', '#ff0033',
];

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PIXEL = 50;
    let cols = 0;
    let rows = 0;
    let grid: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      cols = Math.ceil(canvas.width / PIXEL);
      rows = Math.ceil(canvas.height / PIXEL);
      grid = new Array(cols * rows).fill(0).map(() => Math.floor(Math.random() * COLORS.length));
    };

    resize();
    window.addEventListener('resize', resize);

    let animationId: number;
    const animate = () => {
      // Update ~30% of pixels randomly each frame
      for (let i = 0; i < grid.length * 0.3; i++) {
        const idx = Math.floor(Math.random() * grid.length);
        grid[idx] = Math.floor(Math.random() * COLORS.length);
      }

      // Draw
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          ctx.fillStyle = COLORS[grid[y * cols + x]];
          ctx.fillRect(x * PIXEL, y * PIXEL, PIXEL, PIXEL);
        }
      }

      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-black">
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full" />

      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen">
        <div className="text-center">
          <h1
            className="text-[80px] md:text-[120px] lg:text-[150px] font-bold tracking-tighter"
            style={{
              fontFamily: 'Courier New, monospace',
              color: '#fff',
              textShadow: `
                4px 4px 0 #ff0000,
                8px 8px 0 #ff7700,
                12px 12px 0 #ffff00,
                16px 16px 0 #00ff00,
                20px 20px 0 #0099ff,
                24px 24px 0 #6600ff
              `,
              animation: 'glitch 0.5s infinite',
            }}
          >
            PIXILATED
          </h1>

          <p className="text-white/60 text-xl md:text-2xl mt-4 mb-8 font-mono tracking-wide">
            place pixels. burn tokens.
          </p>

          <p className="text-black text-xs md:text-sm mb-12 font-mono font-bold">
            CA: 8qDiZC1fzfR9iMBMYrco3u8yLEaKUs4Ymi1GhRMVpump
          </p>

          <Link
            href="/canvas"
            className="inline-block bg-white text-black font-mono font-bold text-xl md:text-2xl px-12 py-5 hover:bg-[#00ff00] hover:text-black transition-all hover:scale-110 border-4 border-white hover:border-[#00ff00]"
          >
            [ ENTER ]
          </Link>
        </div>
      </div>

      <style jsx global>{`
        @keyframes glitch {
          0%, 100% { transform: translate(0); }
          20% { transform: translate(-2px, 2px); }
          40% { transform: translate(2px, -2px); }
          60% { transform: translate(-2px, -2px); }
          80% { transform: translate(2px, 2px); }
        }
      `}</style>
    </div>
  );
}
