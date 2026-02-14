'use client';

import { useRef, useEffect, useState, useCallback } from 'react';

const CANVAS_SIZE = 100;
const PIXEL_SIZE = 6;
const COLORS = [
  '#FFFFFF', '#000000', '#FF0000', '#00FF00',
  '#0000FF', '#FFFF00', '#FF00FF', '#C0C0C0',
  '#808080', '#FF69B4', '#FFA500', '#A52A2A',
  '#800080', '#00FFFF', '#008080', '#FFC0CB',
];

interface CanvasProps {
  pixels: number[];
  selectedColor: number;
  onPixelSelect: (pixel: { x: number; y: number } | null) => void;
  selectedPixel: { x: number; y: number } | null;
}

export function Canvas({ pixels, selectedColor, onPixelSelect, selectedPixel }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredPixel, setHoveredPixel] = useState<{ x: number; y: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Draw the canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    // Draw pixels
    for (let y = 0; y < CANVAS_SIZE; y++) {
      for (let x = 0; x < CANVAS_SIZE; x++) {
        const colorIndex = pixels[y * CANVAS_SIZE + x];
        ctx.fillStyle = COLORS[colorIndex];
        ctx.fillRect(x * PIXEL_SIZE, y * PIXEL_SIZE, PIXEL_SIZE, PIXEL_SIZE);
      }
    }

    // Draw grid
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.2)';
    ctx.lineWidth = 0.5 / scale;
    for (let i = 0; i <= CANVAS_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * PIXEL_SIZE, 0);
      ctx.lineTo(i * PIXEL_SIZE, CANVAS_SIZE * PIXEL_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * PIXEL_SIZE);
      ctx.lineTo(CANVAS_SIZE * PIXEL_SIZE, i * PIXEL_SIZE);
      ctx.stroke();
    }

    // Highlight hovered pixel
    if (hoveredPixel) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 2 / scale;
      ctx.strokeRect(
        hoveredPixel.x * PIXEL_SIZE,
        hoveredPixel.y * PIXEL_SIZE,
        PIXEL_SIZE,
        PIXEL_SIZE
      );
    }

    // Highlight selected pixel
    if (selectedPixel) {
      ctx.strokeStyle = COLORS[selectedColor];
      ctx.lineWidth = 2 / scale;
      ctx.strokeRect(
        selectedPixel.x * PIXEL_SIZE,
        selectedPixel.y * PIXEL_SIZE,
        PIXEL_SIZE,
        PIXEL_SIZE
      );
      // Show preview of selected color
      ctx.fillStyle = COLORS[selectedColor];
      ctx.globalAlpha = 0.5;
      ctx.fillRect(
        selectedPixel.x * PIXEL_SIZE,
        selectedPixel.y * PIXEL_SIZE,
        PIXEL_SIZE,
        PIXEL_SIZE
      );
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }, [pixels, hoveredPixel, selectedPixel, selectedColor, scale, offset]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Get pixel coordinates from mouse event
  const getPixelCoords = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left - offset.x) / scale;
      const mouseY = (e.clientY - rect.top - offset.y) / scale;

      const x = Math.floor(mouseX / PIXEL_SIZE);
      const y = Math.floor(mouseY / PIXEL_SIZE);

      if (x >= 0 && x < CANVAS_SIZE && y >= 0 && y < CANVAS_SIZE) {
        return { x, y };
      }
      return null;
    },
    [scale, offset]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isDragging) {
        setOffset({
          x: offset.x + (e.clientX - dragStart.x),
          y: offset.y + (e.clientY - dragStart.y),
        });
        setDragStart({ x: e.clientX, y: e.clientY });
      } else {
        const coords = getPixelCoords(e);
        setHoveredPixel(coords);
      }
    },
    [isDragging, dragStart, offset, getPixelCoords]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (e.button === 1 || e.button === 2) {
        // Middle or right click - start dragging
        setIsDragging(true);
        setDragStart({ x: e.clientX, y: e.clientY });
      }
    },
    []
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isDragging) {
        setIsDragging(false);
      } else if (e.button === 0) {
        // Left click - select pixel
        const coords = getPixelCoords(e);
        onPixelSelect(coords);
      }
    },
    [isDragging, getPixelCoords, onPixelSelect]
  );

  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setScale((s) => Math.min(Math.max(s * delta, 0.5), 5));
  }, []);

  return (
    <div ref={containerRef} className="bg-gray-900 rounded-lg p-2 overflow-hidden">
      <div className="flex justify-between items-center mb-2 px-2">
        <span className="text-sm text-gray-400">
          {hoveredPixel ? `(${hoveredPixel.x}, ${hoveredPixel.y})` : 'Hover over canvas'}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setScale((s) => Math.min(s * 1.2, 5))}
            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
          >
            +
          </button>
          <button
            onClick={() => setScale((s) => Math.max(s * 0.8, 0.5))}
            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
          >
            -
          </button>
          <button
            onClick={() => {
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-sm"
          >
            Reset
          </button>
        </div>
      </div>
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE * PIXEL_SIZE}
        height={CANVAS_SIZE * PIXEL_SIZE}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setHoveredPixel(null);
          setIsDragging(false);
        }}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className="cursor-crosshair border border-gray-700"
        style={{
          width: CANVAS_SIZE * PIXEL_SIZE,
          height: CANVAS_SIZE * PIXEL_SIZE,
        }}
      />
    </div>
  );
}
