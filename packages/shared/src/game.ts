import type { GameEvent, GameState, PlayerId, PlayerState, StrategyAction } from './types.js';
import type { ProvinceId, ProvinceState } from './types.js';
import type { AdjacencyMap } from './adjacency.js';
import { createInitialProvinces, KAIFENG_PROVINCE_ID, PROVINCES, STARTING_PROVINCES } from './map.js';
import { mulberry32 } from './rng.js';

export const TURN_DURATION_MS = 600_000;

export function createInitialPlayerState(id: PlayerId, name: string): PlayerState {
  return {
    id,
    name,
    gold: 30,
    food: 30,
    popularity: 0,
    support: 40
  };
}

export function createInitialGameState(
  players: PlayerState[],
  nowMs: number,
  options?: { provinces?: Record<ProvinceId, ProvinceState>; startingProvinceByPlayerId?: Record<PlayerId, ProvinceId> }
): GameState {
  const timerEndsAtMs = nowMs + TURN_DURATION_MS;
  const playerMap: Record<PlayerId, PlayerState> = {};
  for (const p of players) playerMap[p.id] = p;

  const provinces = options?.provinces ?? createInitialProvinces();

  if (options?.startingProvinceByPlayerId && Object.keys(options.startingProvinceByPlayerId).length > 0) {
    for (const [playerId, provinceId] of Object.entries(options.startingProvinceByPlayerId)) {
      const province = provinces[provinceId as ProvinceId];
      if (!province || province.ownerId) continue;
      province.ownerId = playerId as PlayerId;
    }
  } else {
    // Assign one starting province per player (up to 4 players).
    const sortedPlayers = [...players].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < sortedPlayers.length; i++) {
      const start = STARTING_PROVINCES[i];
      if (!start) break;
      provinces[start].ownerId = sortedPlayers[i].id;
    }
  }

  return {
    turnNumber: 1,
    phase: 'strategy',
    timerEndsAtMs,
    players: playerMap,
    provinces
  };
}

function pickWinnerDeterministic(params: { seed: number; playerIds: PlayerId[] }): PlayerId {
  const rng = mulberry32(params.seed);
  const idx = Math.floor(rng() * params.playerIds.length);
  return params.playerIds[idx] ?? params.playerIds[0];
}

