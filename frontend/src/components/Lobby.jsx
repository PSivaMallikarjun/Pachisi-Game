import React, { useState } from 'react';
import {
  Globe,
  Users,
  Bot,
  User,
  Sparkles,
  Copy,
  Check,
  Play,
  Plus,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { ALL_COLORS, AVATAR_OPTIONS, COLOR_META } from '../constants/boardData';
import RulesModal from './RulesModal';

const DEFAULT_OFFLINE_SEATS = [
  { color: 'red', name: 'Player 1', is_ai: false, avatar: 'raja' },
  { color: 'yellow', name: 'Player 2', is_ai: false, avatar: 'rani' },
  { color: 'green', name: 'Bot Vikram', is_ai: true, avatar: 'senapati' },
  { color: 'blue', name: 'Bot Tara', is_ai: true, avatar: 'vidushaka' },
];

export default function Lobby({
  initialRoomCode = '',
  waitingState,
  localPlayerId,
  loading,
  error,
  onCreateOffline,
  onCreateOnline,
  onJoinOnline,
  onUpdateLobby,
  onLeaveLobby,
}) {
  const [tab, setTab] = useState(initialRoomCode ? 'join' : 'offline');
  const [showRules, setShowRules] = useState(false);
  const [copied, setCopied] = useState(false);

  // Offline setup
  const [playerCount, setPlayerCount] = useState(4);
  const [seats, setSeats] = useState(DEFAULT_OFFLINE_SEATS);

  // Shared rules config
  const [cowrieCount, setCowrieCount] = useState(6);
  const [firstPieceFree, setFirstPieceFree] = useState(true);
  const [teamMode, setTeamMode] = useState('ffa');

  // Online create/join
  const [onlineName, setOnlineName] = useState('Maharaja');
  const [onlineColor, setOnlineColor] = useState('red');
  const [onlineAvatar, setOnlineAvatar] = useState('raja');
  const [joinCode, setJoinCode] = useState(initialRoomCode);

  const activeOfflineSeats = seats.slice(0, playerCount).map((s, idx) => {
    // For 2 players, automatically place opposite each other (Red & Yellow) unless user customized
    if (playerCount === 2 && idx === 1 && s.color === 'green') {
      return { ...s, color: 'yellow' };
    }
    return s;
  });

  const handlePlayerCountChange = (count) => {
    setPlayerCount(count);
    if (count === 2) {
      setSeats((prev) => {
        const next = [...prev];
        next[0] = { ...next[0], color: 'red' };
        next[1] = { ...next[1], color: 'yellow' };
        return next;
      });
      setTeamMode('ffa');
    } else if (count === 3) {
      setSeats((prev) => {
        const next = [...prev];
        next[0] = { ...next[0], color: 'red' };
        next[1] = { ...next[1], color: 'green' };
        next[2] = { ...next[2], color: 'yellow' };
        return next;
      });
      setTeamMode('ffa');
    } else {
      setSeats((prev) => {
        const next = [...prev];
        next[0] = { ...next[0], color: 'red' };
        next[1] = { ...next[1], color: 'green' };
        next[2] = { ...next[2], color: 'yellow' };
        next[3] = { ...next[3], color: 'blue' };
        return next;
      });
    }
  };

  const updateSeat = (idx, patch) => {
    setSeats((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleCopyInvite = () => {
    if (!waitingState) return;
    const url = `${window.location.origin}?room=${waitingState.room_id}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // --- Waiting Room View for Online Multiplayer ---
  if (waitingState && waitingState.phase === 'lobby') {
    const playersList = waitingState.turn_order.map((c) => waitingState.players[c]);
    const me = Object.values(waitingState.players).find((p) => p.player_id === localPlayerId);
    const isHost = Boolean(me?.is_host);
    const openColors = ALL_COLORS.filter((c) => !waitingState.players[c]);

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          overflowY: 'auto',
        }}
      >
        <div className="glass-panel" style={{ width: '100%', maxWidth: '720px', borderRadius: '24px', padding: '28px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px' }}>
            <div>
              <span style={{ fontSize: '12px', color: '#ffd97d', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 700 }}>
                Online Royal Table
              </span>
              <h1 className="font-display" style={{ fontSize: '28px', color: '#fff', marginTop: '2px' }}>
                Room: <span style={{ color: '#ffd97d' }}>{waitingState.room_id}</span>
              </h1>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="ghost-btn"
                onClick={handleCopyInvite}
                style={{ padding: '10px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}
              >
                {copied ? <Check size={16} color="#5ce09e" /> : <Copy size={16} />}
                {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </button>
              <button
                className="ghost-btn"
                onClick={onLeaveLobby}
                style={{ padding: '10px 14px', borderRadius: '12px', fontSize: '13px' }}
              >
                Leave
              </button>
            </div>
          </div>

          {error && (
            <div style={{ background: 'rgba(224,62,77,0.2)', border: '1px solid #e03e4d', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontSize: '13px' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '22px' }}>
            {ALL_COLORS.map((color) => {
              const p = waitingState.players[color];
              const meta = COLOR_META[color];
              return (
                <div
                  key={color}
                  style={{
                    borderRadius: '14px',
                    padding: '14px',
                    background: p ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)',
                    border: `1.5px solid ${p ? meta.hex : 'rgba(255,255,255,0.1)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: meta.hex,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        color: '#fff',
                      }}
                    >
                      {p ? (p.is_ai ? <Bot size={18} /> : <User size={18} />) : '?'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>
                        {p ? p.name : `Open (${meta.name})`}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {p ? `${p.avatar.toUpperCase()} ${p.is_host ? '• Host' : p.is_ai ? '• AI Bot' : '• Joined'}` : 'Waiting for player...'}
                      </div>
                    </div>
                  </div>
                  {isHost && !p && (
                    <button
                      className="ghost-btn"
                      onClick={() => onUpdateLobby({ add_ai_color: color })}
                      style={{ padding: '6px 10px', borderRadius: '8px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Plus size={14} /> AI
                    </button>
                  )}
                  {isHost && p && !p.is_host && (
                    <button
                      className="ghost-btn"
                      onClick={() => onUpdateLobby({ remove_color: color })}
                      style={{ padding: '6px', borderRadius: '8px' }}
                      title="Remove player"
                    >
                      <Trash2 size={14} color="#ff7b88" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '18px' }}>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              {playersList.length} / 4 Players Seated • {waitingState.rules.cowrie_count} Cowries •{' '}
              {waitingState.rules.team_mode === 'teams' && playersList.length === 4 ? '2v2 Teams' : 'Free-for-All'}
              {openColors.length > 0 && isHost && ' • Add AI bots or share link'}
            </div>
            {isHost ? (
              <button
                className="gold-btn"
                disabled={playersList.length < 2 || loading}
                onClick={() => onUpdateLobby({ start_game: true })}
                style={{ padding: '12px 24px', borderRadius: '14px', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Play size={18} /> Start 3D Match
              </button>
            ) : (
              <div style={{ color: '#ffd97d', fontSize: '14px', fontWeight: 600 }}>
                Waiting for host to start the game...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Main Landing Lobby ---
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div className="glass-panel" style={{ width: '100%', maxWidth: '820px', borderRadius: '26px', padding: '28px 32px' }}>
        {/* Header */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ffd97d', fontSize: '12px', fontWeight: 700, letterSpacing: '1.6px', textTransform: 'uppercase' }}>
              <Sparkles size={15} /> Ancient Indian Royal Board Game
            </div>
            <h1 className="font-display" style={{ fontSize: '34px', fontWeight: 800, color: '#fff', lineHeight: 1.15, marginTop: '4px' }}>
              Pachisi <span style={{ color: '#ffd97d' }}>3D</span> • పచ్చిసి
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Virtual 3D dolls tossing cowrie shells around the royal cross board — online or offline!
            </p>
          </div>
          <button
            className="ghost-btn"
            onClick={() => setShowRules(true)}
            style={{ padding: '10px 14px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}
          >
            <BookOpen size={16} color="#ffd97d" /> Rules / నియమాలు
          </button>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '22px' }}>
          {[
            { id: 'offline', label: 'Offline / Local', sub: '2-4 Players & AI', icon: Users },
            { id: 'create', label: 'Create Online', sub: 'Host & Invite Friends', icon: Globe },
            { id: 'join', label: 'Join Online', sub: 'Enter Room Code', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  cursor: 'pointer',
                  background: active ? 'rgba(245, 196, 81, 0.16)' : 'rgba(255,255,255,0.04)',
                  border: active ? '1.5px solid #ffd97d' : '1px solid rgba(255,255,255,0.1)',
                  color: '#fff',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: active ? '#ffd97d' : '#fff' }}>
                  <Icon size={16} /> {item.label}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>{item.sub}</div>
              </button>
            );
          })}
        </div>

        {error && (
          <div style={{ background: 'rgba(224,62,77,0.2)', border: '1px solid #e03e4d', padding: '10px 14px', borderRadius: '12px', marginBottom: '16px', fontSize: '13px', color: '#ffd1d6' }}>
            {error}
          </div>
        )}

        {/* TAB 1: OFFLINE / LOCAL PASS & PLAY */}
        {tab === 'offline' && (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  Number of Players (ఎంతమంది ఆడుతున్నారు?)
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      onClick={() => handlePlayerCountChange(n)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '13px',
                        background: playerCount === n ? '#ffd97d' : 'rgba(255,255,255,0.06)',
                        color: playerCount === n ? '#1f1205' : '#fff',
                        border: '1px solid rgba(245,196,81,0.3)',
                      }}
                    >
                      {n} Players
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                    Cowries (గవ్వలు)
                  </label>
                  <select
                    value={cowrieCount}
                    onChange={(e) => setCowrieCount(Number(e.target.value))}
                    style={{
                      background: '#22152b',
                      color: '#fff',
                      border: '1px solid var(--border-gold)',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      fontSize: '13px',
                    }}
                  >
                    <option value={6}>6 Cowries (Classic)</option>
                    <option value={7}>7 Cowries (Regional)</option>
                  </select>
                </div>

                {playerCount === 4 && (
                  <div>
                    <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                      Match Style
                    </label>
                    <select
                      value={teamMode}
                      onChange={(e) => setTeamMode(e.target.value)}
                      style={{
                        background: '#22152b',
                        color: '#fff',
                        border: '1px solid var(--border-gold)',
                        borderRadius: '10px',
                        padding: '8px 12px',
                        fontSize: '13px',
                      }}
                    >
                      <option value="ffa">Free-For-All (1v1v1v1)</option>
                      <option value="teams">2v2 Royal Teams</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Seat Role Customization */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '18px' }}>
              {activeOfflineSeats.map((seat, idx) => {
                const meta = COLOR_META[seat.color];
                return (
                  <div
                    key={idx}
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: `1.5px solid ${meta.hex}`,
                      borderRadius: '14px',
                      padding: '12px 14px',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 800, color: meta.light, textTransform: 'uppercase' }}>
                        Seat {idx + 1} • {meta.name}
                      </span>
                      <button
                        onClick={() => updateSeat(idx, { is_ai: !seat.is_ai })}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          background: seat.is_ai ? 'rgba(47,128,237,0.25)' : 'rgba(34,168,102,0.25)',
                          color: '#fff',
                          border: `1px solid ${seat.is_ai ? '#2f80ed' : '#22a866'}`,
                        }}
                      >
                        {seat.is_ai ? <Bot size={13} /> : <User size={13} />}
                        {seat.is_ai ? 'AI Bot' : 'Human'}
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <input
                        type="text"
                        value={seat.name}
                        maxLength={20}
                        onChange={(e) => updateSeat(idx, { name: e.target.value })}
                        placeholder="Player Name"
                        style={{
                          background: '#190f20',
                          color: '#fff',
                          border: '1px solid rgba(255,255,255,0.16)',
                          borderRadius: '8px',
                          padding: '7px 10px',
                          fontSize: '13px',
                        }}
                      />
                      <select
                        value={seat.avatar}
                        onChange={(e) => updateSeat(idx, { avatar: e.target.value })}
                        style={{
                          background: '#190f20',
                          color: '#fff',
                          border: '1px solid rgba(255,255,255,0.16)',
                          borderRadius: '8px',
                          padding: '7px 10px',
                          fontSize: '13px',
                        }}
                      >
                        {AVATAR_OPTIONS.map((av) => (
                          <option key={av.id} value={av.id}>{av.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={firstPieceFree}
                  onChange={(e) => setFirstPieceFree(e.target.checked)}
                />
                Allow 1st pawn to enter on any cowrie throw (Faster start)
              </label>
              <button
                className="gold-btn"
                disabled={loading}
                onClick={() =>
                  onCreateOffline({
                    seats: activeOfflineSeats.map((s) => ({ ...s, name: s.name.trim() || 'Player' })),
                    rules: {
                      cowrie_count: cowrieCount,
                      first_piece_free: firstPieceFree,
                      team_mode: teamMode,
                    },
                  })
                }
                style={{ padding: '13px 28px', borderRadius: '14px', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Play size={18} /> {loading ? 'Preparing Board...' : 'Start Local 3D Game'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: CREATE ONLINE ROOM */}
        {tab === 'create' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  Your Name
                </label>
                <input
                  type="text"
                  value={onlineName}
                  maxLength={20}
                  onChange={(e) => setOnlineName(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#fff',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  Your Color / Seat
                </label>
                <select
                  value={onlineColor}
                  onChange={(e) => setOnlineColor(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#fff',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                >
                  {ALL_COLORS.map((c) => (
                    <option key={c} value={c}>{COLOR_META[c].name} ({COLOR_META[c].telugu})</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  3D Virtual Doll Style
                </label>
                <select
                  value={onlineAvatar}
                  onChange={(e) => setOnlineAvatar(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#fff',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                >
                  {AVATAR_OPTIONS.map((av) => (
                    <option key={av.id} value={av.id}>{av.label} — {av.desc}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center' }}>
              <select
                value={cowrieCount}
                onChange={(e) => setCowrieCount(Number(e.target.value))}
                style={{
                  background: '#190f20',
                  color: '#fff',
                  border: '1px solid var(--border-gold)',
                  borderRadius: '10px',
                  padding: '9px 12px',
                  fontSize: '13px',
                }}
              >
                <option value={6}>6 Cowries (Classic)</option>
                <option value={7}>7 Cowries (Regional)</option>
              </select>

              <select
                value={teamMode}
                onChange={(e) => setTeamMode(e.target.value)}
                style={{
                  background: '#190f20',
                  color: '#fff',
                  border: '1px solid var(--border-gold)',
                  borderRadius: '10px',
                  padding: '9px 12px',
                  fontSize: '13px',
                }}
              >
                <option value="ffa">Free-For-All</option>
                <option value="teams">2v2 Teams (when 4 players)</option>
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--text-muted)' }}>
                <input
                  type="checkbox"
                  checked={firstPieceFree}
                  onChange={(e) => setFirstPieceFree(e.target.checked)}
                />
                1st pawn enters on any throw
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="gold-btn"
                disabled={loading || !onlineName.trim()}
                onClick={() =>
                  onCreateOnline({
                    host_name: onlineName.trim(),
                    host_color: onlineColor,
                    host_avatar: onlineAvatar,
                    rules: {
                      cowrie_count: cowrieCount,
                      first_piece_free: firstPieceFree,
                      team_mode: teamMode,
                    },
                  })
                }
                style={{ padding: '13px 28px', borderRadius: '14px', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Globe size={18} /> {loading ? 'Creating Room...' : 'Create Online Room'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: JOIN ONLINE ROOM */}
        {tab === 'join' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  Room Code
                </label>
                <input
                  type="text"
                  value={joinCode}
                  maxLength={8}
                  placeholder="e.g. PACH42"
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#ffd97d',
                    fontWeight: 800,
                    letterSpacing: '2px',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '15px',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  Your Name
                </label>
                <input
                  type="text"
                  value={onlineName}
                  maxLength={20}
                  onChange={(e) => setOnlineName(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#fff',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  3D Virtual Doll Style
                </label>
                <select
                  value={onlineAvatar}
                  onChange={(e) => setOnlineAvatar(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#190f20',
                    color: '#fff',
                    border: '1px solid var(--border-gold)',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    fontSize: '14px',
                  }}
                >
                  {AVATAR_OPTIONS.map((av) => (
                    <option key={av.id} value={av.id}>{av.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="gold-btn"
                disabled={loading || !joinCode.trim() || !onlineName.trim()}
                onClick={() =>
                  onJoinOnline(joinCode.trim(), {
                    name: onlineName.trim(),
                    avatar: onlineAvatar,
                  })
                }
                style={{ padding: '13px 28px', borderRadius: '14px', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Play size={18} /> {loading ? 'Joining...' : 'Join Online Table'}
              </button>
            </div>
          </div>
        )}
      </div>

      {showRules && <RulesModal onClose={() => setShowRules(false)} cowrieCount={cowrieCount} />}
    </div>
  );
}
