import { describe, expect, it } from 'vitest';
import { createInitialGameState, createInitialPlayerState, resolveStrategyTurn } from '../src/game.js';
import { mulberry32 } from '../src/rng.js';
import { KAIFENG_PROVINCE_ID, PROVINCES, STARTING_PROVINCES } from '../src/map.js';
import type { ProvinceId, StrategyAction } from '../src/types.js';

function makePlayers(ids: string[]) {
  return ids.map((id) => createInitialPlayerState(id, `P-${id}`));
}

describe('game rules', () => {
  it('assigns starting provinces by sorted player id', () => {
    const players = makePlayers(['b', 'a']);
    const state = createInitialGameState(players, Date.now());

    expect(state.provinces[STARTING_PROVINCES[0]].ownerId).toBe('a');
    expect(state.provinces[STARTING_PROVINCES[1]].ownerId).toBe('b');
  });

  it('assigns starting provinces by provided player mapping', () => {
    const players = makePlayers(['p1', 'p2']);
    const state = createInitialGameState(players, Date.now(), {
      startingProvinceByPlayerId: {
        p1: 'P20',
        p2: 'P10'
      }
    });

    expect(state.provinces.P20.ownerId).toBe('p1');
    expect(state.provinces.P10.ownerId).toBe('p2');
  });

  it('resolves simultaneous province claims deterministically', () => {
    const players = makePlayers(['p1', 'p2']);
    const state = createInitialGameState(players, Date.now());
    state.turnNumber = 1;

    const targetProvinceId = PROVINCES[5].id;
    const action: StrategyAction = { type: 'EXPAND', targetProvinceId };
    const submitted = { p1: action, p2: action };

    const result = resolveStrategyTurn({ state, submitted, nowMs: Date.now() });

    const seed = 1 * 7919 + targetProvinceId.length * 17;
    const rng = mulberry32(seed);
    const expectedWinner = Math.floor(rng() * 2) === 0 ? 'p1' : 'p2';

    expect(result.state.provinces[targetProvinceId].ownerId).toBe(expectedWinner);
    expect(result.state.players[expectedWinner].popularity).toBe(5);
  });

  it('does not allow Kaifeng without popularity >= 250', () => {
    const players = makePlayers(['p1', 'p2']);
    const state = createInitialGameState(players, Date.now());
    state.players.p1.popularity = 249;
    state.players.p2.popularity = 100;

    const submitted = {
      p1: { type: 'EXPAND', targetProvinceId: KAIFENG_PROVINCE_ID } as StrategyAction,
      p2: { type: 'REST' } as StrategyAction
    };

    const result = resolveStrategyTurn({ state, submitted, nowMs: Date.now() });

    expect(result.state.kaifengDefeatedBy).toBeUndefined();
    expect(result.state.turnNumber).toBe(2);
  });

  it('defeats Kaifeng for the highest popularity claimant', () => {
    const players = makePlayers(['p1', 'p2']);
    const state = createInitialGameState(players, Date.now());
    state.turnNumber = 5;
    state.players.p1.popularity = 260;
    state.players.p2.popularity = 255;

    const submitted = {
      p1: { type: 'EXPAND', targetProvinceId: KAIFENG_PROVINCE_ID } as StrategyAction,
      p2: { type: 'EXPAND', targetProvinceId: KAIFENG_PROVINCE_ID } as StrategyAction
    };

    const result = resolveStrategyTurn({ state, submitted, nowMs: Date.now() });

    expect(result.state.kaifengDefeatedBy).toBe('p1');
    expect(result.events.some((e) => e.type === 'WINNER')).toBe(true);
    expect(result.state.turnNumber).toBe(5);
  });
});
