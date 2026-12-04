import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  Copy,
  Crown,
  LogOut,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  MessageSquare,
} from 'lucide-react';
import { COLOR_META, QUICK_EMOTES } from '../constants/boardData';
import RulesModal from './RulesModal';

export default function GameHUD({
  gameState,
  localPlayerId,
  canAct,
  cameraPreset,
  muted,
  selectedThrowId,
  selectedPawnId,
  onSetCameraPreset,
  onToggleMute,
  onSelectThrow,
  onThrowCowries,
  onExecuteMove,
  onSendEmote,
  onRematch,
  onExitToLobby,
}) {
  const [showRules, setShowRules] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeColor = gameState.turn_order[gameState.current_turn_index];
  const activePlayer = gameState.players[activeColor];
  const isMyTurn = canAct && gameState.phase === 'playing';
  const unusedThrows = gameState.pending_throws.filter((t) => !t.used);

  // Spacebar shortcut to throw cowries on your turn
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && isMyTurn && gameState.turn_phase === 'throw') {
        e.preventDefault();
        onThrowCowries();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn, gameState.turn_phase, onThrowCowries]);

  const handleCopyInvite = () => {
    const url = `${window.location.origin}?room=${gameState.room_id}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const selectedPawnMoves = selectedPawnId
    ? gameState.valid_moves.filter(
        (m) => m.pawn_id === selectedPawnId && (!selectedThrowId || m.throw_id === selectedThrowId)
      )
    : [];

  return (
    <>
      {/* TOP BAR */}
      <div
        style={{
          position: 'fixed',
          top: '14px',
          left: '16px',
          right: '16px',
          zIndex: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          pointerEvents: 'none',
        }}
      >
        <div
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            borderRadius: '14px',
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span className="font-display" style={{ fontWeight: 800, fontSize: '17px', color: '#ffd97d' }}>
            Pachisi 3D
          </span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {gameState.mode === 'online' ? `Room: ${gameState.room_id}` : 'Offline Table'}
          </span>
          {gameState.mode === 'online' && (
            <button
              className="ghost-btn"
              onClick={handleCopyInvite}
              style={{ padding: '4px 9px', borderRadius: '8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              {copied ? <Check size={12} color="#5ce09e" /> : <Copy size={12} />}
              {copied ? 'Copied' : 'Invite'}
            </button>
          )}
        </div>

        <div
          className="glass-panel"
          style={{
            pointerEvents: 'auto',
            borderRadius: '14px',
            padding: '6px 10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Camera size={14} color="#ffd97d" style={{ marginLeft: '4px' }} />
          {[
            { id: 'overview', label: '3D Angle' },
            { id: 'top', label: 'Top' },
            { id: 'player', label: 'Turn POV' },
          ].map((cam) => (
            <button
              key={cam.id}
              onClick={() => onSetCameraPreset(cam.id)}
              style={{
                padding: '5px 10px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                background: cameraPreset === cam.id ? 'rgba(245,196,81,0.25)' : 'transparent',
                color: cameraPreset === cam.id ? '#ffd97d' : 'var(--text-muted)',
                border: cameraPreset === cam.id ? '1px solid rgba(245,196,81,0.5)' : '1px solid transparent',
              }}
            >
              {cam.label}
            </button>
          ))}

          <div style={{ width: '1px', height: '18px', background: 'rgba(255,255,255,0.12)', margin: '0 4px' }} />

          <button
            className="ghost-btn"
            onClick={() => setShowLog((v) => !v)}
            style={{ padding: '6px 9px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
            title="Toggle Event Log"
          >
            <MessageSquare size={14} /> Log
          </button>
          <button
            className="ghost-btn"
            onClick={() => setShowRules(true)}
            style={{ padding: '6px 9px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}
            title="Pachisi Rules"
          >
            <BookOpen size={14} color="#ffd97d" />
          </button>
          <button
            className="ghost-btn"
            onClick={onToggleMute}
            style={{ padding: '6px 9px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}
            title={muted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {muted ? <VolumeX size={14} color="#ff7b88" /> : <Volume2 size={14} color="#5ce09e" />}
          </button>
          <button
            className="ghost-btn"
            onClick={onExitToLobby}
            style={{ padding: '6px 9px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}
            title="Leave Match"
          >
            <LogOut size={14} color="#ff7b88" />
          </button>
        </div>
      </div>

      {/* LEFT SIDEBAR: PLAYERS SCOREBOARD */}
      <div
        style={{
          position: 'fixed',
          top: '76px',
          left: '16px',
          zIndex: 18,
          display: 'grid',
          gap: '8px',
          width: '205px',
          pointerEvents: 'none',
        }}
      >
        {gameState.turn_order.map((color) => {
          const p = gameState.players[color];
          const meta = COLOR_META[color];
          const active = gameState.phase === 'playing' && activeColor === color;
          const isMe = p.player_id === localPlayerId && gameState.mode === 'online';
          return (
            <div
              key={color}
              className="glass-panel"
              style={{
                borderRadius: '12px',
                padding: '9px 12px',
                borderColor: active ? '#ffd97d' : meta.hex,
                borderWidth: active ? '2px' : '1px',
                boxShadow: active ? '0 0 18px rgba(255,217,125,0.3)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', overflow: 'hidden' }}>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: meta.hex,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontWeight: 700, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.name} {isMe ? '(You)' : ''}
                  </span>
                </div>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#ffd97d' }}>
                  {p.finished_count}/4
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>{p.is_ai ? 'AI Bot' : 'Human'} • {p.avatar}</span>
                <span>⚔️ {p.captures_made}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* RIGHT COLLAPSIBLE EVENT LOG */}
      {showLog && (
        <div
          className="glass-panel"
          style={{
            position: 'fixed',
            top: '76px',
            right: '16px',
            zIndex: 22,
            width: '280px',
            maxHeight: '320px',
            borderRadius: '14px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#ffd97d' }}>Match Log</div>
          <div style={{ overflowY: 'auto', display: 'grid', gap: '6px', fontSize: '12px' }}>
            {[...gameState.events].reverse().map((ev) => (
              <div
                key={ev.id}
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.04)',
                  borderLeft: `3px solid ${ev.color ? COLOR_META[ev.color].hex : '#ffd97d'}`,
                  color: ev.kind === 'capture' ? '#ff99a4' : ev.kind === 'grace' ? '#ffd97d' : '#eee',
                }}
              >
                {ev.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BOTTOM TURN & COWRIE ACTION BAR */}
      {gameState.phase === 'playing' && (
        <div
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 20,
            width: 'min(94vw, 660px)',
            display: 'grid',
            gap: '8px',
          }}
        >
          {/* Quick Emotes Row */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {QUICK_EMOTES.map((em) => (
              <button
                key={em}
                className="ghost-btn"
                onClick={() => onSendEmote(em)}
                style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px' }}
              >
                {em}
              </button>
            ))}
          </div>

          <div
            className="glass-panel"
            style={{
              borderRadius: '20px',
              padding: '14px 18px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            {/* Current Turn + Last Cowrie Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '14px',
                  height: '40px',
                  borderRadius: '8px',
                  background: COLOR_META[activeColor].hex,
                  boxShadow: `0 0 14px ${COLOR_META[activeColor].hex}`,
                }}
              />
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#fff' }}>
                  {activePlayer.name}&apos;s Turn{' '}
                  {isMyTurn && gameState.mode === 'online' ? '(Your Turn!)' : ''}
                </div>
                <div style={{ fontSize: '12px', color: '#ffd97d', marginTop: '2px' }}>
                  {gameState.turn_phase === 'throw'
                    ? activePlayer.is_ai
                      ? 'AI is preparing to toss cowries...'
                      : 'Toss the cowries! (Press Space or Click)'
                    : selectedPawnMoves.length > 1
                      ? 'Click a glowing destination square on the board!'
                      : 'Click any bouncing piece to move'}
                </div>
              </div>
            </div>

            {/* Right Controls: Throw Button or Pending Throws */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {gameState.last_throw && (
                <div
                  style={{
                    background: 'rgba(255,255,255,0.06)',
                    border: `1px solid ${gameState.last_throw.is_grace ? '#ffd97d' : 'rgba(255,255,255,0.15)'}`,
                    borderRadius: '12px',
                    padding: '6px 12px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {gameState.last_throw.mouth_up_count}/{gameState.last_throw.shells.length} Mouth-Up
                  </div>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffd97d' }}>
                    {gameState.last_throw.label}
                  </div>
                </div>
              )}

              {gameState.turn_phase === 'throw' ? (
                <button
                  className={`gold-btn ${isMyTurn ? 'pulse-gold' : ''}`}
                  disabled={!isMyTurn}
                  onClick={onThrowCowries}
                  style={{
                    padding: '12px 22px',
                    borderRadius: '14px',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Sparkles size={17} />
                  {isMyTurn ? 'Throw Cowries • గవ్వలు' : 'Waiting...'}
                </button>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  {unusedThrows.map((t) => {
                    const selected = selectedThrowId === t.throw_id;
                    return (
                      <button
                        key={t.throw_id}
                        onClick={() => onSelectThrow(t.throw_id)}
                        style={{
                          padding: '8px 13px',
                          borderRadius: '11px',
                          fontWeight: 800,
                          fontSize: '13px',
                          cursor: 'pointer',
                          background: selected ? '#ffd97d' : 'rgba(255,255,255,0.08)',
                          color: selected ? '#1f1205' : '#ffd97d',
                          border: '1.5px solid #ffd97d',
                        }}
                      >
                        +{t.value}
                      </button>
                    );
                  })}
                  {selectedPawnMoves.length > 0 && (
                    <button
                      className="gold-btn"
                      onClick={() => onExecuteMove(selectedPawnMoves[0].pawn_id, selectedPawnMoves[0].throw_id)}
                      style={{ padding: '9px 16px', borderRadius: '11px', fontSize: '13px' }}
                    >
                      Move +{gameState.pending_throws.find((t) => t.throw_id === selectedPawnMoves[0].throw_id)?.value}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY MODAL */}
      {gameState.phase === 'finished' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 40,
            background: 'rgba(10, 5, 16, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              maxWidth: '460px',
              width: '100%',
              borderRadius: '24px',
              padding: '30px',
              textAlign: 'center',
            }}
          >
            <div className="float-slow" style={{ display: 'inline-flex', padding: '16px', borderRadius: '50%', background: 'rgba(245,196,81,0.18)', border: '2px solid #ffd97d', marginBottom: '14px' }}>
              <Crown size={36} color="#ffd97d" />
            </div>
            <h2 className="font-display" style={{ fontSize: '28px', color: '#ffd97d' }}>
              Royal Victory!
            </h2>
            <p style={{ fontSize: '18px', fontWeight: 700, marginTop: '6px' }}>
              {gameState.winner_team
                ? gameState.winner_team
                : `${gameState.players[gameState.winner_color]?.name} Wins Pachisi!`}
            </p>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '6px', marginBottom: '22px' }}>
              All pawns reached the Charkoni Home in {gameState.turn_number} turns.
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
              <button
                className="gold-btn"
                onClick={onRematch}
                style={{ padding: '12px 22px', borderRadius: '14px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <RotateCcw size={16} /> Play Rematch
              </button>
              <button
                className="ghost-btn"
                onClick={onExitToLobby}
                style={{ padding: '12px 20px', borderRadius: '14px', fontSize: '14px' }}
              >
                Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {showRules && (
        <RulesModal
          onClose={() => setShowRules(false)}
          cowrieCount={gameState.rules.cowrie_count}
        />
      )}
    </>
  );
}
