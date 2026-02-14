const { WebSocketServer } = require('ws');
const http = require('http');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

const PORT = 3000;
const CANVAS_SIZE = 400;
const COOLDOWN_MS = 5000;

// Canvas state - 1 byte per pixel (color index 0-31), initialized to white (31)
const canvas = new Uint8Array(CANVAS_SIZE * CANVAS_SIZE).fill(31);
const clients = new Set();
const cooldowns = new Map(); // odanUserId -> last placement timestamp
const pixelInfo = new Map(); // "x,y" -> { userId, username, timestamp }

let onlineCount = 0;

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    // API endpoints
    if (req.url === '/api/canvas' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end(Buffer.from(canvas));
      return;
    }

    if (req.url === '/api/stats' && req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ online: onlineCount, totalPixels: CANVAS_SIZE * CANVAS_SIZE }));
      return;
    }

    handle(req, res);
  });

  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    const userId = Math.random().toString(36).substring(2, 15);
    const username = `anon_${userId.substring(0, 6)}`;

    clients.add(ws);
    onlineCount = clients.size;

    // Send initial state
    ws.send(JSON.stringify({
      type: 'init',
      canvas: Array.from(canvas),
      online: onlineCount,
      userId,
      username
    }));

    // Broadcast online count
    broadcast({ type: 'online', count: onlineCount });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data);

        if (msg.type === 'place') {
          const { x, y, color } = msg;

          // Validate
          if (x < 0 || x >= CANVAS_SIZE || y < 0 || y >= CANVAS_SIZE) return;
          if (color < 0 || color > 31) return;

          // Check cooldown
          const lastPlace = cooldowns.get(userId) || 0;
          const now = Date.now();
          if (now - lastPlace < COOLDOWN_MS) {
            ws.send(JSON.stringify({
              type: 'error',
              message: 'Cooldown active',
              remaining: COOLDOWN_MS - (now - lastPlace)
            }));
            return;
          }

          // Place pixel
          const idx = y * CANVAS_SIZE + x;
          canvas[idx] = color;
          cooldowns.set(userId, now);
          pixelInfo.set(`${x},${y}`, { userId, username, timestamp: now });

          // Broadcast to all
          broadcast({
            type: 'pixel',
            x, y, color,
            username,
            timestamp: now
          });

          // Send cooldown confirmation
          ws.send(JSON.stringify({ type: 'cooldown', ms: COOLDOWN_MS }));
        }

        if (msg.type === 'get_pixel') {
          const { x, y } = msg;
          const info = pixelInfo.get(`${x},${y}`);
          ws.send(JSON.stringify({
            type: 'pixel_info',
            x, y,
            color: canvas[y * CANVAS_SIZE + x],
            ...info
          }));
        }
      } catch (e) {
        console.error('WS error:', e);
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      onlineCount = clients.size;
      broadcast({ type: 'online', count: onlineCount });
    });
  });

  function broadcast(data) {
    const msg = JSON.stringify(data);
    clients.forEach(client => {
      if (client.readyState === 1) {
        client.send(msg);
      }
    });
  }

  server.listen(PORT, () => {
    console.log(`> Ready on http://localhost:${PORT}`);
  });
});
