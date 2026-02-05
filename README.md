# Bandit King (MVP)

Web-based real-time turn-based multiplayer prototype (2–4 player FFA).

Win condition (MVP): reach `popularity >= 250`, then submit `EXPAND -> KAIFENG` to win.

## Prereqs

- Node.js 20+
- npm 9+

## Setup

```bash
npm install
```

### Environment

Server (optional):

```bash
cp apps/server/.env.example apps/server/.env
```

Web (optional):

```bash
cp apps/web/.env.example apps/web/.env
```

## Run (dev)

```bash
npm run dev
```

- Web: http://localhost:5173
- Server: http://localhost:3001/health

## How to test multiplayer

- Open 2–4 browser tabs.
- Create a room in one tab, then join using the room code in the other tabs.
- Everyone clicks **Ready**.
- Host clicks **Start**.
- Each player submits one action per turn; turn auto-resolves after 30s if someone doesn’t submit.
