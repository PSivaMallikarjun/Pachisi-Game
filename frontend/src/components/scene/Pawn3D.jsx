import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { COLOR_META, getPawnRenderCoord } from '../../constants/boardData';
import { soundEngine } from '../../audio/soundEngine';

export default function Pawn3D({
  pawn,
  stackOffset = [0, 0],
  isMovable = false,
  isSelected = false,
  onSelect,
}) {
  const groupRef = useRef();
  const ringRef = useRef();
  const [hovered, setHovered] = useState(false);

  const meta = COLOR_META[pawn.color];

  // Track step-by-step visual progress so pawns hop along the exact path!
  const animState = useRef({
    currentProgress: pawn.progress,
    targetProgress: pawn.progress,
    stepStartProgress: pawn.progress,
    stepT: 1,
    wasCaptured: false,
    captureStartCoord: null,
  });

  if (animState.current.targetProgress !== pawn.progress) {
    const prev = animState.current.targetProgress;
    if (pawn.progress === 0 && prev > 0) {
      // Captured! Arc back from prev coord to start Charkoni
      animState.current.wasCaptured = true;
      animState.current.captureStartCoord = getPawnRenderCoord(pawn.color, pawn.index, prev);
      animState.current.stepT = 0;
    } else {
      animState.current.wasCaptured = false;
      if (animState.current.currentProgress === prev) {
        animState.current.stepStartProgress = prev;
      }
      animState.current.stepT = 0;
    }
    animState.current.targetProgress = pawn.progress;
  }

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return;
    const st = animState.current;
    const t = clock.getElapsedTime();

    let x = pawn.coord[0];
    let z = pawn.coord[1];
    let y = 0.08;

    if (st.wasCaptured) {
      st.stepT = Math.min(1, st.stepT + delta * 1.45);
      const end = getPawnRenderCoord(pawn.color, pawn.index, 0);
      const start = st.captureStartCoord || end;
      x = start[0] + (end[0] - start[0]) * st.stepT;
      z = start[1] + (end[1] - start[1]) * st.stepT;
      y = 0.08 + Math.sin(st.stepT * Math.PI) * 2.6;
      if (st.stepT >= 1) {
        st.wasCaptured = false;
        st.currentProgress = 0;
      }
    } else if (st.currentProgress < st.targetProgress) {
      // Hop square by square! Faster speed for long throws (e.g. 25)
      const remaining = st.targetProgress - st.currentProgress;
      const hopsPerSecond = remaining > 8 ? 22 : 10;
      st.stepT += delta * hopsPerSecond;

      while (st.stepT >= 1 && st.currentProgress < st.targetProgress) {
        st.currentProgress += 1;
        st.stepT -= 1;
        if (st.currentProgress === st.targetProgress || remaining <= 6) {
          soundEngine.playPawnStep();
        }
      }

      if (st.currentProgress >= st.targetProgress) {
        st.currentProgress = st.targetProgress;
        st.stepT = 1;
        const end = getPawnRenderCoord(pawn.color, pawn.index, st.targetProgress);
        x = end[0] + stackOffset[0];
        z = end[1] + stackOffset[1];
      } else {
        const fromC = getPawnRenderCoord(pawn.color, pawn.index, st.currentProgress);
        const toC = getPawnRenderCoord(pawn.color, pawn.index, st.currentProgress + 1);
        x = fromC[0] + (toC[0] - fromC[0]) * st.stepT + stackOffset[0];
        z = fromC[1] + (toC[1] - fromC[1]) * st.stepT + stackOffset[1];
        y = 0.08 + Math.sin(st.stepT * Math.PI) * 0.42;
      }
    } else {
      const resting = getPawnRenderCoord(pawn.color, pawn.index, pawn.progress);
      x = resting[0] + stackOffset[0];
      z = resting[1] + stackOffset[1];
      if (isMovable) {
        y = 0.14 + Math.abs(Math.sin(t * 4.5 + pawn.index)) * 0.14;
      }
    }

    groupRef.current.position.set(x, y, z);

    const targetScale = isSelected ? 1.22 : isMovable && hovered ? 1.16 : 1.0;
    groupRef.current.scale.lerp(
      { x: targetScale, y: targetScale, z: targetScale },
      0.2
    );

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 2.2;
    }
  });

  // Lathe profile for classic Indian wooden Pachisi goti (beehive pawn)
  const lathePoints = useMemo(() => {
    return [
      [0.0, 0.0],
      [0.24, 0.0],
      [0.26, 0.06],
      [0.22, 0.18],
      [0.18, 0.38],
      [0.12, 0.54],
      [0.07, 0.62],
      [0.1, 0.7],
      [0.04, 0.77],
      [0.0, 0.79],
    ].map(([r, y]) => ({ x: r, y }));
  }, []);

  const isHomebound = pawn.progress >= 76 && pawn.progress < 84;
  const isFinished = pawn.progress >= 84;

  return (
    <group
      ref={groupRef}
      position={[pawn.coord[0] + stackOffset[0], 0.08, pawn.coord[1] + stackOffset[1]]}
      onClick={(e) => {
        if (!isMovable) return;
        e.stopPropagation();
        onSelect?.(pawn);
      }}
      onPointerOver={(e) => {
        if (!isMovable) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Carved Pachisi Pawn Body */}
      <mesh castShadow receiveShadow>
        <latheGeometry args={[lathePoints, 20]} />
        <meshStandardMaterial
          color={meta.hex}
          roughness={0.28}
          metalness={0.18}
          emissive={isMovable ? meta.hex : '#000000'}
          emissiveIntensity={isMovable ? 0.35 : 0}
        />
      </mesh>

      {/* Brass Base Ring */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.255, 0.26, 0.07, 20]} />
        <meshStandardMaterial color="#f0c250" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Golden Top Finial */}
      <mesh position={[0, 0.72, 0]}>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color="#ffd97d" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Homebound Halo (returning along center column!) */}
      {isHomebound && (
        <mesh position={[0, 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.14, 0.02, 8, 20]} />
          <meshBasicMaterial color="#ffd97d" />
        </mesh>
      )}

      {/* Finished Star Glow */}
      {isFinished && (
        <mesh position={[0, 0.88, 0]}>
          <octahedronGeometry args={[0.09]} />
          <meshStandardMaterial color="#ffe89c" emissive="#ffd97d" emissiveIntensity={1.4} />
        </mesh>
      )}

      {/* Interactive Movable Selection Ring */}
      {isMovable && (
        <mesh ref={ringRef} position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.31, 0.4, 24]} />
          <meshBasicMaterial color={isSelected ? '#ffffff' : '#ffd97d'} transparent opacity={0.95} />
        </mesh>
      )}
    </group>
  );
}
