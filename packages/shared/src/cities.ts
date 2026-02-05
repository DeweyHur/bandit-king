export type CityRow = {
  number: number;
  nameKo: string;
  nameHan: string;
  ownerKo: string;
  rulerKo: string;
  castle: number;
  support: number;
  soldiers: number;
  gold: number;
  food: number;
  iron: number;
  fur: number;
  floodControl: number;
  fertility: number;
  prosperity: number;
  armament: number;
  training: number;
  weaponShop: boolean;
  shipyard: boolean;
};

function parseCityName(source: string): { nameKo: string; nameHan: string } {
  const match = source.match(/^([^()]+)\(([^()]+)\)$/);
  if (match) {
    return { nameKo: match[1]?.trim() ?? source.trim(), nameHan: match[2]?.trim() ?? '' };
  }
  return { nameKo: source.trim(), nameHan: '' };
}

export function parseCitiesCsv(csv: string): CityRow[] {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const [, ...rows] = lines;
  return rows.map((line) => {
    const parts = line.split(',');
    const [
      number,
      name,
      ownerKo,
      rulerKo,
      castle,
      support,
      soldiers,
      gold,
      food,
      iron,
      fur,
      floodControl,
      fertility,
      prosperity,
      armament,
      training,
      weaponShop,
      shipyard
    ] = parts;
    const parsedName = parseCityName(name ?? '');
    return {
      number: Number(number),
      nameKo: parsedName.nameKo,
      nameHan: parsedName.nameHan,
      ownerKo: ownerKo?.trim() ?? '',
      rulerKo: rulerKo?.trim() ?? '',
      castle: Number(castle),
      support: Number(support),
      soldiers: Number(soldiers),
      gold: Number(gold),
      food: Number(food),
      iron: Number(iron),
      fur: Number(fur),
      floodControl: Number(floodControl),
      fertility: Number(fertility),
      prosperity: Number(prosperity),
      armament: Number(armament),
      training: Number(training),
      weaponShop: weaponShop?.trim() === 'O',
      shipyard: shipyard?.trim() === 'O'
    };
  });
}

export async function loadCitiesFromCsvFile(filePath: string): Promise<CityRow[]> {
  const { readFile } = await import('node:fs/promises');
  const csv = await readFile(filePath, 'utf-8');
  return parseCitiesCsv(csv);
}

export async function loadCitiesFromCsvUrl(url: string): Promise<CityRow[]> {
  const res = await fetch(url);
  const csv = await res.text();
  return parseCitiesCsv(csv);
}
