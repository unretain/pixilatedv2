# r/place Clone — Complete Design Plan & God Prompt

## 🎯 Project Overview

Recreate Reddit's r/place: a massive shared pixel canvas where users can place one colored pixel at a time with a cooldown timer. The result is an emergent, collaborative (and competitive) pixel art battlefield.

---

## 🏗️ Architecture

### Stack Recommendation
- **Frontend:** React (Next.js or Vite) + HTML Canvas API (not DOM elements — Canvas is mandatory for performance at scale)
- **Backend:** Node.js with Express or Fastify
- **Real-time:** WebSockets via Socket.IO or native WS — every pixel placement broadcasts instantly to all connected clients
- **Database:** Redis (primary, for speed) + PostgreSQL (persistence, user data, history)
- **Auth:** OAuth (Discord, Google, Reddit) — anonymous users can spectate but not place
- **Hosting:** VPS or cloud (AWS/GCP) with CDN for static assets, load balancer for WebSocket connections
- **Storage:** S3-compatible bucket for canvas snapshots/timelapse frames

### Core Data Model

```
Canvas:
  - width: 1000 (or 2000 for large scale)
  - height: 1000
  - pixels: Redis bitmap or hash — key: "pixel:{x}:{y}" → value: color_index (0-31)
  - Alternatively: single binary buffer (1 byte per pixel = 1MB for 1000x1000)

Pixel Placement Event:
  - x: int
  - y: int
  - color: int (palette index)
  - user_id: string
  - timestamp: unix ms

User:
  - id: string
  - username: string
  - auth_provider: string
  - last_placement: unix ms
  - total_pixels_placed: int
  - cooldown_seconds: int (default 5, can vary)
```

---

## 🎨 Color Palette

Use a curated 32-color palette (similar to r/place 2022 expansion):

```
Row 1: #BE0039, #FF4500, #FFA800, #FFD635, #00A368, #00CC78, #7EED56, #00756F
Row 2: #009EAA, #2450A4, #3690EA, #51E9F4, #493AC1, #6A5CFF, #811E9F, #B44AC0
Row 3: #FF3881, #FF99AA, #6D001A, #000000, #898D90, #D4D7D9, #FFFFFF, #FFF8B8
Row 4: #94B3FF, #E4ABFF, #DE107F, #FF6250, #00CCC0, #6D482F, #515252, #FFB470
```

Display as a horizontal strip or 4×8 grid at the bottom of the screen. Selected color gets a white ring + scale-up animation.

---

## 🖥️ Frontend Design — UI/UX Specification

### Layout (Fullscreen App)

```
┌──────────────────────────────────────────────────┐
│ [Logo]  r/place Clone    [👤 User] [🔍] [⏱️ 0:03] │  ← Top bar (48px, semi-transparent dark)
├──────────────────────────────────────────────────┤
│                                                  │
│                                                  │
│              INFINITE PAN/ZOOM CANVAS            │
│              (HTML5 Canvas element)              │
│                                                  │
│                                                  │
│                                    [+][-][🏠]    │  ← Zoom controls (bottom-right, floating)
├──────────────────────────────────────────────────┤
│  🎨 [palette row of 32 colors]    [Place Pixel]  │  ← Bottom bar (64px, glassmorphism)
└──────────────────────────────────────────────────┘
```

### Canvas Interaction

1. **Pan:** Click + drag (cursor: grab → grabbing), or two-finger drag on mobile
2. **Zoom:** Scroll wheel / pinch-to-zoom. Levels: 1x → 4x → 10x → 20x → 40x. At 40x, individual pixels are ~40px on screen with visible grid lines
3. **Pixel Selection:** Click on canvas at any zoom ≥ 4x to select a pixel. A white animated border highlights the selected pixel. Info tooltip shows: `(x, y) — placed by @username — 3 min ago`
4. **Pixel Placement:** Select color → click pixel → confirm via "Place Pixel" button (or double-click for speed). Canvas updates instantly (optimistic UI), rolls back if server rejects
5. **Coordinate Display:** Show `(x, y)` at cursor position in the top bar or a small floating label near cursor

### Visual Design Language

