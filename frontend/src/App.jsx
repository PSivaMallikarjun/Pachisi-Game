import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildWebSocketUrl,
  createOfflineRoom,
  createOnlineRoom,
  joinOnlineRoom,
  updateLobbyConfig,
} from './api/client';
import {
  createLocalOfflineState,
  localApplyMove,
  localChooseAiMove,
  localPerformThrow,
  localRematchState,
} from './api/localFallbackEngine';
import { soundEngine } from './audio/soundEngine';
import Lobby from './components/Lobby';
import GameHUD from './components/GameHUD';
import PachisiScene from './components/scene/PachisiScene';

export default function App() {
  const initialRoomCode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase();
  }, []);

  const [gameState, setGameState] = useState(null);
  const [localPlayerId, setLocalPlayerId] = useState(null);
  const [usingLocalEngine, setUsingLocalEngine] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [cameraPreset, setCameraPreset] = useState('overview');
  const [muted, setMuted] = useState(false);
  const [selectedThrowId, setSelectedThrowId] = useState(null);
  const [selectedPawnId, setSelectedPawnId] = useState(null);

  const [throwAnim, setThrowAnim] = useState({ seq: 0, color: 'red', active: false });
  const [cheerColor, setCheerColor] = useState(null);
  const [recentEmotes, setRecentEmotes] = useState({});

  const wsRef = useRef(null);
  const prevEventsLen = useRef(0);

  // Clean up WebSocket on exit
  const disconnectWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  // Connect WebSocket whenever room_id + player_id is set (skipped in local fallback mode)
  useEffect(() => {
    if (!gameState?.room_id || usingLocalEngine) return;
    const url = buildWebSocketUrl(gameState.room_id, localPlayerId);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'error') {
        setError(msg.message);
        setTimeout(() => setError(''), 3500);
        return;
      }
      if (msg.state) {
        setGameState(msg.state);
      }
      if (msg.type === 'cowrie_throw') {
        soundEngine.playCowrieRattle();
        if (msg.throw?.is_grace) {
          setTimeout(() => soundEngine.playGraceChime(), 550);
        }
        setThrowAnim((prev) => ({ seq: prev.seq + 1, color: msg.color, active: true }));
        setTimeout(() => {
          setThrowAnim((prev) => ({ ...prev, active: false }));
        }, 1150);
      }
      if (msg.type === 'pawn_move') {
        if (msg.move?.will_capture?.length > 0) {
          soundEngine.playCapture();
          setCheerColor(msg.color);
          setTimeout(() => setCheerColor(null), 1800);
        }
        if (msg.state?.phase === 'finished') {
          soundEngine.playVictory();
        }
      }
    };

    ws.onerror = () => {
      setError('Connection hiccup — attempting to keep synced.');
    };

    return () => {
      ws.close();
    };
  }, [gameState?.room_id, localPlayerId, usingLocalEngine]);

  // Local fallback AI runner (used only when running static without FastAPI backend)
  useEffect(() => {
    if (!usingLocalEngine || !gameState || gameState.phase !== 'playing') return;
    const activeColor = gameState.turn_order[gameState.current_turn_index];
    const activePlayer = gameState.players[activeColor];
    if (!activePlayer?.is_ai) return;

    const timer = setTimeout(() => {
      if (gameState.turn_phase === 'throw') {
        const { state, throwRes, actorColor } = localPerformThrow(gameState);
        soundEngine.playCowrieRattle();
        if (throwRes?.is_grace) {
          setTimeout(() => soundEngine.playGraceChime(), 550);
        }
        setThrowAnim((prev) => ({ seq: prev.seq + 1, color: actorColor, active: true }));
        setTimeout(() => setThrowAnim((prev) => ({ ...prev, active: false })), 1150);
        setGameState(state);
      } else if (gameState.turn_phase === 'move' && gameState.valid_moves.length > 0) {
        const chosen = localChooseAiMove(gameState);
        const { state, moveRes, actorColor } = localApplyMove(gameState, chosen.pawn_id, chosen.throw_id);
        if (moveRes?.will_capture?.length > 0) {
          soundEngine.playCapture();
          setCheerColor(actorColor);
          setTimeout(() => setCheerColor(null), 1800);
        }
        if (state.phase === 'finished') {
          soundEngine.playVictory();
        }
        setGameState(state);
      }
    }, gameState.turn_phase === 'throw' ? 1050 : 950);

    return () => clearTimeout(timer);
  }, [usingLocalEngine, gameState]);

  // Keep selectedThrowId / selectedPawnId cleanly synced when valid_moves change
  useEffect(() => {
    if (!gameState || gameState.turn_phase !== 'move') {
      setSelectedThrowId(null);
      setSelectedPawnId(null);
      return;
    }
    const unused = gameState.pending_throws.filter((t) => !t.used);
    if (unused.length > 0 && !unused.some((t) => t.throw_id === selectedThrowId)) {
      setSelectedThrowId(unused[0].throw_id);
    }
    if (selectedPawnId && !gameState.valid_moves.some((m) => m.pawn_id === selectedPawnId)) {
      setSelectedPawnId(null);
    }
  }, [gameState, selectedThrowId, selectedPawnId]);

  // Detect new emotes in events to display speech bubbles above 3D avatars
  useEffect(() => {
    if (!gameState?.events) return;
    if (gameState.events.length > prevEventsLen.current) {
      const newOnes = gameState.events.slice(prevEventsLen.current);
      newOnes.forEach((ev) => {
        if (ev.kind === 'emote' && ev.color) {
          const textOnly = ev.message.includes(': ') ? ev.message.split(': ').slice(1).join(': ') : ev.message;
          setRecentEmotes((prev) => ({ ...prev, [ev.color]: textOnly }));
          setTimeout(() => {
            setRecentEmotes((prev) => {
              const copy = { ...prev };
              if (copy[ev.color] === textOnly) delete copy[ev.color];
              return copy;
            });
          }, 3500);
        }
      });
    }
    prevEventsLen.current = gameState.events.length;
  }, [gameState?.events]);

  const canAct = useMemo(() => {
    if (!gameState || gameState.phase !== 'playing') return false;
    const activeColor = gameState.turn_order[gameState.current_turn_index];
    const activePlayer = gameState.players[activeColor];
    if (!activePlayer || activePlayer.is_ai) return false;
    if (gameState.mode === 'offline') return true;
    return activePlayer.player_id === localPlayerId;
  }, [gameState, localPlayerId]);

  const handleCreateOffline = async (payload) => {
    setLoading(true);
    setError('');
    try {
      const data = await createOfflineRoom(payload);
      setUsingLocalEngine(false);
      setLocalPlayerId(data.player_id);
      setGameState(data.state);
    } catch {
      // Static hosting fallback (e.g., Vercel without separate WebSocket backend)
      const { state, playerId } = createLocalOfflineState(payload);
      setUsingLocalEngine(true);
      setLocalPlayerId(playerId);
      setGameState(state);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOnline = async (payload) => {
    setLoading(true);
    setError('');
    try {
      const data = await createOnlineRoom(payload);
      setUsingLocalEngine(false);
      setLocalPlayerId(data.player_id);
      setGameState(data.state);
      window.history.replaceState({}, '', `?room=${data.room_id}`);
    } catch (e) {
      setError(
        e.message?.includes('Failed to fetch') || e.message?.includes('404') || e.message?.includes('405')
          ? 'Online rooms require the FastAPI WebSocket backend (set VITE_API_URL or run locally). Offline 2-4 Player & AI mode works right here!'
          : e.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleJoinOnline = async (roomId, payload) => {
    setLoading(true);
    setError('');
    try {
      const data = await joinOnlineRoom(roomId, payload);
      setLocalPlayerId(data.player_id);
      setGameState(data.state);
      window.history.replaceState({}, '', `?room=${data.room_id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateLobby = async (patch) => {
    if (!gameState) return;
    setLoading(true);
    setError('');
    try {
      const data = await updateLobbyConfig(gameState.room_id, {
        player_id: localPlayerId,
        ...patch,
      });
      setGameState(data.state);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const sendAction = useCallback((payload) => {
    if (usingLocalEngine) {
      setGameState((prev) => {
        if (!prev) return prev;
        if (payload.action === 'throw_cowries') {
          const { state, throwRes, actorColor } = localPerformThrow(prev);
          soundEngine.playCowrieRattle();
          if (throwRes?.is_grace) setTimeout(() => soundEngine.playGraceChime(), 550);
          setThrowAnim((p) => ({ seq: p.seq + 1, color: actorColor, active: true }));
          setTimeout(() => setThrowAnim((p) => ({ ...p, active: false })), 1150);
          return state;
        }
        if (payload.action === 'move_pawn') {
          const { state, moveRes, actorColor } = localApplyMove(prev, payload.pawn_id, payload.throw_id);
          if (moveRes?.will_capture?.length > 0) {
            soundEngine.playCapture();
            setCheerColor(actorColor);
            setTimeout(() => setCheerColor(null), 1800);
          }
          if (state.phase === 'finished') soundEngine.playVictory();
          return state;
        }
        if (payload.action === 'rematch') {
          return localRematchState(prev);
        }
        if (payload.action === 'emote') {
          const activeColor = prev.turn_order[prev.current_turn_index];
          setRecentEmotes((re) => ({ ...re, [activeColor]: payload.message }));
          setTimeout(() => {
            setRecentEmotes((re) => {
              const c = { ...re };
              if (c[activeColor] === payload.message) delete c[activeColor];
              return c;
            });
          }, 3500);
          return prev;
        }
        return prev;
      });
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, [usingLocalEngine]);

  const handleThrowCowries = useCallback(() => {
    if (!canAct) return;
    sendAction({ action: 'throw_cowries' });
  }, [canAct, sendAction]);

  const handleExecuteMove = useCallback((pawnId, throwId) => {
    if (!canAct) return;
    sendAction({ action: 'move_pawn', pawn_id: pawnId, throw_id: throwId });
    setSelectedPawnId(null);
  }, [canAct, sendAction]);

  const handleSelectPawn = useCallback((pawn) => {
    if (!canAct || !gameState) return;
    const movesForPawn = gameState.valid_moves.filter(
      (m) => m.pawn_id === pawn.id && (!selectedThrowId || m.throw_id === selectedThrowId)
    );
    if (movesForPawn.length === 1) {
      handleExecuteMove(movesForPawn[0].pawn_id, movesForPawn[0].throw_id);
    } else if (movesForPawn.length > 1) {
      setSelectedPawnId(pawn.id);
    } else {
      // Check across all throws
      const allForPawn = gameState.valid_moves.filter((m) => m.pawn_id === pawn.id);
      if (allForPawn.length === 1) {
        handleExecuteMove(allForPawn[0].pawn_id, allForPawn[0].throw_id);
      } else if (allForPawn.length > 1) {
        setSelectedPawnId(pawn.id);
      }
    }
  }, [canAct, gameState, selectedThrowId, handleExecuteMove]);

  const handleToggleMute = () => {
    soundEngine.muted = !muted;
    setMuted(!muted);
  };

  const handleExitToLobby = () => {
    disconnectWs();
    setUsingLocalEngine(false);
    setGameState(null);
    setLocalPlayerId(null);
    setError('');
    window.history.replaceState({}, '', window.location.pathname);
  };

  if (!gameState || gameState.phase === 'lobby') {
    return (
      <Lobby
        initialRoomCode={initialRoomCode}
        waitingState={gameState}
        localPlayerId={localPlayerId}
        loading={loading}
        error={error}
        onCreateOffline={handleCreateOffline}
        onCreateOnline={handleCreateOnline}
        onJoinOnline={handleJoinOnline}
        onUpdateLobby={handleUpdateLobby}
        onLeaveLobby={handleExitToLobby}
      />
    );
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <PachisiScene
        gameState={gameState}
        cameraPreset={cameraPreset}
        selectedThrowId={selectedThrowId}
        selectedPawnId={selectedPawnId}
        throwAnim={throwAnim}
        cheerColor={cheerColor}
        recentEmotes={recentEmotes}
        canAct={canAct}
        onSelectPawn={handleSelectPawn}
        onExecuteMove={handleExecuteMove}
      />

      <GameHUD
        gameState={gameState}
        localPlayerId={localPlayerId}
        canAct={canAct}
        cameraPreset={cameraPreset}
        muted={muted}
        selectedThrowId={selectedThrowId}
        selectedPawnId={selectedPawnId}
        onSetCameraPreset={setCameraPreset}
        onToggleMute={handleToggleMute}
        onSelectThrow={setSelectedThrowId}
        onThrowCowries={handleThrowCowries}
        onExecuteMove={handleExecuteMove}
        onSendEmote={(message) => sendAction({ action: 'emote', message })}
        onRematch={() => sendAction({ action: 'rematch' })}
        onExitToLobby={handleExitToLobby}
      />

      {error && (
        <div
          style={{
            position: 'fixed',
            top: '76px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            background: 'rgba(224,62,77,0.92)',
            color: '#fff',
            padding: '10px 18px',
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
