export type ScenarioLocationRow = {
  provinceNumber?: number;
  provinceNameKo: string;
  ownerKo: string;
  rulerKo: string;
  active: string[];
  wanderer: string[];
  rawWanderer: string;
};

const EMPTY_MARKERS = new Set(['', '-', '(없음)', '(공백지)']);

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
      continue;
    }

    current += char;
  }

  result.push(current);
  return result;
}

function normalizeCell(cell: string | undefined): string {
  return (cell ?? '').trim();
}

function isEmptyCell(cell: string): boolean {
  return EMPTY_MARKERS.has(cell.replace(//g, '').trim());
}

function parseProvinceNumber(cell: string): number | undefined {
  if (!cell) return undefined;
  const digits = cell.match(/^\d+$/);
  if (!digits) return undefined;
  return Number(cell);
}

function inferProvinceNumberFromText(text: string): number | undefined {
  const match = text.match(/(\d+)\s*번/);
  if (!match) return undefined;
  return Number(match[1]);
}

function splitNames(cell: string): string[] {
  if (!cell || isEmptyCell(cell)) return [];
  return cell
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !isEmptyCell(part));
}

export function parseScenarioLocationsCsv(csv: string): ScenarioLocationRow[] {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const [, ...rows] = lines;

  return rows.map((line) => {
    const parts = parseCsvLine(line).map((part) => part.trim());
    const [provinceNumberRaw, provinceNameKoRaw, ownerKoRaw, rulerKoRaw, activeRaw, wandererRaw] = parts;

    const provinceNumberCell = normalizeCell(provinceNumberRaw);
    const provinceNameKo = normalizeCell(provinceNameKoRaw);
    const ownerKo = normalizeCell(ownerKoRaw);
    const rulerKo = normalizeCell(rulerKoRaw);
    const rawWanderer = normalizeCell(wandererRaw);

    const active = splitNames(normalizeCell(activeRaw));
    const wanderer = splitNames(rawWanderer);

    let provinceNumber = parseProvinceNumber(provinceNumberCell);
    if (!provinceNumber && rawWanderer) {
      provinceNumber = inferProvinceNumberFromText(rawWanderer);
    }

    return {
      provinceNumber,
      provinceNameKo,
      ownerKo,
      rulerKo,
      active,
      wanderer,
      rawWanderer
    } satisfies ScenarioLocationRow;
  });
}

export function buildHeroLocationIndex(rows: ScenarioLocationRow[]): Record<string, number> {
  const index: Record<string, number> = {};

  for (const row of rows) {
    if (!row.provinceNumber) continue;

    const candidates = [row.ownerKo, row.rulerKo, ...row.active, ...row.wanderer]
      .map((name) => name.trim())
      .filter((name) => name.length > 0 && !isEmptyCell(name));

    for (const name of candidates) {
      if (!index[name]) index[name] = row.provinceNumber;
    }
  }

  return index;
}

export async function loadScenarioLocationsFromCsvFile(filePath: string): Promise<ScenarioLocationRow[]> {
  const { readFile } = await import('node:fs/promises');
  const csv = await readFile(filePath, 'utf-8');
  return parseScenarioLocationsCsv(csv);
}

export async function loadScenario1HeroLocationsFromCsvFile(filePath: string): Promise<Record<string, number>> {
  const rows = await loadScenarioLocationsFromCsvFile(filePath);
  return buildHeroLocationIndex(rows);
}