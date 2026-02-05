import { useEffect, useMemo, useState } from 'react';
import type { AdjacencyMap, GameEvent, GameState, ProvinceId, RoomSnapshot, StrategyAction } from '@bk/shared';
import {
  DEFAULT_SCENARIO_ID,
  KAIFENG_PROVINCE_ID,
  PROVINCES,
  SCENARIOS,
  STARTING_PROVINCES,
  buildAdjacencyMap,
  getScenario,
  parseAdjacencyCsv
} from '@bk/shared';
import './App.css';
import { createSocket } from './lib/socket';

type View = 'home' | 'lobby' | 'game';

function formatMsLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${s}s`;
}

function App() {
  const serverUrl = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';
  const socket = useMemo(() => createSocket({ serverUrl }), [serverUrl]);

  const [connected, setConnected] = useState(socket.connected);
  const [connectionHint, setConnectionHint] = useState<string | null>(null);

  const [view, setView] = useState<View>('home');
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [eventLog, setEventLog] = useState<GameEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [action, setAction] = useState<StrategyAction>({ type: 'REST' });
  const scenario = useMemo(() => getScenario(room?.scenarioId ?? DEFAULT_SCENARIO_ID), [room?.scenarioId]);
  const [adjacency, setAdjacency] = useState<AdjacencyMap | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/adjecency.csv')
      .then((res) => res.text())
      .then((csv) => {
        if (!active) return;
        const rows = parseAdjacencyCsv(csv);
        setAdjacency(buildAdjacencyMap(rows));
      })
      .catch(() => {
        if (!active) return;
        setAdjacency(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onRoomUpdated(payload: RoomSnapshot) {
      setRoom(payload);
      if (payload.phase === 'lobby') setView('lobby');
      if (payload.phase === 'in_game') setView('game');
    }

    function onGameUpdated(payload: { state: GameState; events: GameEvent[] }) {
      setGame(payload.state);
      if (payload.events?.length) {
        setEventLog((prev) => [...payload.events, ...prev].slice(0, 50));
      }
      setView(payload.state.kaifengDefeatedBy ? 'game' : 'game');
    }

    function onErrorMessage(message: string) {
      setError(message);
      setTimeout(() => setError(null), 3000);
    }

    function onConnect() {
      setConnected(true);
      setConnectionHint(null);
    }

    function onDisconnect(reason: string) {
      setConnected(false);
      setConnectionHint(`disconnect: ${reason}`);
    }

    function onConnectError(err: Error) {
      setConnected(false);
      setConnectionHint(`connect_error: ${err.message}`);
    }

    socket.on('roomUpdated', onRoomUpdated);
    socket.on('gameUpdated', onGameUpdated);
    socket.on('errorMessage', onErrorMessage);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    return () => {
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('gameUpdated', onGameUpdated);
      socket.off('errorMessage', onErrorMessage);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.disconnect();
    };
  }, [socket]);

  const myClientId = useMemo(() => {
    // Same key as in getOrCreateClientId(). Kept local here to avoid re-import.
    return localStorage.getItem('bk_client_id') ?? '';
  }, []);

  const me = room?.players.find((p) => p.id === myClientId) ?? null;
  const isHost = !!me?.isHost;

  const timerLeft = game ? formatMsLeft(game.timerEndsAtMs - nowMs) : null;
  const winnerId = game?.kaifengDefeatedBy;

  const expandCandidates = useMemo(() => {
    if (!game || !adjacency) return PROVINCES.map((p) => p.id);
    const owned = Object.values(game.provinces)
      .filter((p) => p.ownerId === myClientId)
      .map((p) => p.id);

    if (owned.length === 0) return PROVINCES.map((p) => p.id);

    const candidateSet = new Set<ProvinceId>();
    for (const ownedId of owned) {
      const neighbors = adjacency[ownedId] ?? [];
      for (const neighbor of neighbors) candidateSet.add(neighbor);
    }

    return PROVINCES.map((p) => p.id).filter((id) => candidateSet.has(id));
  }, [adjacency, game, myClientId]);

  const defaultExpandTarget = expandCandidates[0] ?? STARTING_PROVINCES[0];

  async function createRoom() {
    setError(null);
    if (!connected) return setError('서버에 연결되지 않았어요. 잠시 후 다시 시도해 주세요.');
    if (!name.trim()) return setError('이름을 입력해 주세요.');

    socket.emit('createRoom', { name: name.trim() }, (res) => {
      if (res.ok) {
        setRoomCode(res.roomCode);
        setView('lobby');
      } else {
        setError(res.message);
      }
    });
  }

  async function joinRoom() {
    setError(null);
    if (!connected) return setError('서버에 연결되지 않았어요. 잠시 후 다시 시도해 주세요.');
    if (!name.trim()) return setError('이름을 입력해 주세요.');
    if (!roomCode.trim()) return setError('방 코드를 입력해 주세요.');

    socket.emit('joinRoom', { roomCode: roomCode.trim().toUpperCase(), name: name.trim() }, (res) => {
      if (res.ok) {
        setView('lobby');
      } else {
        setError(res.message);
      }
    });
  }

  function leaveRoom() {
    socket.emit('leaveRoom', () => {
      setRoom(null);
      setGame(null);
      setEventLog([]);
      setView('home');
    });
  }

  function submitAction() {
    if (!connected) return setError('서버에 연결되지 않았어요.');
    socket.emit('submitStrategyAction', { action }, (res) => {
      if (!res.ok) setError(res.message);
    });
  }

  function reconnectNow() {
    setError(null);
    setConnectionHint(null);
    socket.connect();
  }

  function selectHero(heroId: string) {
    if (!connected) return setError('서버에 연결되지 않았어요.');
    socket.emit('selectHero', { heroId }, (res) => {
      if (!res.ok) setError(res.message);
    });
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="title">수호전: 천명의 맹세 (MVP)</div>
        <div className="right">
          <span className={connected ? '' : 'muted'}>{connected ? '연결됨' : '연결 끊김'}</span>
          <span className="muted">서버:</span> <span>{serverUrl}</span>
          {!connected ? (
            <button className="secondary" onClick={reconnectNow} style={{ marginLeft: 8 }}>
              재연결
            </button>
          ) : null}
        </div>
      </header>

      {!connected && connectionHint ? <div className="toast">{connectionHint}</div> : null}

      {error ? <div className="toast">{error}</div> : null}

      {view === 'home' ? (
        <main className="card">
          <h1>실시간 턴제 FFA</h1>
          <p className="muted">2–4인. 개봉부(고구)를 먼저 무찌르면 승리.</p>

          <label>
            이름
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </label>

          <div className="row">
            <button onClick={createRoom}>
              방 만들기
            </button>
            <span className="muted">or</span>
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="ROOMCODE"
            />
            <button onClick={joinRoom}>
              참가
            </button>
          </div>
        </main>
      ) : null}

      {view === 'lobby' && room ? (
        <main className="card">
          <div className="row space">
            <h2>방 코드: {room.roomCode}</h2>
            <button className="secondary" onClick={leaveRoom}>
              나가기
            </button>
          </div>

          <div className="scenario">
            <h3>시나리오</h3>
            <div className="row">
              <select
                value={room.scenarioId}
                onChange={(e) => socket.emit('setScenario', { scenarioId: e.target.value }, (res) => {
                  if (!res.ok) setError(res.message);
                })}
                disabled={!isHost}
              >
                {SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.year}년 - {s.titleKo}
                  </option>
                ))}
              </select>
              {!isHost ? <span className="muted">방장만 변경 가능</span> : null}
            </div>

            <div className="scenario-list">
              <div>
                <div className="muted">플레이 가능</div>
                <ul>
                  {scenario.factions.filter((f) => f.playable).map((f) => (
                    <li key={f.id}>{f.nameKo}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="muted">플레이 불가</div>
                <ul>
                  {scenario.factions.filter((f) => !f.playable).map((f) => (
                    <li key={f.id}>{f.nameKo}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <h3>플레이어</h3>
          <ul className="list">
            {room.players.map((p) => (
              <li key={p.id}>
                <span className={p.connected ? '' : 'muted'}>
                  {p.name} {p.isHost ? '(방장)' : ''}
                </span>
                <span className="pill">
                  {p.heroId ? scenario.factions.find((f) => f.id === p.heroId)?.nameKo ?? '알 수 없음' : '영웅 미선택'}
                </span>
                <span className={p.ready ? 'pill ready' : 'pill'}>{p.ready ? '준비완료' : '대기중'}</span>
                {p.id === myClientId ? (
                  <select
                    value={p.heroId ?? ''}
                    onChange={(e) => selectHero(e.target.value)}
                    style={{ marginLeft: 8 }}
                  >
                    <option value="" disabled>
                      영웅 선택
                    </option>
                    {scenario.factions
                      .filter((f) => f.playable)
                      .map((f) => {
                        const takenByOther = room.players.some((rp) => rp.heroId === f.id && rp.id !== myClientId);
                        return (
                          <option key={f.id} value={f.id} disabled={takenByOther}>
                            {f.nameKo} {takenByOther ? '(선택됨)' : ''}
                          </option>
                        );
                      })}
                  </select>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="row">
            <button onClick={() => socket.emit('toggleReady')}>{me?.ready ? '준비해제' : '준비'}</button>
            {isHost ? (
              <button className="primary" onClick={() => socket.emit('startGame')}>
                시작
              </button>
            ) : null}
          </div>
        </main>
      ) : null}

      {view === 'game' && room && game ? (
        <main className="grid">
          <section className="card">
            <div className="row space">
              <h2>{game.turnNumber}월</h2>
              <div className="muted">남은 시간: {timerLeft}</div>
            </div>

            {winnerId ? (
              <div className="winner">
                승리: {room.players.find((p) => p.id === winnerId)?.name ?? winnerId}
              </div>
            ) : null}

            <h3>이번 달 명령</h3>
            <div className="row">
              <select
                value={action.type}
                onChange={(e) => {
                  const type = e.target.value as StrategyAction['type'];
                  setAction(type === 'EXPAND' ? { type, targetProvinceId: defaultExpandTarget } : { type });
                }}
              >
                <option value="REST">휴양</option>
                <option value="DEVELOP">개발</option>
                <option value="HUNT">사냥</option>
                <option value="EXPAND">확장</option>
              </select>

              {action.type === 'EXPAND' ? (
                <select
                  value={action.targetProvinceId ?? defaultExpandTarget}
                  onChange={(e) => setAction({ type: 'EXPAND', targetProvinceId: e.target.value as ProvinceId })}
                >
                  {PROVINCES.map((p) => {
                    const province = game.provinces[p.id];
                    const selectable = expandCandidates.includes(p.id);
                    return (
                      <option key={p.id} value={p.id} disabled={!selectable}>
                        {p.number}. {p.nameKo}
                        {p.id === KAIFENG_PROVINCE_ID ? ' (인기도 250+ 필요)' : ''}
                        {province?.ownerId ? ` - 점령됨` : ' - 중립'}
                      </option>
                    );
                  })}
                </select>
              ) : null}

              <button className="primary" onClick={submitAction} disabled={!!winnerId}>
                제출
              </button>

              <button className="secondary" onClick={leaveRoom}>
                나가기
              </button>
            </div>

            <h3>플레이어 상태</h3>
            <div className="table">
              <div className="thead">
                <div>이름</div>
                <div>영웅</div>
                <div>금</div>
                <div>식량</div>
                <div>지지도</div>
                <div>인기도</div>
              </div>
              {Object.values(game.players).map((p) => (
                <div className="trow" key={p.id}>
                  <div>{p.name}</div>
                  <div>{p.heroNameKo ?? '미지정'}</div>
                  <div>{p.gold}</div>
                  <div>{p.food}</div>
                  <div>{p.support}</div>
                  <div>{p.popularity}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>로그</h3>
            <ul className="log">
              {eventLog.map((e, idx) => (
                <li key={idx}>
                  <code>{JSON.stringify(e)}</code>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h3>지도 (부주 48)</h3>
            <div className="map-image">
              <img src="/map.jpg" alt="수호전 부주 지도" />
            </div>
            <div className="legend">
              <span className="badge weapon">무기점</span>
              <span className="badge ship">조선소</span>
              <span className="badge both">무기점+조선소</span>
            </div>
            <ul className="map-list">
              {PROVINCES.map((p) => {
                const province = game.provinces[p.id];
                const status = province?.ownerId ? '점령됨' : '중립';
                const shopClass = p.weaponShop && p.shipyard ? 'both' : p.weaponShop ? 'weapon' : p.shipyard ? 'ship' : 'none';
                const scenarioOwner = scenario.factions.find((f) => f.provinceNumbers?.includes(p.number));
                const ownerColor = scenarioOwner?.colorHex;
                return (
                  <li
                    key={p.id}
                    className="map-item"
                    style={{
                      borderColor: ownerColor ?? undefined,
                      background: ownerColor ? `${ownerColor}1f` : undefined
                    }}
                  >
                    <div className="map-title">
                      <span className="map-number">{p.number}</span>
                      <span className="map-name">{p.nameKo}</span>
                      <span className="map-han">{p.nameHan}</span>
                      {p.id === KAIFENG_PROVINCE_ID ? <span className="map-note">인기도 250+</span> : null}
                    </div>
                    <div className="map-meta">
                      <span className={`badge ${shopClass}`}>{shopClass === 'none' ? '시설 없음' : shopClass === 'both' ? '무기+조선' : p.weaponShop ? '무기점' : '조선소'}</span>
                      {scenarioOwner ? (
                        <span className="pill" style={{ borderColor: ownerColor, color: ownerColor }}>
                          {scenarioOwner.nameKo}
                        </span>
                      ) : (
                        <span className="pill muted">시나리오 미지정</span>
                      )}
                      <span className={province?.ownerId ? 'pill ready' : 'pill'}>{status}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      ) : null}
    </div>
  );
}

export default App;
