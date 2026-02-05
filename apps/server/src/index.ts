import express from 'express';
import cors from 'cors';
import { createServer } from 'node:http';
import path from 'node:path';
import { Server } from 'socket.io';
import { z } from 'zod';
import { nanoid } from 'nanoid';

import type {
  ClientToServerEvents,
  GameEvent,
  GameState,
  RoomCode,
  RoomSnapshot,
  ServerToClientEvents,
  ScenarioId,
  StrategyAction
} from '@bk/shared';
import {
  createInitialGameState,
  createInitialPlayerState,
  createInitialProvincesFromCities,
  DEFAULT_SCENARIO_ID,
  buildAdjacencyMap,
  getScenario,
  loadAdjacencyFromCsvFile,
  loadCitiesFromCsvFile,
  loadScenario1HeroLocationsFromCsvFile,
  PROVINCE_IDS,
  SCENARIO_IDS,
  resolveStrategyTurn,
  TURN_DURATION_MS
} from '@bk/shared';

type ClientId = string;

type RoomPlayer = {
  playerId: ClientId;
  name: string;
  ready: boolean;
  connected: boolean;
  socketId?: string;
  heroId?: string;
};

type Room = {
  roomCode: RoomCode;
  hostPlayerId: ClientId;
  phase: 'lobby' | 'in_game' | 'ended';
  scenarioId: ScenarioId;
  players: Map<ClientId, RoomPlayer>;
  game?: {
    state: GameState;
    submitted: Record<ClientId, StrategyAction | undefined>;
    timer?: NodeJS.Timeout;
    lastEvents: GameEvent[];
  };
};

const env = z
  .object({
    PORT: z.coerce.number().default(3001),
    CLIENT_ORIGIN: z.string().default('http://localhost:5173')
  })
  .parse(process.env);

const allowedOrigins = new Set(
  env.CLIENT_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
// Common local dev origins.
allowedOrigins.add('http://localhost:5173');
allowedOrigins.add('http://127.0.0.1:5173');

const app = express();
app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error(`Origin not allowed: ${origin}`));
    },
    credentials: true
  })
);
app.get('/health', (_req, res) => res.json({ ok: true }));

const httpServer = createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedOrigins.has(origin)) return cb(null, true);
      return cb(new Error(`Origin not allowed: ${origin}`));
    },
    credentials: true
  }
});

const roomsByCode = new Map<RoomCode, Room>();
const roomCodeByClientId = new Map<ClientId, RoomCode>();

const dataRoot = path.resolve(process.cwd(), '..', 'web', 'public');
const citiesCsvPath = path.join(dataRoot, 'cities.csv');
const adjacencyCsvPath = path.join(dataRoot, 'adjecency.csv');
const scenario1LocationsCsvPath = path.join(dataRoot, 's1locations.csv');

const [citiesRows, adjacencyRows, scenario1HeroLocations] = await Promise.all([
  loadCitiesFromCsvFile(citiesCsvPath),
  loadAdjacencyFromCsvFile(adjacencyCsvPath),
  loadScenario1HeroLocationsFromCsvFile(scenario1LocationsCsvPath)
]);

const adjacencyMap = buildAdjacencyMap(adjacencyRows);

function makeRoomCode(): RoomCode {
  // Short readable code.
  return nanoid(6).toUpperCase();
}

function getRoomSnapshot(room: Room): RoomSnapshot {
  const players = [...room.players.values()].map((p) => ({
    id: p.playerId,
    name: p.name,
    ready: p.ready,
    connected: p.connected,
    isHost: p.playerId === room.hostPlayerId,
    heroId: p.heroId
  }));

  return {
    roomCode: room.roomCode,
    phase: room.phase,
    scenarioId: room.scenarioId,
    players,
    inGameTurnNumber: room.game?.state.turnNumber,
    timerEndsAtMs: room.game?.state.timerEndsAtMs
  };
}

function broadcastRoom(room: Room) {
  const snapshot = getRoomSnapshot(room);
  io.to(room.roomCode).emit('roomUpdated', snapshot);
}

