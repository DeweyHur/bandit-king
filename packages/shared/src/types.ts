export type RoomCode = string;
export type PlayerId = string;

export type ScenarioId = 'SCENARIO_1101' | 'SCENARIO_1103' | 'SCENARIO_1104' | 'SCENARIO_1105';

export type FactionId = string;

export type Faction = {
  id: FactionId;
  nameKo: string;
  leaderNameKo: string;
  playable: boolean;
  provinceNumbers?: number[];
  colorHex?: string;
};

export type GeneralId = string;

export type GeneralAffiliation = 'GOVERNMENT' | 'OUTLAW' | 'WANDERER';

export type GeneralStatus =
  | 'Official'
  | 'Magistrate'
  | 'Minister'
  | 'Outlaw'
  | 'GoodFellow'
  | 'ElderBrother'
  | 'YoungerBrother'
  | 'Chieftain'
  | 'Scholar'
  | 'Doctor'
  | 'Richman'
  | 'Merchant'
  | 'Trader'
  | 'Wizard'
  | 'Hunter'
  | 'Fisherman'
  | 'Artisan'
  | 'Innkeeper'
  | 'Master'
  | 'Laborer'
  | 'Wrestler'
  | 'Courtesan'
  | 'Entertainer'
  | 'Lady'
  | 'Exile'
  | 'YoungMaster'
  | 'Priest'
  | 'Bully'
  | 'Prisoner'
  | 'Criminal';

export type Gender = 'M' | 'F';

export type GeneralStats = {
  stamina: number;
  staminaMax: number;
  strength: number;
  strengthExp: number;
  skill: number;
  skillExp: number;
  intellect: number;
  intellectExp: number;
  righteousness: number;
  benevolence: number;
  courage: number;
  shipCount: number;
  swimSkill: number;
  popularity?: number;
};

export type General = {
  id: GeneralId;
  nameKo: string;
  affiliation: GeneralAffiliation;
  status: GeneralStatus;
  age: number;
  gender: Gender;
  loyalty: number;
  soldiers: number;
  stats: GeneralStats;
  tags?: string[];
};

export type Scenario = {
  id: ScenarioId;
  year: number;
  titleKo: string;
  factions: Faction[];
};

export type Phase = 'lobby' | 'in_game' | 'ended';

export type ProvinceId =
  | 'P01'
  | 'P02'
  | 'P03'
  | 'P04'
  | 'P05'
  | 'P06'
  | 'P07'
  | 'P08'
  | 'P09'
  | 'P10'
  | 'P11'
  | 'P12'
  | 'P13'
  | 'P14'
  | 'P15'
  | 'P16'
  | 'P17'
  | 'P18'
  | 'P19'
  | 'P20'
  | 'P21'
  | 'P22'
  | 'P23'
  | 'P24'
  | 'P25'
  | 'P26'
  | 'P27'
  | 'P28'
  | 'P29'
  | 'P30'
  | 'P31'
  | 'P32'
  | 'P33'
  | 'P34'
  | 'P35'
  | 'P36'
  | 'P37'
  | 'P38'
  | 'P39'
  | 'P40'
  | 'P41'
  | 'P42'
  | 'P43'
  | 'P44'
  | 'P45'
  | 'P46'
  | 'P47'
  | 'P48'
  | 'P49';

export type ProvinceState = {
  id: ProvinceId;
  number: number;
  nameKo: string;
  nameHan: string;
  weaponShop: boolean;
  shipyard: boolean;
  ownerId?: PlayerId;
};

export type StrategyActionType = 'REST' | 'DEVELOP' | 'HUNT' | 'EXPAND';

export type StrategyAction = {
  type: StrategyActionType;
  // MVP: EXPAND targets a specific province.
  targetProvinceId?: ProvinceId;
};

export type PlayerState = {
  id: PlayerId;
  name: string;
  heroId?: FactionId;
  heroNameKo?: string;
  gold: number;
  food: number;
  popularity: number;
  support: number;
  eliminated?: boolean;
};

export type GameState = {
  turnNumber: number;
  phase: 'strategy';
  timerEndsAtMs: number;
  players: Record<PlayerId, PlayerState>;
  provinces: Record<ProvinceId, ProvinceState>;
  // Kaifeng is the final objective.
  kaifengDefeatedBy?: PlayerId;
};

export type GameEvent =
  | { type: 'TURN_STARTED'; turnNumber: number; timerEndsAtMs: number }
  | { type: 'ACTION_SUBMITTED'; playerId: PlayerId; action: StrategyAction }
  | { type: 'TURN_RESOLVED'; turnNumber: number }
  | { type: 'PLAYER_RESOURCE_DELTA'; playerId: PlayerId; delta: Partial<Pick<PlayerState, 'gold' | 'food' | 'popularity' | 'support'>> }
  | { type: 'PROVINCE_CLAIMED'; playerId: PlayerId; provinceId: ProvinceId }
  | { type: 'WINNER'; playerId: PlayerId; reason: 'DEFEAT_KAIFENG' };

export type ServerToClientEvents = {
  roomUpdated: (payload: RoomSnapshot) => void;
  gameUpdated: (payload: { state: GameState; events: GameEvent[] }) => void;
  errorMessage: (message: string) => void;
};

export type ClientToServerEvents = {
  createRoom: (
    payload: { name: string },
    cb: (res: { ok: true; roomCode: RoomCode } | { ok: false; message: string }) => void
  ) => void;
  joinRoom: (payload: { roomCode: RoomCode; name: string }, cb: (res: { ok: true } | { ok: false; message: string }) => void) => void;
  leaveRoom: (cb?: () => void) => void;
  toggleReady: () => void;
  setScenario: (payload: { scenarioId: ScenarioId }, cb?: (res: { ok: true } | { ok: false; message: string }) => void) => void;
  selectHero: (payload: { heroId: FactionId }, cb?: (res: { ok: true } | { ok: false; message: string }) => void) => void;
  startGame: () => void;
  submitStrategyAction: (payload: { action: StrategyAction }, cb: (res: { ok: true } | { ok: false; message: string }) => void) => void;
};

export type RoomPlayerSnapshot = {
  id: PlayerId;
  name: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  heroId?: FactionId;
};

export type RoomSnapshot = {
  roomCode: RoomCode;
  phase: Phase;
  scenarioId: ScenarioId;
  players: RoomPlayerSnapshot[];
  inGameTurnNumber?: number;
  timerEndsAtMs?: number;
};