- **Background:** Dark charcoal (#1a1a2e) behind canvas
- **UI Chrome:** Glassmorphism — frosted glass panels with `backdrop-filter: blur(12px)`, subtle white border (1px, 10% opacity), dark fill (rgba(0,0,0,0.6))
- **Canvas Border:** Subtle outer glow / drop shadow to lift it off the background
- **Grid Lines:** Appear at zoom ≥ 10x. 1px lines at 8% white opacity. At 20x+, every 10th line slightly brighter
- **Animations:**
  - Pixel placement: brief radial pulse/ripple from the placed pixel
  - Cooldown timer: circular countdown ring around the "Place" button
  - Color selection: spring animation scale-up
  - Toast notifications: slide in from top-right, auto-dismiss
- **Typography:** Inter or SF Pro. Monospace (JetBrains Mono) for coordinates
- **Cursor:** Custom crosshair cursor when hovering canvas at placeable zoom levels

### Cooldown Timer UI

- Circular progress ring wrapping the "Place Pixel" button
- Countdown text in center: `0:05`, `0:04`... 
- Button grayed out + disabled during cooldown
- Satisfying "ready" animation when timer hits 0 (subtle pulse + color restore)

### Mobile Responsiveness

- Bottom palette becomes a scrollable horizontal strip
- Zoom controls move to floating buttons
- Tap to select pixel, tap again to place (with confirmation toast)
- Pinch-to-zoom + drag to pan
- Palette slides up as a bottom sheet when tapping "color" button

---

## ⚡ Real-Time System Design

### WebSocket Events

```
Client → Server:
  "place_pixel"  { x, y, color, token }
  "subscribe_region" { x1, y1, x2, y2 }  // only receive updates for visible area
  "get_pixel_info" { x, y }

Server → Client:
  "pixel_update"  { x, y, color, username, timestamp }
  "batch_update"  [ {x,y,color}, ... ]  // batched every 100ms for performance
  "cooldown_set"  { seconds }
  "error"         { code, message }
  "canvas_snapshot" { binary_data }  // full canvas state on connect
```

### Performance Strategy

- **Initial Load:** Client requests full canvas as a compressed binary blob (gzip'd). ~100KB for 1000×1000 with 32 colors (5 bits per pixel)
- **Delta Updates:** After initial load, only pixel diffs stream via WebSocket
- **Batching:** Server batches pixel updates every 50-100ms and sends as a single array
- **Region Subscription:** Clients only subscribe to updates in their visible viewport (± buffer). Reduces bandwidth dramatically
- **Canvas Rendering:** Use OffscreenCanvas + Web Workers to decode and render updates without blocking the main thread
- **Texture Atlas:** Render the canvas as a WebGL texture for butter-smooth zoom/pan (fallback: 2D canvas with `imageSmoothingEnabled: false`)

### Server-Side Rate Limiting

- Per-user cooldown enforced server-side (Redis TTL key: `cooldown:{user_id}`)
- IP-based rate limiting as secondary protection
- Reject placements that violate cooldown with error event
- Anti-bot: optional CAPTCHA after suspicious rapid placements

---

## 🗄️ Backend API Endpoints

```
GET    /api/canvas              → Returns full canvas binary snapshot
GET    /api/canvas/pixel?x=&y=  → Returns pixel info (color, placer, timestamp)
POST   /api/canvas/place        → Place pixel { x, y, color } (auth required)
GET    /api/canvas/history?x=&y= → Pixel placement history for a coordinate
GET    /api/canvas/heatmap      → Activity heatmap data (last hour)
GET    /api/user/me             → Current user info + cooldown status
GET    /api/stats               → Online users, total pixels placed, etc.
WS     /ws                      → WebSocket connection for real-time updates
```

---

## 🌟 Feature Roadmap

### MVP (v1)
- [ ] 1000×1000 canvas with 32 colors
- [ ] Pan, zoom, place pixels
- [ ] 5-second cooldown per user
- [ ] OAuth login (Google/Discord)
- [ ] Real-time updates via WebSocket
- [ ] Pixel info on hover/click (who placed, when)
- [ ] Mobile-responsive layout

### v2 — Community Features
- [ ] **Timelapse:** Record canvas snapshots every 30s, generate timelapse video (FFmpeg server-side)
- [ ] **Templates/Overlays:** Users can upload a reference image that overlays semi-transparently on the canvas (client-side only) to coordinate art
- [ ] **Faction System:** Users join groups/teams with shared goals, faction leaderboards
- [ ] **Chat:** Global chat sidebar + coordinate-linked chat (click pixel → see messages about that area)
- [ ] **Activity Heatmap:** Toggle view showing placement density as a heat overlay
- [ ] **Minimap:** Small overview of the full canvas in the corner with viewport rectangle

### v3 — Advanced
- [ ] **Canvas Expansion Events:** Periodically expand canvas size (e.g., 1000→2000) as a live event
- [ ] **Special Pixels:** Limited-time power-ups (gold pixels that cost 5x cooldown but can't be overwritten for 10 min)
- [ ] **Pixel Art Contests:** Designated zones for competitive art battles
- [ ] **API Access:** Public API for bots (with strict rate limits) — community scripting is part of the culture
- [ ] **Moderation Tools:** Admin panel to ban users, revert pixel vandalism, freeze regions

---

## 🎭 Design Tokens

```css
/* Colors */
--bg-primary: #0e0e1a;
--bg-surface: rgba(255, 255, 255, 0.05);
--bg-glass: rgba(15, 15, 30, 0.7);
--border-glass: rgba(255, 255, 255, 0.1);
--text-primary: #f0f0f0;
--text-secondary: #8888aa;
--accent: #6a5cff;
--accent-glow: rgba(106, 92, 255, 0.3);
--success: #00cc78;
--warning: #ffa800;
--error: #ff4500;

/* Spacing */
--space-xs: 4px;
--space-sm: 8px;
--space-md: 16px;
--space-lg: 24px;
--space-xl: 32px;

/* Radius */
--radius-sm: 6px;
--radius-md: 12px;
--radius-lg: 16px;
--radius-full: 9999px;

/* Shadows */
--shadow-glass: 0 4px 30px rgba(0, 0, 0, 0.3);
--shadow-glow: 0 0 20px var(--accent-glow);

/* Transitions */
--transition-fast: 150ms ease;
--transition-normal: 250ms ease;
--transition-spring: 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
```

---

## 📐 Canvas Rendering — Technical Deep Dive

### Rendering Pipeline

```
1. Full canvas state stored as Uint8Array (1 byte per pixel, palette index)
2. On render:
   a. Create ImageData from palette lookup (index → RGBA)
   b. Put ImageData on offscreen canvas (1:1 pixel ratio)
   c. Draw offscreen canvas onto visible canvas with transform matrix
   d. Apply zoom via ctx.setTransform(scale, 0, 0, scale, panX, panY)
   e. imageSmoothingEnabled = false (crisp pixels!)
3. On pixel update (from WS):
   a. Update Uint8Array at index
   b. Update only the changed pixel on offscreen canvas
   c. Request animation frame → redraw visible canvas
4. Grid overlay:
   a. Separate canvas layer on top
   b. Only draw grid lines within viewport at zoom ≥ 10x
   c. Recalculate on pan/zoom
```

### Zoom Levels Behavior

| Zoom  | Grid | Pixel Size | Interaction        |
|-------|------|------------|--------------------|
| 1x    | None | 1px        | Overview only      |
| 4x    | None | 4px        | Can select pixels  |
| 10x   | Thin | 10px       | Comfortable placing |
| 20x   | Med  | 20px       | Detailed work      |
| 40x   | Bold | 40px       | Precision mode     |

---

## 🔒 Security Considerations

- **Auth tokens** via HTTP-only cookies (not localStorage)
- **WebSocket auth** via ticket system: REST endpoint issues a one-time WS ticket, WS connection validates on handshake
- **Rate limiting** at both HTTP and WS layers
- **Input validation** on all pixel placements (bounds checking, valid color index)
- **CORS** restricted to your domains
- **Canvas state** is the source of truth on the server; client rendering is purely visual

---

## 📊 Observability

- **Metrics:** Total pixels/sec, active WebSocket connections, placement latency p50/p95/p99
- **Logging:** Structured JSON logs for all placements (for timelapse + moderation)
- **Alerts:** Spike in placements (bot detection), WebSocket connection count thresholds
- **Dashboard:** Real-time Grafana board showing canvas activity, user counts, server health

---

## 🚀 Deployment Checklist

1. Redis cluster for canvas state (with persistence: RDB snapshots every 60s)
2. PostgreSQL for user accounts + placement history
3. Node.js backend with PM2 or containerized (Docker + Kubernetes for scale)
4. Nginx reverse proxy with WebSocket upgrade support
5. CDN (Cloudflare) for frontend static assets
6. S3 bucket for timelapse snapshots
7. SSL/TLS everywhere
8. Load testing with k6 or Artillery (target: 10K concurrent WS connections)

---

*This plan covers everything from pixel-level rendering to production deployment. Build the MVP first — canvas + colors + cooldown + real-time sync. Everything else layers on top.*
