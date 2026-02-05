import type { General, GeneralAffiliation, GeneralId, GeneralStats, GeneralStatus } from './types.js';
import { mulberry32, seededInt } from './rng.js';

export const GENERAL_COUNT = 255;

const STATUS_MAP: Record<string, GeneralStatus> = {
  호걸: 'GoodFellow',
  수령: 'Chieftain',
  의사: 'Doctor',
  학자: 'Scholar',
  선술집: 'Innkeeper',
  장인: 'Artisan',
  관군: 'Official',
  무법자: 'Bully',
  소녀: 'Lady',
  기생: 'Courtesan',
  상인: 'Merchant',
  도사: 'Wizard',
  무예가: 'Master',
  장사: 'Laborer',
  유랑자: 'Exile',
  강도: 'Outlaw',
  어부: 'Fisherman',
  승려: 'Priest',
  도살자: 'Laborer',
  도련님: 'YoungMaster',
  행상: 'Trader',
  씨름꾼: 'Wrestler',
  부자: 'Richman',
  총신: 'Minister',
  고관: 'Magistrate',
  도적: 'Outlaw'
};

function mapAffiliation(source: string): GeneralAffiliation {
  if (source.includes('천강성') || source.includes('지살성') || source.includes('양산박')) return 'OUTLAW';
  if (source.includes('관군') || source.includes('송')) return 'GOVERNMENT';
  return 'WANDERER';
}

function mapStatus(source: string): GeneralStatus {
  return STATUS_MAP[source] ?? 'Outlaw';
}

function seedFromName(name: string): number {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i++) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildStats(params: {
  strength: number;
  skill: number;
  intellect: number;
  righteousness: number;
  benevolence: number;
  courage: number;
  swimFlag: boolean;
  rng: () => number;
  status: GeneralStatus;
}): GeneralStats {
  const avgCore = Math.round((params.strength + params.skill + params.intellect) / 3);
  const staminaMax = Math.min(150, Math.max(60, 60 + Math.round(avgCore / 2) + seededInt(params.rng, 0, 20)));
  const shipCount = params.swimFlag ? seededInt(params.rng, 1, 4) : seededInt(params.rng, 0, 1);
  const swimSkill = params.swimFlag ? seededInt(params.rng, 70, 100) : seededInt(params.rng, 0, 65);

  const stats: GeneralStats = {
    stamina: staminaMax,
    staminaMax,
    strength: params.strength,
    strengthExp: seededInt(params.rng, 0, 99),
    skill: params.skill,
    skillExp: seededInt(params.rng, 0, 99),
    intellect: params.intellect,
    intellectExp: seededInt(params.rng, 0, 99),
    righteousness: params.righteousness,
    benevolence: params.benevolence,
    courage: params.courage,
    shipCount,
    swimSkill
  };

  if (params.status === 'GoodFellow') {
    stats.popularity = Math.round((params.righteousness + params.benevolence + params.courage) / 3);
  }

  return stats;
}

function buildGeneralFromCsv(row: {
  nameKo: string;
  statusKo: string;
  affiliationKo: string;
  genderKo: string;
  strength: number;
  skill: number;
  intellect: number;
  righteousness: number;
  benevolence: number;
  courage: number;
  swimFlag: boolean;
  note?: string;
  index: number;
}): General {
  const status = mapStatus(row.statusKo);
  const affiliation = mapAffiliation(row.affiliationKo);
  const seed = seedFromName(`${row.nameKo}:${row.affiliationKo}:${row.index}`);
  const rng = mulberry32(seed);

  let loyaltyRange: [number, number] = [20, 60];
  let soldiersRange: [number, number] = [0, 300];

  if (affiliation === 'OUTLAW') {
    loyaltyRange = [35, 85];
    soldiersRange = [180, 900];
  } else if (affiliation === 'GOVERNMENT') {
    loyaltyRange = [70, 95];
    soldiersRange = [450, 1600];
  }

  const stats = buildStats({
    strength: row.strength,
    skill: row.skill,
    intellect: row.intellect,
    righteousness: row.righteousness,
    benevolence: row.benevolence,
    courage: row.courage,
    swimFlag: row.swimFlag,
    rng,
    status
  });

  const tags = [row.affiliationKo, row.statusKo].filter(Boolean);
  if (row.note) tags.push(row.note);

  return {
    id: `G_${String(row.index + 1).padStart(3, '0')}`,
    nameKo: row.nameKo,
    affiliation,
    status,
    age: seededInt(rng, 18, 55),
    gender: row.genderKo === '여' ? 'F' : 'M',
    loyalty: seededInt(rng, loyaltyRange[0], loyaltyRange[1]),
    soldiers: seededInt(rng, soldiersRange[0], soldiersRange[1]),
    stats,
    tags
  };
}

export function parseHeroesCsvRows(csv: string) {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const [, ...rows] = lines;
  return rows.map((line, index) => {
    const parts = line.split(',');
    const [
      nameKo,
      statusKo,
      affiliationKo,
      genderKo,
      strength,
      skill,
      intellect,
      righteousness,
      benevolence,
      courage,
      _sum,
      swimFlag,
      ...noteParts
    ] = parts;
    const note = noteParts.join(',').trim();
    return {
      nameKo: nameKo.trim(),
      statusKo: statusKo.trim(),
      affiliationKo: affiliationKo.trim(),
      genderKo: genderKo.trim(),
      strength: Number(strength),
      skill: Number(skill),
      intellect: Number(intellect),
      righteousness: Number(righteousness),
      benevolence: Number(benevolence),
      courage: Number(courage),
      swimFlag: swimFlag?.trim() === 'O',
      note: note.length ? note : undefined,
      index
    };
  });
}

export function loadGeneralsFromCsv(csv: string): ReadonlyArray<General> {
  const rows = parseHeroesCsvRows(csv);
  const list = rows.map((row) => buildGeneralFromCsv(row));

  if (list.length < GENERAL_COUNT) {
    const deficit = GENERAL_COUNT - list.length;
    for (let i = 0; i < deficit; i++) {
      const fillerIndex = list.length;
      list.push(
        buildGeneralFromCsv({
          nameKo: `가상-${String(i + 1).padStart(3, '0')}`,
          statusKo: '유랑자',
          affiliationKo: '재야',
          genderKo: '남',
          strength: 55,
          skill: 55,
          intellect: 55,
          righteousness: 55,
          benevolence: 55,
          courage: 55,
          swimFlag: false,
          note: '자동 생성 인물',
          index: fillerIndex
        })
      );
    }
  }

  return list.slice(0, GENERAL_COUNT);
}

export const GENERALS: ReadonlyArray<General> = [];

export async function loadGeneralsFromCsvFile(filePath: string): Promise<ReadonlyArray<General>> {
  const { readFile } = await import('node:fs/promises');
  const csv = await readFile(filePath, 'utf-8');
  return loadGeneralsFromCsv(csv);
}

export async function loadGeneralsFromCsvUrl(url: string): Promise<ReadonlyArray<General>> {
  const res = await fetch(url);
  const csv = await res.text();
  return loadGeneralsFromCsv(csv);
}

export function getGeneral(id: GeneralId, list: ReadonlyArray<General> = GENERALS): General | undefined {
  return list.find((g) => g.id === id);
}

export function getGeneralsByStatus(status: General['status'], list: ReadonlyArray<General> = GENERALS): General[] {
  return list.filter((g) => g.status === status);
}

export function getGeneralsByAffiliation(affiliation: General['affiliation'], list: ReadonlyArray<General> = GENERALS): General[] {
  return list.filter((g) => g.affiliation === affiliation);
}
