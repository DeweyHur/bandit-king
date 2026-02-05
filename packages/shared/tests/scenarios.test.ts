import { describe, expect, it } from 'vitest';
import { SCENARIOS, SCENARIO_IDS, DEFAULT_SCENARIO_ID } from '../src/scenarios.js';

const isValidProvinceNumber = (n: number) => n >= 1 && n <= 48;

describe('scenarios data', () => {
  it('includes all scenario ids and a default', () => {
    expect(SCENARIO_IDS.length).toBe(SCENARIOS.length);
    expect(SCENARIO_IDS).toContain(DEFAULT_SCENARIO_ID);
  });

  it('has valid faction metadata', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.factions.length).toBeGreaterThan(0);
      for (const faction of scenario.factions) {
        expect(faction.id.length).toBeGreaterThan(0);
        expect(faction.nameKo.length).toBeGreaterThan(0);
        expect(faction.leaderNameKo.length).toBeGreaterThan(0);
      }
    }
  });

  it('only uses province numbers 1-48', () => {
    for (const scenario of SCENARIOS) {
      for (const faction of scenario.factions) {
        if (!faction.provinceNumbers) continue;
        expect(faction.provinceNumbers.every(isValidProvinceNumber)).toBe(true);
      }
    }
  });

  it('every scenario has at least one playable faction', () => {
    for (const scenario of SCENARIOS) {
      expect(scenario.factions.some((f) => f.playable)).toBe(true);
    }
  });
});
