import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildAdjacencyMap, parseAdjacencyCsv } from '../src/adjacency.js';
import { parseCitiesCsv } from '../src/cities.js';
import { loadGeneralsFromCsv, parseHeroesCsvRows } from '../src/generals.js';
import { buildHeroLocationIndex, parseScenarioLocationsCsv } from '../src/locations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../');
const publicDir = path.join(repoRoot, 'apps', 'web', 'public');

async function readPublicCsv(fileName: string): Promise<string> {
  return readFile(path.join(publicDir, fileName), 'utf-8');
}

describe('CSV loaders', () => {
  it('parses heroes.csv into 255 generals', async () => {
    const csv = await readPublicCsv('heroes.csv');
    const rows = parseHeroesCsvRows(csv);
    expect(rows.length).toBeGreaterThan(0);
    const generals = loadGeneralsFromCsv(csv);
    expect(generals).toHaveLength(255);
    expect(generals[0]?.nameKo).toBe(rows[0]?.nameKo);
  });

  it('parses cities.csv into 49 cities', async () => {
    const csv = await readPublicCsv('cities.csv');
    const cities = parseCitiesCsv(csv);
    expect(cities).toHaveLength(49);
    const kaifeng = cities.find((c) => c.number === 23);
    expect(kaifeng?.nameKo).toBe('개봉부');
    expect(kaifeng?.weaponShop).toBe(true);
    expect(kaifeng?.shipyard).toBe(true);
  });

  it('parses adjecency.csv into adjacency map', async () => {
    const csv = await readPublicCsv('adjecency.csv');
    const rows = parseAdjacencyCsv(csv);
    const map = buildAdjacencyMap(rows);
    expect(map.P01).toEqual(['P02', 'P12']);
    expect(map.P23).toContain('P24');
  });

  it('parses s1locations.csv and infers roaming province numbers', async () => {
    const csv = await readPublicCsv('s1locations.csv');
    const rows = parseScenarioLocationsCsv(csv);
    expect(rows.length).toBeGreaterThan(0);

    const noji = rows.find((row) => row.rulerKo === '노지심');
    expect(noji?.provinceNumber).toBe(15);

    const index = buildHeroLocationIndex(rows);
    expect(index['송강']).toBe(10);
    expect(index['노지심']).toBe(15);
  });
});