function clearRoomTimer(room: Room) {
  if (room.game?.timer) {
    clearTimeout(room.game.timer);
    room.game.timer = undefined;
  }
}

function scheduleTurnTimeout(room: Room) {
  clearRoomTimer(room);
  if (!room.game || room.phase !== 'in_game') return;

  const delay = Math.max(0, room.game.state.timerEndsAtMs - Date.now());
  room.game.timer = setTimeout(() => {
    resolveTurnNow(room);
  }, delay);
}

function resolveTurnNow(room: Room) {
  if (!room.game || room.phase !== 'in_game') return;

  const nowMs = Date.now();
  const { state, submitted } = room.game;

  const res = resolveStrategyTurn({ state, submitted, nowMs, adjacency: adjacencyMap });
  room.game.submitted = {};
  room.game.lastEvents = res.events;

  io.to(room.roomCode).emit('gameUpdated', { state: res.state, events: res.events });
  broadcastRoom(room);

  if (res.state.kaifengDefeatedBy) {
    room.phase = 'ended';
    clearRoomTimer(room);
    broadcastRoom(room);
    return;
  }

  scheduleTurnTimeout(room);
}

function allActivePlayersSubmitted(room: Room): boolean {
  if (!room.game) return false;

  for (const player of room.players.values()) {
    // Everyone in room is active in MVP.
    if (!room.game.submitted[player.playerId]) return false;
  }
  return true;
}

const CreateRoomPayload = z.object({ name: z.string().min(1).max(24) });
const JoinRoomPayload = z.object({ roomCode: z.string().min(4).max(12), name: z.string().min(1).max(24) });
const SubmitActionPayload = z.object({
  action: z.object({
    type: z.enum(['REST', 'DEVELOP', 'HUNT', 'EXPAND']),
    targetProvinceId: z.enum(PROVINCE_IDS as [string, ...string[]]).optional()
  })
});