export function resolveStrategyTurn(params: {
  state: GameState;
  submitted: Record<PlayerId, StrategyAction | undefined>;
  nowMs: number;
  adjacency?: AdjacencyMap;
}): { state: GameState; events: GameEvent[] } {
  const { state, submitted, nowMs, adjacency } = params;
  const events: GameEvent[] = [];

  const playerIds = Object.keys(state.players).sort();

  // Collect expand intents first (so we can resolve simultaneous claims).
  const expandClaims = Object.fromEntries(PROVINCES.map((p) => [p.id, [] as PlayerId[]])) as Record<
    ProvinceId,
    PlayerId[]
  >;

  for (const playerId of playerIds) {
    const player = state.players[playerId];
    if (!player || player.eliminated) continue;

    const action = submitted[playerId] ?? ({ type: 'REST' } satisfies StrategyAction);

    // Base upkeep (tiny) to keep resource pressure.
    const upkeepFood = 2;
    player.food = Math.max(0, player.food - upkeepFood);
    events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta: { food: -upkeepFood } });

    switch (action.type) {
      case 'REST': {
        // Stabilize: small support + gold.
        const delta = { support: +1, gold: +1 } as const;
        player.support += delta.support;
        player.gold += delta.gold;
        events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta });
        break;
      }
      case 'DEVELOP': {
        // Spend gold to build support and a bit of popularity.
        const cost = 3;
        if (player.gold >= cost) {
          player.gold -= cost;
          player.support += 3;
          player.popularity += 2;
          events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta: { gold: -cost, support: +3, popularity: +2 } });
        } else {
          // Not enough gold -> fallback rest.
          player.support += 1;
          events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta: { support: +1 } });
        }
        break;
      }
      case 'HUNT': {
        // Convert time into food. (No winter logic in MVP.)
        const gain = 6;
        player.food += gain;
        events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta: { food: +gain } });
        break;
      }
      case 'EXPAND': {
        const target = action.targetProvinceId ?? STARTING_PROVINCES[0];

        if (adjacency && !isAdjacentToOwned({ playerId, target, state, adjacency })) {
          break;
        }

        // Expansion consumes resources.
        const costGold = 5;
        const costFood = 5;
        if (player.gold >= costGold && player.food >= costFood) {
          player.gold -= costGold;
          player.food -= costFood;
          events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId, delta: { gold: -costGold, food: -costFood } });

          // Register claim; resolved after all players processed.
          expandClaims[target].push(playerId);
        } else {
          // Can't expand, do nothing.
        }
        break;
      }
      default: {
        const exhaustive: never = action.type;
        throw new Error(`Unhandled action type: ${exhaustive}`);
      }
    }
  }

  // Advance turn if no winner.
  if (!state.kaifengDefeatedBy) {
    // Resolve EXPAND claims simultaneously.
    const provinceIds = Object.keys(state.provinces) as ProvinceId[];
    for (const provinceId of provinceIds) {
      const claimants = expandClaims[provinceId];
      if (!claimants || claimants.length === 0) continue;

      if (provinceId === KAIFENG_PROVINCE_ID) {
        // Need decree (popularity >= 250) to defeat Kaifeng.
        const eligible = claimants.filter((pid) => state.players[pid]?.popularity >= 250);
        if (eligible.length === 0) continue;

        // Tie-break: highest popularity, then deterministic pick.
        const maxPop = Math.max(...eligible.map((pid) => state.players[pid].popularity));
        const top = eligible.filter((pid) => state.players[pid].popularity === maxPop).sort();
        const winner = top.length === 1 ? top[0] : pickWinnerDeterministic({ seed: state.turnNumber * 9973, playerIds: top });

        state.kaifengDefeatedBy = winner;
        events.push({ type: 'WINNER', playerId: winner, reason: 'DEFEAT_KAIFENG' });
        break;
      }

      const province = state.provinces[provinceId];
      if (province.ownerId) {
        // MVP: no PvP province attacks yet.
        continue;
      }

      const uniqueClaimants = [...new Set(claimants)].sort();
      const winner =
        uniqueClaimants.length === 1
          ? uniqueClaimants[0]
          : pickWinnerDeterministic({ seed: state.turnNumber * 7919 + provinceId.length * 17, playerIds: uniqueClaimants });

      province.ownerId = winner;
      // Reward popularity on successful claim.
      state.players[winner].popularity += 5;
      events.push({ type: 'PROVINCE_CLAIMED', playerId: winner, provinceId });
      events.push({ type: 'PLAYER_RESOURCE_DELTA', playerId: winner, delta: { popularity: +5 } });
    }

    if (state.kaifengDefeatedBy) {
      // Winner chosen; do not start next turn.
      events.push({ type: 'TURN_RESOLVED', turnNumber: state.turnNumber });
      return { state, events };
    }

    state.turnNumber += 1;
    state.timerEndsAtMs = nowMs + TURN_DURATION_MS;
    events.push({ type: 'TURN_STARTED', turnNumber: state.turnNumber, timerEndsAtMs: state.timerEndsAtMs });
  }

  events.push({ type: 'TURN_RESOLVED', turnNumber: state.turnNumber });
  return { state, events };
}

function isAdjacentToOwned(params: {
  playerId: PlayerId;
  target: ProvinceId;
  state: GameState;
  adjacency: AdjacencyMap;
}): boolean {
  const { playerId, target, state, adjacency } = params;
  const neighbors = adjacency[target] ?? [];
  if (neighbors.length === 0) return false;

  for (const province of Object.values(state.provinces)) {
    if (province.ownerId !== playerId) continue;
    if (neighbors.includes(province.id)) return true;
  }

  return false;
}
