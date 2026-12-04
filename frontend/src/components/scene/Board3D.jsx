import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { COLOR_META, isCharkhaCoord, rotateCCW } from '../../constants/boardData';

function createClothTexture(baseColor, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle woven silk crosshatch
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 8) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  for (let i = 0; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }

  // Zari gold border along outer edges
  ctx.strokeStyle = '#f0c250';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 504);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 232, 488);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCharkoniTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#24142b';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  // 4 directional colored triangles meeting at center
  const tris = [
    { pts: [[0, 512], [512, 512], [cx, cy]], color: COLOR_META.red.cloth },
    { pts: [[512, 512], [512, 0], [cx, cy]], color: COLOR_META.green.cloth },
    { pts: [[512, 0], [0, 0], [cx, cy]], color: COLOR_META.yellow.cloth },
    { pts: [[0, 0], [0, 512], [cx, cy]], color: COLOR_META.blue.cloth },
  ];
  tris.forEach((t) => {
    ctx.beginPath();
    ctx.moveTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.lineTo(t.pts[2][0], t.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = t.color;
    ctx.fill();
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 5;
    ctx.stroke();
  });

  // Central golden lotus mandala
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fillStyle = '#2c1836';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd97d';
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(16, -45, 0, -68);
    ctx.quadraticCurveTo(-16, -45, 0, -18);
    ctx.fillStyle = i % 2 === 0 ? '#f5c451' : '#ffe8a3';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd97d';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCharkhaTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(255, 226, 145, 0.22)';
  ctx.fillRect(0, 0, 128, 128);

  // Diagonal X cross (classic Charkha safe marker)
  ctx.strokeStyle = '#ffd97d';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(114, 114);
  ctx.moveTo(114, 14);
  ctx.lineTo(14, 114);
  ctx.stroke();

  ctx.strokeStyle = '#ffd97d';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 116, 116);

  ctx.beginPath();
  ctx.arc(64, 64, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd97d';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function BrassDiya({ position }) {
  const flameRef = useRef();
  const lightRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker = 1 + Math.sin(t * 9 + position[0]) * 0.12 + Math.cos(t * 14 + position[2]) * 0.08;
    if (flameRef.current) {
      flameRef.current.scale.set(0.95, flicker, 0.95);
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.15 * flicker;
    }
  });

  return (
    <group position={position}>
      {/* Brass bowl */}
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.2, 0.22, 16]} />
        <meshStandardMaterial color="#d49b35" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 0.06, 16]} />
        <meshStandardMaterial color="#a6721a" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* Warm Flame */}
      <mesh ref={flameRef} position={[0, 0.34, 0]}>
        <coneGeometry args={[0.11, 0.3, 12]} />
        <meshStandardMaterial
          color="#ffcf54"
          emissive="#ff7b00"
          emissiveIntensity={2.6}
          roughness={0.2}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.55, 0]} color="#ff9d3b" distance={7} decay={2} intensity={1.15} />
    </group>
  );
}

function DestinationHighlight({ coord, isCapture, onClick }) {
  const ringRef = useRef();
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 5) * 0.08;
      ringRef.current.scale.set(s, s, 1);
      ringRef.current.rotation.z = t * 1.4;
    }
  });

  const color = isCapture ? '#ff4757' : '#ffd97d';

  return (
    <group position={[coord[0], 0.085, coord[1]]} onClick={(e) => { e.stopPropagation(); onClick?.(); }}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.44, 24]} />
        <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.18} />
      </mesh>
    </group>
  );
}

