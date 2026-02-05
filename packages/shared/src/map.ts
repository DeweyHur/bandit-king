import type { ProvinceId, ProvinceState } from './types.js';

export const PROVINCES: ReadonlyArray<{ id: ProvinceId; nameKo: string }> = [
  { id: 'YUNZHOU', nameKo: '운주' },
  { id: 'JEZHOU', nameKo: '제주' },
  { id: 'DENGZHOU', nameKo: '등주' },
  { id: 'XUZHOU', nameKo: '서주' },
  { id: 'HENAN', nameKo: '하남부' },
  { id: 'JIANGZHOU', nameKo: '강주' },
  { id: 'SHOUZHOU', nameKo: '수주' },
  { id: 'QINGZHOU', nameKo: '청주' },
  { id: 'KAIFENG', nameKo: '개봉부(고구)' }
];

export const STARTING_PROVINCES: ReadonlyArray<Exclude<ProvinceId, 'KAIFENG'>> = [
  'YUNZHOU',
  'JEZHOU',
  'DENGZHOU',
  'XUZHOU'
];

export function createInitialProvinces(): Record<ProvinceId, ProvinceState> {
  const provinces: Partial<Record<ProvinceId, ProvinceState>> = {};
  for (const p of PROVINCES) {
    provinces[p.id] = { id: p.id, nameKo: p.nameKo };
  }
  return provinces as Record<ProvinceId, ProvinceState>;
}
