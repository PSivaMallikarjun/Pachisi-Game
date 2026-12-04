import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { COLOR_META } from '../../constants/boardData';

export default function Avatar3D({
  player,
  isActive,
  isThrowing,
  isCheering,
  recentEmote,
}) {
  const rootRef = useRef();
  const torsoRef = useRef();
  const headRef = useRef();
  const rightArmRef = useRef();
  const leftArmRef = useRef();
  const auraRef = useRef();
  const throwAnimTime = useRef(0);
  const wasThrowing = useRef(false);

  const meta = COLOR_META[player.color];

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    if (isThrowing && !wasThrowing.current) {
      throwAnimTime.current = 0.001;
    }
    wasThrowing.current = isThrowing;

    if (throwAnimTime.current > 0) {
      throwAnimTime.current += delta;
      if (throwAnimTime.current > 1.2) {
        throwAnimTime.current = 0;
      }
    }

    const tt = throwAnimTime.current;

    // Gentle idle breathing
    const breath = Math.sin(t * 2.2 + player.seat_order * 1.3) * 0.035;
    if (torsoRef.current) {
      let leanX = isActive ? 0.12 : 0.02;
      if (tt > 0 && tt < 0.7) {
        leanX = 0.12 + Math.sin((tt / 0.7) * Math.PI) * 0.25;
      }
      torsoRef.current.rotation.x = leanX;
      torsoRef.current.position.y = 0.92 + breath;
    }

    // Root cheer bounce
    if (rootRef.current) {
      if (isCheering) {
        rootRef.current.position.y = Math.abs(Math.sin(t * 7)) * 0.25;
      } else {
        rootRef.current.position.y = 0;
      }
    }

    // Head looking slightly toward board
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.9 + player.seat_order) * 0.12;
      headRef.current.rotation.x = isActive ? 0.15 : 0.08;
    }

    // Right arm: shake & toss cowries ("parchis thipputhu")!
    if (rightArmRef.current) {
      if (isCheering) {
        rightArmRef.current.rotation.x = -2.4 + Math.sin(t * 10) * 0.3;
        rightArmRef.current.rotation.z = -0.35;
      } else if (tt > 0) {
        if (tt < 0.45) {
          // Circular wrist/arm shaking motion before release
          const shake = tt * 24;
          rightArmRef.current.rotation.x = -0.95 + Math.sin(shake) * 0.35;
          rightArmRef.current.rotation.z = -0.25 + Math.cos(shake) * 0.3;
        } else if (tt < 0.8) {
          // Forward release flick!
          const k = (tt - 0.45) / 0.35;
          rightArmRef.current.rotation.x = -0.95 + k * 0.75;
          rightArmRef.current.rotation.z = -0.15;
        } else {
          // Return smoothly to rest
          const k = (tt - 0.8) / 0.4;
          rightArmRef.current.rotation.x = -0.2 * (1 - k);
          rightArmRef.current.rotation.z = -0.15;
        }
      } else {
        rightArmRef.current.rotation.x = isActive ? -0.32 + Math.sin(t * 3) * 0.06 : -0.15;
        rightArmRef.current.rotation.z = -0.15;
      }
    }

    // Left arm
    if (leftArmRef.current) {
      if (isCheering) {
        leftArmRef.current.rotation.x = -2.4 + Math.cos(t * 10) * 0.3;
        leftArmRef.current.rotation.z = 0.35;
      } else {
        leftArmRef.current.rotation.x = isActive ? -0.25 : -0.12;
        leftArmRef.current.rotation.z = 0.15;
      }
    }

    // Active turn golden aura spin
    if (auraRef.current) {
      auraRef.current.rotation.z = t * 0.8;
    }
  });

  const skinTone = player.color === 'yellow' || player.color === 'green' ? '#d99b72' : '#c6865c';

  return (
    <group position={meta.seatPos} rotation={[0, meta.seatRotY, 0]}>
      {/* Royal Velvet Cushion (Gaddi) */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.35, 1.48, 0.36, 24]} />
        <meshStandardMaterial color={meta.dark} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.36, 0]} receiveShadow>
        <torusGeometry args={[1.28, 0.08, 12, 32]} />
        <meshStandardMaterial color="#f5c451" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* Active Turn Golden Mandala Ring */}
      {isActive && (
        <mesh ref={auraRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.55, 1.88, 32]} />
          <meshBasicMaterial color="#ffd97d" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Animated Character Doll ("Bomma") */}
      <group ref={rootRef}>
        {/* Cross-legged Dhoti / Robe Base */}
        <mesh position={[0, 0.5, 0.12]} scale={[1.15, 0.6, 0.95]} castShadow>
          <sphereGeometry args={[0.72, 20, 16]} />
          <meshStandardMaterial color="#f7eed7" roughness={0.75} />
        </mesh>

        {/* Torso + Sash */}
        <group ref={torsoRef} position={[0, 0.92, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.38, 0.46, 0.92, 20]} />
            <meshStandardMaterial color={meta.hex} roughness={0.6} />
          </mesh>
          {/* Gold Royal Angavastram Sash */}
          <mesh position={[0, 0.04, 0.02]} rotation={[0, 0, 0.45]}>
            <torusGeometry args={[0.41, 0.065, 10, 24]} />
            <meshStandardMaterial color="#f5c451" metalness={0.65} roughness={0.3} />
          </mesh>

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.48, 0.34, 0.05]}>
            <mesh position={[0, -0.28, 0.12]} rotation={[0.4, 0, 0]} castShadow>
              <capsuleGeometry args={[0.11, 0.38, 8, 12]} />
              <meshStandardMaterial color={meta.hex} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.52, 0.28]} castShadow>
              <sphereGeometry args={[0.11, 12, 12]} />
              <meshStandardMaterial color={skinTone} roughness={0.6} />
            </mesh>
          </group>

          {/* Right Arm (Throwing Hand) */}
          <group ref={rightArmRef} position={[0.48, 0.34, 0.05]}>
            <mesh position={[0, -0.28, 0.12]} rotation={[0.4, 0, 0]} castShadow>
              <capsuleGeometry args={[0.11, 0.38, 8, 12]} />
              <meshStandardMaterial color={meta.hex} roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.52, 0.28]} castShadow>
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial color={skinTone} roughness={0.6} />
            </mesh>
          </group>

          {/* Head */}
          <group ref={headRef} position={[0, 0.74, 0.04]}>
            <mesh castShadow>
              <sphereGeometry args={[0.34, 20, 20]} />
              <meshStandardMaterial color={skinTone} roughness={0.55} />
            </mesh>
            {/* Eyes */}
            <mesh position={[-0.12, 0.04, 0.3]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color="#1a1118" roughness={0.2} />
            </mesh>
            <mesh position={[0.12, 0.04, 0.3]}>
              <sphereGeometry args={[0.045, 10, 10]} />
              <meshStandardMaterial color="#1a1118" roughness={0.2} />
            </mesh>
            {/* Tilak on forehead */}
            <mesh position={[0, 0.14, 0.32]}>
              <boxGeometry args={[0.04, 0.09, 0.03]} />
              <meshStandardMaterial color="#ffcf54" emissive="#e0531c" emissiveIntensity={0.4} />
            </mesh>

            {/* Headgear by AvatarStyle */}
            {player.avatar === 'raja' && (
              <group position={[0, 0.22, 0]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.38, 0.35, 0.24, 20]} />
                  <meshStandardMaterial color={meta.hex} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0.14, 0]}>
                  <torusGeometry args={[0.33, 0.055, 10, 24]} />
                  <meshStandardMaterial color="#ffd97d" metalness={0.8} roughness={0.2} />
                </mesh>
                {/* Kalgi jewel */}
                <mesh position={[0, 0.28, 0.26]} rotation={[-0.25, 0, 0]}>
                  <coneGeometry args={[0.08, 0.24, 10]} />
                  <meshStandardMaterial color="#ffe49e" metalness={0.9} roughness={0.15} />
                </mesh>
              </group>
            )}

            {player.avatar === 'rani' && (
              <group position={[0, 0.25, -0.02]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.28, 0.34, 0.2, 8]} />
                  <meshStandardMaterial color="#ffd97d" metalness={0.85} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0.16, 0]}>
                  <octahedronGeometry args={[0.09]} />
                  <meshStandardMaterial color={meta.light} emissive={meta.hex} emissiveIntensity={0.6} />
                </mesh>
              </group>
            )}

            {player.avatar === 'senapati' && (
              <group position={[0, 0.2, 0]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                  <meshStandardMaterial color="#d49b35" metalness={0.8} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.35, -0.05]} rotation={[-0.4, 0, 0]}>
                  <boxGeometry args={[0.08, 0.28, 0.38]} />
                  <meshStandardMaterial color={meta.hex} roughness={0.5} />
                </mesh>
              </group>
            )}

            {player.avatar === 'vidushaka' && (
              <group position={[0, 0.22, 0]}>
                <mesh castShadow>
                  <coneGeometry args={[0.34, 0.42, 16]} />
                  <meshStandardMaterial color={meta.hex} roughness={0.55} />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <sphereGeometry args={[0.08, 12, 12]} />
                  <meshStandardMaterial color="#ffd97d" metalness={0.85} roughness={0.2} />
                </mesh>
              </group>
            )}
          </group>
        </group>
      </group>

      {/* Floating Player Label & Emote Bubble */}
      <Html position={[0, 2.75, 0]} center distanceFactor={18} zIndexRange={[10, 0]}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {recentEmote && (
            <div
              style={{
                background: 'rgba(255, 244, 212, 0.96)',
                color: '#1e1024',
                padding: '4px 10px',
                borderRadius: '14px',
                fontSize: '12px',
                fontWeight: 700,
                boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
                whiteSpace: 'nowrap',
              }}
            >
              {recentEmote}
            </div>
          )}
          <div
            style={{
              background: isActive ? 'rgba(34, 18, 42, 0.94)' : 'rgba(18, 11, 22, 0.84)',
              border: `2px solid ${isActive ? '#ffd97d' : meta.hex}`,
              borderRadius: '12px',
              padding: '4px 10px',
              color: '#fdf6e9',
              fontSize: '12px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: isActive ? '0 0 16px rgba(255, 217, 125, 0.55)' : '0 4px 12px rgba(0,0,0,0.5)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span
              style={{
                width: '9px',
                height: '9px',
                borderRadius: '50%',
                background: meta.hex,
                display: 'inline-block',
              }}
            />
            <span>{player.name}</span>
            {player.is_ai && (
              <span style={{ fontSize: '10px', opacity: 0.75, background: 'rgba(255,255,255,0.12)', padding: '1px 5px', borderRadius: '6px' }}>
                AI
              </span>
            )}
            <span style={{ fontSize: '11px', color: '#ffd97d' }}>
              {player.finished_count}/4
            </span>
          </div>
        </div>
      </Html>
    </group>
  );
}
