import type { ProvinceId, ProvinceState } from './types.js';
import type { CityRow } from './cities.js';

export type ProvinceInfo = {
  id: ProvinceId;
  number: number;
  nameKo: string;
  nameHan: string;
  weaponShop: boolean;
  shipyard: boolean;
};

const WEAPON_SHOP_NUMBERS = new Set([2, 5, 6, 12, 16, 19, 26, 36, 37, 40, 7, 10, 11, 13, 20, 23, 24, 25, 32, 33, 34, 43, 45, 47]);
const SHIPYARD_NUMBERS = new Set([21, 22, 42, 48, 7, 10, 11, 13, 20, 23, 24, 25, 32, 33, 34, 43, 45, 47]);

const PROVINCE_BASE = [
  { number: 1, nameKo: '남주', nameHan: '嵐州' },
  { number: 2, nameKo: '대주', nameHan: '代州' },
  { number: 3, nameKo: '진정부', nameHan: '真定府' },
  { number: 4, nameKo: '하간부', nameHan: '河間府' },
  { number: 5, nameKo: '창주', nameHan: '滄州' },
  { number: 6, nameKo: '청주', nameHan: '青州' },
  { number: 7, nameKo: '등주', nameHan: '登州' },
  { number: 8, nameKo: '밀주', nameHan: '密州' },
  { number: 9, nameKo: '기주', nameHan: '沂州' },
  { number: 10, nameKo: '운주', nameHan: '鄆州' },
  { number: 11, nameKo: '대명부', nameHan: '大名府' },
  { number: 12, nameKo: '대원부', nameHan: '大原府' },
  { number: 13, nameKo: '연안부', nameHan: '延安府' },
  { number: 14, nameKo: '경주', nameHan: '慶州' },
  { number: 15, nameKo: '위주', nameHan: '渭州' },
  { number: 16, nameKo: '풍상부', nameHan: '風翔府' },
  { number: 17, nameKo: '방주', nameHan: '坊州' },
  { number: 18, nameKo: '진주', nameHan: '晋州' },
  { number: 19, nameKo: '융덕부', nameHan: '隆徳府' },
  { number: 20, nameKo: '제주', nameHan: '濟州' },
  { number: 21, nameKo: '서주', nameHan: '徐州' },
  { number: 22, nameKo: '해주', nameHan: '海州' },
  { number: 23, nameKo: '개봉부', nameHan: '開封府' },
  { number: 24, nameKo: '하남부', nameHan: '河南府' },
  { number: 25, nameKo: '하중부', nameHan: '河中府' },
  { number: 26, nameKo: '경조부', nameHan: '京兆府' },
  { number: 27, nameKo: '상주', nameHan: '商州' },
  { number: 28, nameKo: '등주', nameHan: '鄧州' },
  { number: 29, nameKo: '채주', nameHan: '蔡州' },
  { number: 30, nameKo: '영주', nameHan: '穎州' },
  { number: 31, nameKo: '사주', nameHan: '泗州' },
  { number: 32, nameKo: '태주', nameHan: '泰州' },
  { number: 33, nameKo: '소주', nameHan: '蘇州' },
  { number: 34, nameKo: '선주', nameHan: '宣州' },
  { number: 35, nameKo: '수주', nameHan: '壽州' },
  { number: 36, nameKo: '광주', nameHan: '光州' },
  { number: 37, nameKo: '안주', nameHan: '安州' },
  { number: 38, nameKo: '양주', nameHan: '襄州' },
  { number: 39, nameKo: '방주', nameHan: '房州' },
  { number: 40, nameKo: '금주', nameHan: '金州' },
  { number: 41, nameKo: '협주', nameHan: '峽州' },
  { number: 42, nameKo: '정주', nameHan: '鼎州' },
  { number: 43, nameKo: '강릉부', nameHan: '江陵府' },
  { number: 44, nameKo: '악주', nameHan: '岳州' },
  { number: 45, nameKo: '강주', nameHan: '江州' },
  { number: 46, nameKo: '홍주', nameHan: '洪州' },
  { number: 47, nameKo: '서주', nameHan: '舒州' },
  { number: 48, nameKo: '요주', nameHan: '饒州' },
  { number: 49, nameKo: '흡주', nameHan: '歙州' }
];

export const PROVINCES: ReadonlyArray<ProvinceInfo> = PROVINCE_BASE.map((p) => {
  const id = `P${String(p.number).padStart(2, '0')}` as ProvinceId;
  return {
    id,
    number: p.number,
    nameKo: p.nameKo,
    nameHan: p.nameHan,
    weaponShop: WEAPON_SHOP_NUMBERS.has(p.number),
    shipyard: SHIPYARD_NUMBERS.has(p.number)
  };
});

export const PROVINCE_IDS: ReadonlyArray<ProvinceId> = PROVINCES.map((p) => p.id);

export const KAIFENG_PROVINCE_ID: ProvinceId = 'P23';

export const STARTING_PROVINCES: ReadonlyArray<ProvinceId> = ['P01', 'P02', 'P03', 'P04'];

export function createInitialProvinces(): Record<ProvinceId, ProvinceState> {
  const provinces: Partial<Record<ProvinceId, ProvinceState>> = {};
  for (const p of PROVINCES) {
    provinces[p.id] = {
      id: p.id,
      number: p.number,
      nameKo: p.nameKo,
      nameHan: p.nameHan,
      weaponShop: p.weaponShop,
      shipyard: p.shipyard
    };
  }
  return provinces as Record<ProvinceId, ProvinceState>;
}

export function createProvincesFromCities(cities: CityRow[]): ReadonlyArray<ProvinceInfo> {
  return cities.map((city) => {
    const id = `P${String(city.number).padStart(2, '0')}` as ProvinceId;
    return {
      id,
      number: city.number,
      nameKo: city.nameKo,
      nameHan: city.nameHan,
      weaponShop: city.weaponShop,
      shipyard: city.shipyard
    } satisfies ProvinceInfo;
  });
}

export function createInitialProvincesFromCities(cities: CityRow[]): Record<ProvinceId, ProvinceState> {
  const provinces: Partial<Record<ProvinceId, ProvinceState>> = {};
  for (const p of createProvincesFromCities(cities)) {
    provinces[p.id] = {
      id: p.id,
      number: p.number,
      nameKo: p.nameKo,
      nameHan: p.nameHan,
      weaponShop: p.weaponShop,
      shipyard: p.shipyard
    };
  }
  return provinces as Record<ProvinceId, ProvinceState>;
}
