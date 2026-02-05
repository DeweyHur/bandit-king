export type RoomCode = string;
export type PlayerId = string;

export type Phase = 'lobby' | 'in_game' | 'ended';

export type ProvinceId =
  | 'YUNZHOU'
  | 'JEZHOU'
  | 'DENGZHOU'
  | 'XUZHOU'
  | 'HENAN'
  | 'JIANGZHOU'
  | 'SHOUZHOU'
  | 'QINGZHOU'
  | 'KAIFENG';

export type ProvinceState = {
  id: ProvinceId;
  nameKo: string;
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
  startGame: () => void;
  submitStrategyAction: (payload: { action: StrategyAction }, cb: (res: { ok: true } | { ok: false; message: string }) => void) => void;
};

export type RoomPlayerSnapshot = {
  id: PlayerId;
  name: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
};

export type RoomSnapshot = {
  roomCode: RoomCode;
  phase: Phase;
  players: RoomPlayerSnapshot[];
  inGameTurnNumber?: number;
  timerEndsAtMs?: number;
};