io.on('connection', (socket) => {
  console.log(`[server] socket connected id=${socket.id} origin=${socket.handshake.headers.origin ?? 'n/a'}`);
  // ClientId is stored on the client and sent every connection.
  const clientId = z.string().min(6).max(64).catch(nanoid(10)).parse(socket.handshake.auth?.clientId);

  function currentRoom(): Room | undefined {
    const code = roomCodeByClientId.get(clientId);
    if (!code) return undefined;
    return roomsByCode.get(code);
  }

  socket.on('createRoom', (payload, cb) => {
    const parsed = CreateRoomPayload.safeParse(payload);
    if (!parsed.success) {
      socket.emit('errorMessage', '요청이 올바르지 않습니다.');
      return cb({ ok: false, message: '요청이 올바르지 않습니다.' });
    }

    const roomCode = makeRoomCode();

    const room: Room = {
      roomCode,
      hostPlayerId: clientId,
      phase: 'lobby',
      scenarioId: DEFAULT_SCENARIO_ID,
      players: new Map<ClientId, RoomPlayer>()
    };

    const player: RoomPlayer = {
      playerId: clientId,
      name: parsed.data.name,
      ready: false,
      connected: true,
      socketId: socket.id
    };

    room.players.set(clientId, player);
    roomsByCode.set(roomCode, room);
    roomCodeByClientId.set(clientId, roomCode);

    socket.join(roomCode);
    broadcastRoom(room);
    cb({ ok: true, roomCode });
  });

  socket.on('joinRoom', (payload, cb) => {
    const parsed = JoinRoomPayload.safeParse(payload);
    if (!parsed.success) return cb({ ok: false, message: '요청이 올바르지 않습니다.' });

    const roomCode = parsed.data.roomCode.toUpperCase();
    const room = roomsByCode.get(roomCode);
    if (!room) return cb({ ok: false, message: '방을 찾을 수 없어요.' });

    if (room.players.size >= 4 && !room.players.has(clientId)) return cb({ ok: false, message: '방이 가득 찼어요.' });

    const existing = room.players.get(clientId);
    if (existing) {
      existing.connected = true;
      existing.socketId = socket.id;
      if (parsed.data.name) existing.name = parsed.data.name;
    } else {
      room.players.set(clientId, {
        playerId: clientId,
        name: parsed.data.name,
        ready: false,
        connected: true,
        socketId: socket.id
      });
    }

    roomCodeByClientId.set(clientId, roomCode);
    socket.join(roomCode);

    broadcastRoom(room);
    cb({ ok: true });

    // If in game, sync game state immediately.
    if (room.game) {
      socket.emit('gameUpdated', { state: room.game.state, events: room.game.lastEvents ?? [] });
    }
  });

  socket.on('leaveRoom', (cb) => {
    const room = currentRoom();
    if (!room) {
      cb?.();
      return;
    }

    socket.leave(room.roomCode);
    roomCodeByClientId.delete(clientId);

    const player = room.players.get(clientId);
    if (player) {
      player.connected = false;
      player.socketId = undefined;
      player.ready = false;
    }

    // If host left in lobby, dissolve room.
    if (room.hostPlayerId === clientId && room.phase === 'lobby') {
      roomsByCode.delete(room.roomCode);
      cb?.();
      return;
    }

    broadcastRoom(room);
    cb?.();
  });

  socket.on('toggleReady', () => {
    const room = currentRoom();
    if (!room || room.phase !== 'lobby') return;

    const player = room.players.get(clientId);
    if (!player) return;

    player.ready = !player.ready;
    broadcastRoom(room);
  });

  socket.on('setScenario', (payload, cb) => {
    const room = currentRoom();
    if (!room || room.phase !== 'lobby') return cb?.({ ok: false, message: '게임 시작 전만 변경할 수 있어요.' });
    if (room.hostPlayerId !== clientId) return cb?.({ ok: false, message: '방장만 변경할 수 있어요.' });

    const parsed = z.object({ scenarioId: z.enum(SCENARIO_IDS as [string, ...string[]]) }).safeParse(payload);
    if (!parsed.success) return cb?.({ ok: false, message: '요청이 올바르지 않습니다.' });

    room.scenarioId = parsed.data.scenarioId as ScenarioId;
    for (const player of room.players.values()) {
      player.heroId = undefined;
    }
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('selectHero', (payload, cb) => {
    const room = currentRoom();
    if (!room || room.phase !== 'lobby') return cb?.({ ok: false, message: '게임 시작 전만 선택할 수 있어요.' });

    const parsed = z.object({ heroId: z.string().min(1) }).safeParse(payload);
    if (!parsed.success) return cb?.({ ok: false, message: '요청이 올바르지 않습니다.' });

    const player = room.players.get(clientId);
    if (!player) return cb?.({ ok: false, message: '플레이어를 찾지 못했어요.' });

    const scenario = getScenario(room.scenarioId);
    const faction = scenario.factions.find((f) => f.id === parsed.data.heroId);
    if (!faction || !faction.playable) return cb?.({ ok: false, message: '플레이 가능한 영웅이 아니에요.' });

    const alreadyTaken = [...room.players.values()].some((p) => p.heroId === parsed.data.heroId && p.playerId !== clientId);
    if (alreadyTaken) return cb?.({ ok: false, message: '이미 선택된 영웅이에요.' });

    player.heroId = parsed.data.heroId;
    broadcastRoom(room);
    cb?.({ ok: true });
  });

  socket.on('startGame', () => {
    const room = currentRoom();
    if (!room || room.phase !== 'lobby') return;
    if (room.hostPlayerId !== clientId) {
      socket.emit('errorMessage', '방장만 게임을 시작할 수 있어요.');
      return;
    }

    if (room.players.size < 2) {
      socket.emit('errorMessage', '최소 2명이 필요해요.');
      return;
    }

    const allReady = [...room.players.values()].every((p) => p.ready);
    if (!allReady) {
      socket.emit('errorMessage', '아직 준비하지 않은 플레이어가 있어요.');
      return;
    }

    const scenario = getScenario(room.scenarioId);
    const startingProvinceByPlayerId: Record<ClientId, (typeof PROVINCE_IDS)[number]> = {};
    const takenHeroes = new Set<string>();
    const takenProvinces = new Set<string>();

    for (const player of room.players.values()) {
      if (!player.heroId) {
        socket.emit('errorMessage', '모든 플레이어가 영웅을 선택해야 해요.');
        return;
      }

      if (takenHeroes.has(player.heroId)) {
        socket.emit('errorMessage', '중복된 영웅 선택이 있습니다.');
        return;
      }

      const faction = scenario.factions.find((f) => f.id === player.heroId);
      if (!faction || !faction.playable) {
        socket.emit('errorMessage', '플레이 가능한 영웅만 선택할 수 있어요.');
        return;
      }

      takenHeroes.add(player.heroId);

      let provinceNumber: number | undefined;
      if (room.scenarioId === 'SCENARIO_1101') {
        provinceNumber = scenario1HeroLocations[faction.nameKo];
      }

      if (!provinceNumber) {
        provinceNumber = faction.provinceNumbers?.[0];
      }

      if (!provinceNumber) {
        socket.emit('errorMessage', `${faction.nameKo}의 시작 위치를 찾지 못했어요.`);
        return;
      }

      const provinceId = `P${String(provinceNumber).padStart(2, '0')}` as (typeof PROVINCE_IDS)[number];
      if (!PROVINCE_IDS.includes(provinceId)) {
        socket.emit('errorMessage', `${faction.nameKo}의 시작 위치가 유효하지 않아요.`);
        return;
      }

      if (takenProvinces.has(provinceId)) {
        socket.emit('errorMessage', '시작 위치가 겹치는 영웅이 있어요.');
        return;
      }

      takenProvinces.add(provinceId);
      startingProvinceByPlayerId[player.playerId] = provinceId;
    }

    room.phase = 'in_game';

    const nowMs = Date.now();
    const players = [...room.players.values()].map((p) => {
      const faction = scenario.factions.find((f) => f.id === p.heroId);
      const playerState = createInitialPlayerState(p.playerId, p.name);
      if (faction) {
        playerState.heroId = faction.id;
        playerState.heroNameKo = faction.nameKo;
      }
      return playerState;
    });
    const provinces = createInitialProvincesFromCities(citiesRows);
    const state = createInitialGameState(players, nowMs, { provinces, startingProvinceByPlayerId });

    room.game = {
      state,
      submitted: {},
      lastEvents: [{ type: 'TURN_STARTED', turnNumber: state.turnNumber, timerEndsAtMs: state.timerEndsAtMs }]
    };

    io.to(room.roomCode).emit('gameUpdated', { state, events: room.game.lastEvents });
    broadcastRoom(room);
    scheduleTurnTimeout(room);
  });

  socket.on('submitStrategyAction', (payload, cb) => {
    const room = currentRoom();
    if (!room || room.phase !== 'in_game' || !room.game) return cb({ ok: false, message: '게임 진행 중인 방이 아니에요.' });

    const parsed = SubmitActionPayload.safeParse(payload);
    if (!parsed.success) return cb({ ok: false, message: '요청이 올바르지 않습니다.' });

    const action = parsed.data.action as StrategyAction;
    room.game.submitted[clientId] = action;
    io.to(room.roomCode).emit('gameUpdated', {
      state: room.game.state,
      events: [{ type: 'ACTION_SUBMITTED', playerId: clientId, action }]
    });

    if (allActivePlayersSubmitted(room)) {
      resolveTurnNow(room);
    }

    cb({ ok: true });
  });

  socket.on('disconnect', () => {
    console.log(`[server] socket disconnected id=${socket.id} clientId=${clientId}`);
    const room = currentRoom();
    if (!room) return;

    const player = room.players.get(clientId);
    if (player) {
      player.connected = false;
      player.socketId = undefined;
      player.ready = false;
    }

    broadcastRoom(room);
  });
});

httpServer.listen(env.PORT, () => {
  console.log(`[server] listening on http://localhost:${env.PORT} (turn=${TURN_DURATION_MS}ms)`);
});
