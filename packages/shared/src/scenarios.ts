import type { Faction, Scenario, ScenarioId } from './types.js';

export const DEFAULT_SCENARIO_ID: ScenarioId = 'SCENARIO_1101';

const FACTION_COLORS = [
  '#f97316',
  '#22c55e',
  '#3b82f6',
  '#a855f7',
  '#eab308',
  '#ec4899',
  '#14b8a6',
  '#f43f5e',
  '#84cc16',
  '#38bdf8',
  '#fb7185',
  '#c084fc'
];

function withColors(factions: Faction[]): Faction[] {
  return factions.map((f, idx) => ({
    ...f,
    colorHex: f.colorHex ?? FACTION_COLORS[idx % FACTION_COLORS.length]
  }));
}

export const SCENARIOS: ReadonlyArray<Scenario> = [
  {
    id: 'SCENARIO_1101',
    year: 1101,
    titleKo: '임충, 고구의 부하를 살해하고 도망하다',
    factions: withColors([
      { id: 'NOJISIM_1101', nameKo: '노지심', leaderNameKo: '노지심', playable: true, provinceNumbers: [16] },
      { id: 'SAJIN_1101', nameKo: '사진', leaderNameKo: '사진', playable: true, provinceNumbers: [12] },
      { id: 'IMCHUNG_1101', nameKo: '임충', leaderNameKo: '임충', playable: true, provinceNumbers: [10] },
      { id: 'MUSONG_1101', nameKo: '무송', leaderNameKo: '무송', playable: true, provinceNumbers: [21] },
      { id: 'YANGJI_1101', nameKo: '양지', leaderNameKo: '양지', playable: true, provinceNumbers: [2] },
      {
        id: 'GOGO_1101',
        nameKo: '고구',
        leaderNameKo: '고구',
        playable: false,
        provinceNumbers: [3, 4, 5, 6, 7, 8, 9, 11, 13, 14, 15, 18, 19, 20, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]
      },
      { id: 'CHOEDOSEONG_1101', nameKo: '최도성', leaderNameKo: '최도성', playable: false, provinceNumbers: [32] },
      { id: 'WANGRYUN_1101', nameKo: '왕륜', leaderNameKo: '왕륜', playable: false, provinceNumbers: [33] },
      { id: 'JUMU_1101', nameKo: '주무', leaderNameKo: '주무', playable: false, provinceNumbers: [40] }
    ])
  },
  {
    id: 'SCENARIO_1103',
    year: 1103,
    titleKo: '송강, 실수로 염파석을 살해하다',
    factions: withColors([
      { id: 'NOJISIM_1103', nameKo: '노지심', leaderNameKo: '노지심', playable: true, provinceNumbers: [16] },
      { id: 'SAJIN_1103', nameKo: '사진', leaderNameKo: '사진', playable: true, provinceNumbers: [24] },
      { id: 'SONGGANG_1103', nameKo: '송강', leaderNameKo: '송강', playable: true, provinceNumbers: [10] },
      { id: 'IMCHUNG_1103', nameKo: '임충', leaderNameKo: '임충', playable: true, provinceNumbers: [18] },
      { id: 'YANGJI_1103', nameKo: '양지', leaderNameKo: '양지', playable: true, provinceNumbers: [2] },
      { id: 'MUSONG_1103', nameKo: '무송', leaderNameKo: '무송', playable: true, provinceNumbers: [21] },
      { id: 'JOGAE_1103', nameKo: '조개', leaderNameKo: '조개', playable: true, provinceNumbers: [20] },
      {
        id: 'GOGO_1103',
        nameKo: '고구',
        leaderNameKo: '고구',
        playable: false,
        provinceNumbers: [3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 19, 22, 23, 25, 26, 27, 28, 29, 30, 31]
      },
      { id: 'YEONSOON_1103', nameKo: '연순', leaderNameKo: '연순', playable: false, provinceNumbers: [32] },
      { id: 'WANGRYUN_1103', nameKo: '왕륜', leaderNameKo: '왕륜', playable: false, provinceNumbers: [33] },
      { id: 'YIJUN_1103', nameKo: '이준', leaderNameKo: '이준', playable: false, provinceNumbers: [48] }
    ])
  },
  {
    id: 'SCENARIO_1104',
    year: 1104,
    titleKo: '송강, 반역시를 읊어 체포되다',
    factions: withColors([
      { id: 'NOJISIM_1104', nameKo: '노지심', leaderNameKo: '노지심', playable: true, provinceNumbers: [16] },
      { id: 'SAJIN_1104', nameKo: '사진', leaderNameKo: '사진', playable: true, provinceNumbers: [24] },
      { id: 'I_GYU_1104', nameKo: '이규', leaderNameKo: '이규', playable: true, provinceNumbers: [35] },
      { id: 'YIJUN_1104', nameKo: '이준', leaderNameKo: '이준', playable: true, provinceNumbers: [48] },
      { id: 'JOGAE_1104', nameKo: '조개', leaderNameKo: '조개', playable: true, provinceNumbers: [20] },
      {
        id: 'GOGO_1104',
        nameKo: '고구',
        leaderNameKo: '고구',
        playable: false,
        provinceNumbers: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 19, 22, 23, 25, 26, 27, 28, 29, 30, 31]
      },
      { id: 'BAESEON_1104', nameKo: '배선', leaderNameKo: '배선', playable: false, provinceNumbers: [32] },
      { id: 'CHUYEON_1104', nameKo: '추연', leaderNameKo: '추연', playable: false, provinceNumbers: [33] },
      { id: 'CHUKRYONG_1104', nameKo: '축룡', leaderNameKo: '축룡', playable: false, provinceNumbers: [40] },
      { id: 'YI_EUNG_1104', nameKo: '이응', leaderNameKo: '이응', playable: false, provinceNumbers: [47] },
      { id: 'JEUNGDO_1104', nameKo: '증도', leaderNameKo: '증도', playable: false, provinceNumbers: [46] }
    ])
  },
  {
    id: 'SCENARIO_1105',
    year: 1105,
    titleKo: '조개, 사문공의 독화살을 맞고 전사하다',
    factions: withColors([
      { id: 'NOJISIM_1105', nameKo: '노지심', leaderNameKo: '노지심', playable: true, provinceNumbers: [16] },
      { id: 'SAJIN_1105', nameKo: '사진', leaderNameKo: '사진', playable: true, provinceNumbers: [24] },
      { id: 'SONGGANG_1105', nameKo: '송강', leaderNameKo: '송강', playable: true, provinceNumbers: [20] },
      { id: 'YI_EUNG_1105', nameKo: '이응', leaderNameKo: '이응', playable: true, provinceNumbers: [47] },
      { id: 'ICHUNG_1105', nameKo: '이충', leaderNameKo: '이충', playable: false, provinceNumbers: [40] },
      { id: 'JEUNGDO_1105', nameKo: '증도', leaderNameKo: '증도', playable: false, provinceNumbers: [46] },
      { id: 'BEONSEO_1105', nameKo: '번서', leaderNameKo: '번서', playable: false, provinceNumbers: [48] }
    ])
  }
];

export const SCENARIO_IDS: ReadonlyArray<ScenarioId> = SCENARIOS.map((s) => s.id);

export function getScenario(id: ScenarioId): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}
