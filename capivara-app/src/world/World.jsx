/**
 * World.jsx — Cena Three.js principal com React Three Fiber
 * Componentes de cena (sem Canvas - o App cria o Canvas único)
 * Terreno circular, iluminação dinâmica, objetos interativos
 */

import { useFrame, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Html,
  useGLTF,
  useTexture,
} from '@react-three/drei';
import { useState, useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { generateWorldObjects } from './worldObjects';
import {
  INITIAL_ENVIRONMENT,
  advanceTime,
  getLightColor,
  getLightIntensity,
  isNight,
} from './environment';

// ============================================
// COMPONENTES DE OBJETOS DO MUNDO
// ============================================

/** Terreno circular de grama */
export function Ground({ radius = 50 }) {
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[radius, 64]} />
      <meshStandardMaterial
        color="#3a5a2a"
        roughness={0.9}
        metalness={0.0}
      />
    </mesh>
  );
}

/** Árvore low-poly */
export function Tree({ position, fruits = 5, onInteract }) {
  const groupRef = useRef();
  const [hovered, setHovered] = useState(false);

  return (
    <group ref={groupRef} position={position} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)} onClick={onInteract}>
      <mesh castShadow receiveShadow onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
        <cylinderGeometry args={[0.3, 0.15, 2, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 1, 0]} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
        <coneGeometry args={[2, 3, 8]} />
        <meshStandardMaterial color={hovered ? '#2d7d2d' : '#2d5d2d'} roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 2.5, 0]} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
        <coneGeometry args={[1.5, 2.5, 8]} />
        <meshStandardMaterial color={hovered ? '#3d8d3d' : '#3d6d3d'} roughness={0.8} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 4, 0]} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
        <coneGeometry args={[1, 2, 8]} />
        <meshStandardMaterial color={hovered ? '#4da84d' : '#4d7d4d'} roughness={0.8} />
      </mesh>
      {fruits > 0 && (
        <>
          <mesh position={[0.8, 2, 0.5]} scale={0.15} castShadow>
            <sphereGeometry args={[0.3, 8, 8]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[-0.6, 3, -0.4]} scale={0.15} castShadow>
            <sphereGeometry args={[0.3, 8, 8]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[0.3, 3.5, 0.7]} scale={0.15} castShadow>
            <sphereGeometry args={[0.3, 8, 8]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.2} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Toca (burrow) */
export function Burrow({ position, onInteract }) {
  return (
    <group position={position} onClick={onInteract}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[2, 1.5, 0.5, 16]} />
        <meshStandardMaterial color="#3d2d1f" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.1, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.2, 16]} />
        <meshStandardMaterial color="#1a1a1a" roughness={1.0} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/** Lagoa */
export function Pond({ position, onInteract }) {
  return (
    <group position={position} onClick={onInteract}>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4, 32]} />
        <meshPhysicalMaterial
          color="#1a5f7a"
          metalness={0.0}
          roughness={0.1}
          transmission={0.8}
          thickness={0.5}
          clearcoat={1.0}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <ContactShadows opacity={0.3} scale={5} />
    </group>
  );
}

