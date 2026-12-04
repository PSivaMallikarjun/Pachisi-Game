import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import Board3D from './Board3D';
import Avatar3D from './Avatar3D';
import Cowries3D from './Cowries3D';
import Pawn3D from './Pawn3D';
import { COLOR_META, getPawnRenderCoord } from '../../constants/boardData';

function CameraController({ preset, activeColor }) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const targetPos = useRef(new THREE.Vector3(0, 17, 17));
  const animating = useRef(false);

  useEffect(() => {
    if (preset === 'top') {
      targetPos.current.set(0, 24.5, 0.01);
    } else if (preset === 'player' && activeColor && COLOR_META[activeColor]) {
      const [cx, cy, cz] = COLOR_META[activeColor].cameraPos;
      targetPos.current.set(cx, cy, cz);
    } else {
      targetPos.current.set(0, 17, 17.5);
    }
    animating.current = true;
  }, [preset, activeColor]);

  useFrame(() => {
    if (animating.current) {
      camera.position.lerp(targetPos.current, 0.08);
      if (camera.position.distanceTo(targetPos.current) < 0.08) {
        animating.current = false;
      }
    }
    if (controlsRef.current) {
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      minDistance={9}
      maxDistance={32}
      maxPolarAngle={Math.PI / 2.2}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
}

function VictoryConfetti({ active }) {
  const groupRef = useRef();
  const particles = useMemo(() => {
    const colors = ['#ffd97d', '#ff4757', '#2ed573', '#1e90ff', '#ffa502'];
    return Array.from({ length: 65 }, (_, i) => ({
      id: i,
      x: (Math.random() - 0.5) * 14,
      y: 4 + Math.random() * 10,
      z: (Math.random() - 0.5) * 14,
      speed: 1.5 + Math.random() * 2.5,
      spin: Math.random() * 6,
      color: colors[i % colors.length],
    }));
  }, []);

  useFrame(({ clock }, delta) => {
    if (!active || !groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((mesh, idx) => {
      const p = particles[idx];
      mesh.position.y -= p.speed * delta;
      if (mesh.position.y < 0.2) mesh.position.y = 12;
      mesh.rotation.x = t * p.spin;
      mesh.rotation.y = t * (p.spin * 0.7);
    });
  });

  if (!active) return null;

  return (
    <group ref={groupRef}>
      {particles.map((p) => (
        <mesh key={p.id} position={[p.x, p.y, p.z]}>
          <boxGeometry args={[0.18, 0.04, 0.18]} />
          <meshStandardMaterial color={p.color} emissive={p.color} emissiveIntensity={0.45} />
        </mesh>
      ))}
    </group>
  );
}

export default function PachisiScene({
  gameState,
  cameraPreset,
  selectedThrowId,
  selectedPawnId,
  throwAnim,
  cheerColor,
  recentEmotes,
  canAct,
  onSelectPawn,
  onExecuteMove,
}) {
  const activeColor = gameState.turn_order[gameState.current_turn_index];

  // Collect all pawns & compute clean stack offsets when multiple pawns share one tile
  const { allPawns, stackOffsets } = useMemo(() => {
    const pawns = [];
    const cellGroups = new Map();

    Object.values(gameState.players).forEach((player) => {
      player.pawns.forEach((p) => {
        pawns.push(p);
        if (p.progress >= 1 && p.progress <= 83) {
          const [gx, gz] = getPawnRenderCoord(p.color, p.index, p.progress);
          const key = `${gx},${gz}`;
          if (!cellGroups.has(key)) cellGroups.set(key, []);
          cellGroups.get(key).push(p.id);
        }
      });
    });

    const offsets = {};
    cellGroups.forEach((ids) => {
      if (ids.length === 1) {
        offsets[ids[0]] = [0, 0];
      } else {
        const radius = ids.length === 2 ? 0.21 : 0.24;
        ids.forEach((id, idx) => {
          const angle = (idx / ids.length) * Math.PI * 2 + Math.PI / 4;
          offsets[id] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
        });
      }
    });

    return { allPawns: pawns, stackOffsets: offsets };
  }, [gameState.players]);

  const movablePawnIds = useMemo(() => {
    if (!canAct || gameState.turn_phase !== 'move') return new Set();
    const filtered = selectedThrowId
      ? gameState.valid_moves.filter((m) => m.throw_id === selectedThrowId)
      : gameState.valid_moves;
    return new Set(filtered.map((m) => m.pawn_id));
  }, [canAct, gameState.turn_phase, gameState.valid_moves, selectedThrowId]);

  const highlightedTargets = useMemo(() => {
    if (!canAct || gameState.turn_phase !== 'move') return [];
    const relevantMoves = gameState.valid_moves.filter((m) => {
      if (selectedPawnId && m.pawn_id !== selectedPawnId) return false;
      if (selectedThrowId && m.throw_id !== selectedThrowId) return false;
      return true;
    });
    if (!selectedPawnId) return [];

    return relevantMoves.map((m) => {
      const [colorStr, idxStr] = m.pawn_id.split('-');
      const coord = getPawnRenderCoord(colorStr, parseInt(idxStr, 10), m.to_progress);
      return {
        key: `${m.pawn_id}-${m.throw_id}`,
        coord,
        isCapture: m.will_capture.length > 0,
        move: m,
      };
    });
  }, [canAct, gameState.turn_phase, gameState.valid_moves, selectedPawnId, selectedThrowId]);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 17, 17.5], fov: 44, near: 0.5, far: 120 }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#120b16']} />
      <fog attach="fog" args={['#120b16', 28, 62]} />

      {/* Warm Royal Courtyard Lighting */}
      <ambientLight intensity={0.55} color="#ffebd2" />
      <hemisphereLight args={['#ffe8c8', '#2a1635', 0.55]} />
      <directionalLight
        position={[10, 22, 12]}
        intensity={1.35}
        color="#fff0d6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />
      <directionalLight position={[-12, 10, -10]} intensity={0.45} color="#8c6ef5" />

      <Stars radius={45} depth={25} count={900} factor={2.5} fade speed={0.4} />

      <CameraController preset={cameraPreset} activeColor={activeColor} />

      <Board3D
        highlightedTargets={highlightedTargets}
        onTargetClick={(move) => onExecuteMove?.(move.pawn_id, move.throw_id)}
      />

      {/* Seated 3D Virtual Character Dolls */}
      {Object.values(gameState.players).map((player) => (
        <Avatar3D
          key={player.color}
          player={player}
          isActive={gameState.phase === 'playing' && activeColor === player.color}
          isThrowing={throwAnim.color === player.color && throwAnim.active}
          isCheering={cheerColor === player.color || gameState.winner_color === player.color}
          recentEmote={recentEmotes[player.color]}
        />
      ))}

      {/* 3D Cowrie Shells */}
      <Cowries3D
        lastThrow={gameState.last_throw}
        throwColor={throwAnim.color || activeColor}
        throwSeq={throwAnim.seq}
      />

      {/* All Carved Pachisi Pawns */}
      {allPawns.map((pawn) => (
        <Pawn3D
          key={pawn.id}
          pawn={pawn}
          stackOffset={stackOffsets[pawn.id] || [0, 0]}
          isMovable={movablePawnIds.has(pawn.id)}
          isSelected={selectedPawnId === pawn.id}
          onSelect={onSelectPawn}
        />
      ))}

      <VictoryConfetti active={gameState.phase === 'finished'} />
    </Canvas>
  );
}
