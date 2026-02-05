import type { ProvinceId } from './types.js';

export type AdjacencyRow = {
  number: number;
  nameKo: string;
  neighborNumbers: number[];
};

export type AdjacencyMap = Record<ProvinceId, ProvinceId[]>;

export function parseAdjacencyCsv(csv: string): AdjacencyRow[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const [, ...rows] = lines;
  return rows.map((line) => {
    const parts = line.split(',');
    const number = Number(parts[0]);
    const nameKo = parts[1]?.trim() ?? '';
    const neighborRaw = parts.slice(2).join(',').replace(/^"|"$/g, '');
    const neighborNumbers = neighborRaw
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((v) => Number.isFinite(v));
    return {
      number,
      nameKo,
      neighborNumbers
    };
  });
}

function toProvinceId(number: number): ProvinceId {
  return `P${String(number).padStart(2, '0')}` as ProvinceId;
}

export function buildAdjacencyMap(rows: AdjacencyRow[]): AdjacencyMap {
  const map: Partial<AdjacencyMap> = {};
  for (const row of rows) {
    const id = toProvinceId(row.number);
    map[id] = row.neighborNumbers.map((n) => toProvinceId(n));
  }
  return map as AdjacencyMap;
}

export async function loadAdjacencyFromCsvFile(filePath: string): Promise<AdjacencyRow[]> {
  const { readFile } = await import('node:fs/promises');
  const csv = await readFile(filePath, 'utf-8');
  return parseAdjacencyCsv(csv);
}

export async function loadAdjacencyFromCsvUrl(url: string): Promise<AdjacencyRow[]> {
  const res = await fetch(url);
  const csv = await res.text();
  return parseAdjacencyCsv(csv);
}
