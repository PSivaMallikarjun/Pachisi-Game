import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { COLOR_META } from '../../constants/boardData';

function SingleCowrieShell({
  index,
  total,
  mouthUp,
  startPos,
  targetPos,
  targetYaw,
  animClockRef,
  isGrace,
}) {
  const groupRef = useRef();

  useFrame(() => {
    if (!groupRef.current) return;
    const elapsed = animClockRef.current;
    const duration = 0.92;
    const stagger = index * 0.035;
    const localT = Math.max(0, Math.min(1, (elapsed - stagger) / duration));

    // Parabolic flight + 2 crisp bounces
    const x = startPos[0] + (targetPos[0] - startPos[0]) * localT;
    const z = startPos[2] + (targetPos[2] - startPos[2]) * localT;

    let y = 0.14;
    if (localT < 0.62) {
      const f = localT / 0.62;
      y = startPos[1] * (1 - f) + 0.14 * f + Math.sin(f * Math.PI) * 2.1;
    } else if (localT < 0.84) {
      const f = (localT - 0.62) / 0.22;
      y = 0.14 + Math.sin(f * Math.PI) * 0.45;
    } else {
      const f = (localT - 0.84) / 0.16;
      y = 0.14 + Math.sin(f * Math.PI) * 0.14;
    }

    groupRef.current.position.set(x, y, z);

    // Tumble while in air, then settle cleanly with mouth-up (rotation.x = Math.PI) or mouth-down (rotation.x = 0)
    const targetRotX = mouthUp ? Math.PI : 0;
    if (localT < 1) {
      const spinRem = (1 - localT) * (10 + index * 2.1);
      groupRef.current.rotation.set(
        targetRotX + spinRem,
        targetYaw + spinRem * 0.7,
        spinRem * 0.45
      );
    } else {
      groupRef.current.rotation.set(targetRotX, targetYaw, 0);
    }
  });

  return (
    <group ref={groupRef} position={targetPos}>
      {/* Upper glossy speckled ivory shell dome (+Y) */}
      <mesh position={[0, 0.02, 0]} scale={[0.17, 0.1, 0.26]} castShadow>
        <sphereGeometry args={[1, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#f8eedc" roughness={0.22} metalness={0.05} />
      </mesh>
      {/* Warm golden-amber shell ridge */}
      <mesh position={[0, 0.08, 0]} scale={[0.1, 0.04, 0.18]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#d8b67b" roughness={0.35} />
      </mesh>

      {/* Flat underside (-Y) with iconic dark serrated mouth slit */}
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.16, 0.24, 1]}>
        <circleGeometry args={[1, 18]} />
        <meshStandardMaterial color="#fff8ea" roughness={0.35} />
      </mesh>
      {/* Mouth slit groove (visible when mouthUp = true!) */}
      <mesh position={[0, -0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.045, 0.36]} />
        <meshBasicMaterial color="#2a160c" />
      </mesh>
      {/* Glowing ring under mouth-up shells once settled */}
      {mouthUp && (
        <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.29, 20]} />
          <meshBasicMaterial color={isGrace ? '#ffd97d' : '#ffcf6e'} transparent opacity={0.75} />
        </mesh>
      )}
    </group>
  );
}

export default function Cowries3D({ lastThrow, throwColor, throwSeq }) {
  const animClockRef = useRef(10); // Start settled if no new throw
  const lastSeenSeq = useRef(0);

  if (throwSeq !== lastSeenSeq.current) {
    lastSeenSeq.current = throwSeq;
    animClockRef.current = 0;
  }

  useFrame((_, delta) => {
    if (animClockRef.current < 3) {
      animClockRef.current += delta;
    }
  });

  const shells = lastThrow?.shells || [];

  const layout = useMemo(() => {
    const meta = COLOR_META[throwColor || 'red'];
    const startPos = [meta.seatPos[0] * 0.65, 2.5, meta.seatPos[2] * 0.65];

    return shells.map((mouthUp, i) => {
      const angle = (i / Math.max(1, shells.length)) * Math.PI * 2 + (throwSeq % 5) * 0.4;
      const radius = i === 6 ? 0.1 : 0.72 + (i % 2) * 0.24;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      const targetYaw = angle + 0.5;
      return {
        key: `${throwSeq}-${i}`,
        mouthUp,
        startPos,
        targetPos: [tx, 0.14, tz],
        targetYaw,
      };
    });
  }, [shells, throwColor, throwSeq]);

  if (!lastThrow || shells.length === 0) return null;

  return (
    <group>
      {layout.map((item, i) => (
        <SingleCowrieShell
          key={item.key}
          index={i}
          total={layout.length}
          mouthUp={item.mouthUp}
          startPos={item.startPos}
          targetPos={item.targetPos}
          targetYaw={item.targetYaw}
          animClockRef={animClockRef}
          isGrace={lastThrow.is_grace}
        />
      ))}
    </group>
  );
}