/** Pedra */
export function Rock({ position, discovered, onInteract }) {
  return (
    <group position={position} onClick={onInteract}>
      <mesh castShadow receiveShadow>
        <dodecahedronGeometry args={[1.2, 0]} />
        <meshStandardMaterial
          color={discovered ? '#6b6b6b' : '#4a4a4a'}
          roughness={0.9}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

/** Arbusto */
export function Bush({ position, berries = 3, onInteract }) {
  return (
    <group position={position} onClick={onInteract}>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[1.2, 8, 6]} />
        <meshStandardMaterial color="#2d5d2d" roughness={0.9} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#3d6d3d" roughness={0.9} />
      </mesh>
      {berries > 0 && (
        <>
          <mesh position={[0.5, 0.8, 0.3]} scale={0.2} castShadow>
            <sphereGeometry args={[0.4, 6, 6]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[-0.4, 1, -0.2]} scale={0.2} castShadow>
            <sphereGeometry args={[0.4, 6, 6]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[0.2, 0.6, -0.5]} scale={0.2} castShadow>
            <sphereGeometry args={[0.4, 6, 6]} />
            <meshStandardMaterial color="#e74c3c" roughness={0.3} emissive="#e74c3c" emissiveIntensity={0.15} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Flor */
export function Flower({ position, discovered, onInteract }) {
  const colors = ['#ff6b9d', '#ffd93d', '#6bcb77', '#4d96ff', '#ff9f43'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  return (
    <group position={position} onClick={onInteract}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.6, 4]} />
        <meshStandardMaterial color="#2d5d2d" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <circleGeometry args={[0.4, 6]} />
        <meshStandardMaterial
          color={discovered ? color : '#888'}
          roughness={0.7}
          side={THREE.DoubleSide}
          transparent={!discovered}
          opacity={discovered ? 1 : 0.4}
        />
      </mesh>
    </group>
  );
}

/** Computador/Terminal */
export function Computer({ position, power, onInteract }) {
  const screenRef = useRef();

  useFrame(() => {
    if (screenRef.current && power > 0) {
      screenRef.current.material.emissiveIntensity = 0.5 + Math.sin(performance.now() / 500) * 0.3;
    }
  });

  return (
    <group position={position} onClick={onInteract}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.8, 0.3]} />
        <meshStandardMaterial color="#2c2c2c" roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh castShadow receiveShadow position={[0, 0.6, 0.15]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[1, 0.7, 0.05]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.1} metalness={0.8} />
      </mesh>
      <mesh ref={screenRef} position={[0, 0.6, 0.18]} rotation={[-0.2, 0, 0]}>
        <planeGeometry args={[0.9, 0.6]} />
        <meshStandardMaterial
          color="#00ff88"
          emissive="#00ff88"
          emissiveIntensity={power > 0 ? 0.5 : 0}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh castShadow receiveShadow position={[0, -0.3, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.6, 8]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Fábrica de objetos por tipo */
export function WorldObject({ object, onInteract }) {
  const pos = [object.position.x, object.position.y, object.position.z];

  switch (object.type) {
    case 'tree':
      return <Tree key={object.id} position={pos} fruits={object.state.fruits} onInteract={() => onInteract(object.id, 'shake')} />;
    case 'burrow':
      return <Burrow key={object.id} position={pos} onInteract={() => onInteract(object.id, 'enter')} />;
    case 'pond':
      return <Pond key={object.id} position={pos} onInteract={() => onInteract(object.id, 'drink')} />;
    case 'rock':
      return <Rock key={object.id} position={pos} discovered={object.state.discovered} onInteract={() => onInteract(object.id, 'inspect')} />;
    case 'bush':
      return <Bush key={object.id} position={pos} berries={object.state.berries} onInteract={(interaction) => onInteract(object.id, interaction)} />;
    case 'flower':
      return <Flower key={object.id} position={pos} discovered={object.state.discovered} onInteract={() => onInteract(object.id, 'sniff')} />;
    case 'computer':
      return <Computer key={object.id} position={pos} power={object.state.power} onInteract={(interaction) => onInteract(object.id, interaction)} />;
    default:
      return null;
  }
}

// ============================================
// CÉU DINÂMICO (SOL/LUA)
// ============================================

export function Sky({ lightFactor }) {
  const color = getLightColor(lightFactor);
  const intensity = getLightIntensity(lightFactor);
  const isNightTime = lightFactor < 0.3;

  return (
    <>
      <mesh position={[0, 100, 0]} scale={200}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial
          color={isNightTime ? '#0a0a2e' : '#87ceeb'}
          side={THREE.BackSide}
          fog={false}
        />
      </mesh>

      {/* Sol/Lua */}
      <group position={[Math.cos(lightFactor * Math.PI * 2) * 50, Math.sin(lightFactor * Math.PI * 2) * 50, -30]}>
        <mesh>
          <sphereGeometry args={[5, 32, 32]} />
          <meshBasicMaterial
            color={isNightTime ? '#f0f0e0' : '#ffdd44'}
            fog={false}
          />
        </mesh>
        <pointLight
          color={isNightTime ? '#aaaacc' : '#fff8cc'}
          intensity={isNightTime ? 0.3 : intensity * 2}
          distance={200}
          decay={2}
        />
      </group>
    </>
  );
}

// ============================================
// CABEÇALHO DA CENA (Iluminação, Neblina, etc.)
// ============================================

export function SceneSetup({ environment }) {
  const { light, weather, rain, season } = environment;
  const lightColor = getLightColor(light);
  const lightIntensity = getLightIntensity(light);

  return (
    <>
      <Sky lightFactor={light} />

      {/* Luz direcional principal (Sol/Lua) */}
      <directionalLight
        position={[50, 100, 50]}
        intensity={lightIntensity}
        color={`rgb(${Math.round(lightColor.r * 255)}, ${Math.round(lightColor.g * 255)}, ${Math.round(lightColor.b * 255)})`}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={200}
        shadow-camera-left={-50}
        shadow-camera-right={50}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
        shadow-bias={-0.001}
      />

      {/* Luz ambiente suave */}
      <ambientLight
        intensity={0.3 + light * 0.5}
        color={light > 0.5 ? '#fff8e8' : '#aaccff'}
      />

      {/* Luz de preenchimento (hemisfério) */}
      <hemisphereLight
        groundColor={light > 0.5 ? '#3a5a2a' : '#1a1a3a'}
        skyColor={light > 0.5 ? '#87ceeb' : '#2a2a4a'}
        intensity={0.5}
      />

      {/* Neblina baseada no clima */}
      <fog
        attach="fog"
        args={[
          weather === 'rain' || weather === 'storm' ? '#778899' : season === 'inverno' ? '#b0c4de' : '#87ceeb',
          weather === 'rain' ? 10 : weather === 'storm' ? 5 : 80,
          weather === 'rain' ? 60 : weather === 'storm' ? 30 : 200,
        ]}
      />

      {/* Partículas de chuva (simples) */}
      {rain && <RainParticles />}
    </>
  );
}

/** Partículas de chuva simples */
function RainParticles() {
  const pointsRef = useRef();
  const [positions] = useState(() => {
    const pos = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 100;
      pos[i * 3 + 1] = Math.random() * 50 + 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 100;
    }
    return pos;
  });

  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position.array;
    for (let i = 0; i < 500; i++) {
      pos[i * 3 + 1] -= delta * 30;
      if (pos[i * 3 + 1] < 0) {
        pos[i * 3 + 1] = 50 + Math.random() * 10;
        pos[i * 3] = (Math.random() - 0.5) * 100;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 100;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={500} itemSize={3} array={positions} />
      </bufferGeometry>
      <pointsMaterial
        color="#aaaacc"
        size={0.1}
        transparent
        opacity={0.6}
        sizeAttenuation
      />
    </points>
  );
}

// ============================================
// CENA DO MUNDO (sem Canvas - para ser usada dentro de Canvas do App)
// ============================================

export function WorldScene({ objects, environment, onObjectInteract, characterPosition }) {
  return (
    <>
      <SceneSetup environment={environment} />

      <Ground radius={60} />

      {/* Objetos do mundo */}
      <group name="world-objects">
        {objects.map((obj) => (
          <WorldObject
            key={obj.id}
            object={obj}
            onInteract={onObjectInteract}
          />
        ))}
      </group>

      {/* Controles de câmera */}
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={5}
        maxDistance={50}
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={characterPosition || [0, 0, 0]}
      />

      {/* Efeitos de pós-processamento sutis */}
      <Environment
        preset={environment.light > 0.5 ? 'sunset' : 'night'}
        background={false}
      />
    </>
  );
}

// ============================================
// HOOK PARA LOOP DE SIMULAÇÃO DO AMBIENTE
// ============================================

export function useEnvironmentSimulation(initialEnv = INITIAL_ENVIRONMENT, timeScale = 1.0) {
  const [environment, setEnvironment] = useState(initialEnv);
  const lastTimeRef = useRef(performance.now());
  const runningRef = useRef(true);

  useFrame(() => {
    if (!runningRef.current) return;

    const now = performance.now();
    const deltaMs = now - lastTimeRef.current;
    lastTimeRef.current = now;

    setEnvironment((prev) => advanceTime(prev, deltaMs, timeScale));
  });

  const pause = () => { runningRef.current = false; };
  const resume = () => { runningRef.current = true; lastTimeRef.current = performance.now(); };
  const setTimeScale = (scale) => { timeScale = scale; };

  return { environment, pause, resume, setTimeScale };
}

export { generateWorldObjects } from './worldObjects';
export { INITIAL_ENVIRONMENT, advanceTime, getLightColor, getLightIntensity, isNight, isMorning } from './environment';