export default function Board3D({ highlightedTargets = [], onTargetClick }) {
  const textures = useMemo(() => ({
    red: createClothTexture(COLOR_META.red.cloth, COLOR_META.red.light),
    green: createClothTexture(COLOR_META.green.cloth, COLOR_META.green.light),
    yellow: createClothTexture(COLOR_META.yellow.cloth, COLOR_META.yellow.light),
    blue: createClothTexture(COLOR_META.blue.cloth, COLOR_META.blue.light),
    charkoni: createCharkoniTexture(),
    charkha: createCharkhaTileTexture(),
  }), []);

  // Generate all 96 individual cell tiles on the 4 arms
  const tiles = useMemo(() => {
    const list = [];
    const armColors = ['red', 'green', 'yellow', 'blue'];
    for (let arm = 0; arm < 4; arm++) {
      const colorName = armColors[arm];
      for (let gx = -1; gx <= 1; gx++) {
        for (let gz = 2; gz <= 9; gz++) {
          const [rx, rz] = rotateCCW([gx, gz], arm);
          const safe = isCharkhaCoord(rx, rz);
          const isCenterCol = gx === 0;
          list.push({
            key: `${rx},${rz}`,
            x: rx,
            z: rz,
            safe,
            isCenterCol,
            colorName,
          });
        }
      }
    }
    return list;
  }, []);

  const diyaPositions = [
    [4.4, 0, 4.4],
    [-4.4, 0, 4.4],
    [4.4, 0, -4.4],
    [-4.4, 0, -4.4],
  ];

  return (
    <group>
      {/* Ornate Octagonal Wooden Gaming Table */}
      <mesh position={[0, -0.42, 0]} receiveShadow>
        <cylinderGeometry args={[14.8, 15.4, 0.72, 8]} />
        <meshStandardMaterial color="#3b1f14" roughness={0.55} metalness={0.15} />
      </mesh>

      {/* Gold inlaid rim on table */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 8]}>
        <ringGeometry args={[14.1, 14.55, 8]} />
        <meshStandardMaterial color="#d49b35" metalness={0.8} roughness={0.28} />
      </mesh>

      {/* Courtyard stone floor beneath */}
      <mesh position={[0, -0.82, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[36, 48]} />
        <meshStandardMaterial color="#1a111f" roughness={0.85} />
      </mesh>

      {/* Central Charkoni 3x3 */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[3.0, 0.06, 3.0]} />
        <meshStandardMaterial map={textures.charkoni} roughness={0.75} />
      </mesh>

      {/* 4 Cross Cloth Arms */}
      {/* South Arm (Red) */}
      <mesh position={[0, 0.025, 5.5]} receiveShadow>
        <boxGeometry args={[3.06, 0.05, 8.08]} />
        <meshStandardMaterial map={textures.red} roughness={0.82} />
      </mesh>
      {/* East Arm (Green) */}
      <mesh position={[5.5, 0.025, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[3.06, 0.05, 8.08]} />
        <meshStandardMaterial map={textures.green} roughness={0.82} />
      </mesh>
      {/* North Arm (Yellow) */}
      <mesh position={[0, 0.025, -5.5]} rotation={[0, Math.PI, 0]} receiveShadow>
        <boxGeometry args={[3.06, 0.05, 8.08]} />
        <meshStandardMaterial map={textures.yellow} roughness={0.82} />
      </mesh>
      {/* West Arm (Blue) */}
      <mesh position={[-5.5, 0.025, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[3.06, 0.05, 8.08]} />
        <meshStandardMaterial map={textures.blue} roughness={0.82} />
      </mesh>

      {/* 96 Individual Board Tiles */}
      {tiles.map((tile) => (
        <mesh key={tile.key} position={[tile.x, 0.055, tile.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.92, 0.92]} />
          {tile.safe ? (
            <meshStandardMaterial map={textures.charkha} transparent roughness={0.5} />
          ) : (
            <meshStandardMaterial
              color={tile.isCenterCol ? '#fff3d1' : '#f7e5c0'}
              transparent
              opacity={tile.isCenterCol ? 0.28 : 0.16}
              roughness={0.7}
            />
          )}
        </mesh>
      ))}

      {/* Subtle grid border lines for clarity */}
      {tiles.map((tile) => (
        <mesh key={`b-${tile.key}`} position={[tile.x, 0.057, tile.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.45, 0.48, 4]} />
          <meshBasicMaterial color="#f5c451" transparent opacity={tile.safe ? 0.65 : 0.25} />
        </mesh>
      ))}

      {/* Corner Brass Diyas */}
      {diyaPositions.map((pos, i) => (
        <BrassDiya key={i} position={pos} />
      ))}

      {/* Valid Move Destination Highlights */}
      {highlightedTargets.map((target) => (
        <DestinationHighlight
          key={target.key}
          coord={target.coord}
          isCapture={target.isCapture}
          onClick={() => onTargetClick?.(target.move)}
        />
      ))}
    </group>
  );
}
