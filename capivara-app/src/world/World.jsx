/**
 * World.jsx — Cena Three.js principal com React Three Fiber
 * Mundo circular low-poly detalhado, iluminação dinâmica sincronizada com hora real
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  OrbitControls,
  Environment,
  ContactShadows,
  Html,
  useGLTF,
  useTexture,
  Effects,
} from '@react-three/drei';
import { Bloom, Vignette, ChromaticAberration, Noise } from '@react-three/postprocessing';
import { useState, useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { generateWorldObjects } from './worldObjects';
import { WorldObject } from './WorldObjects.jsx';
import {
  INITIAL_ENVIRONMENT,
  advanceTime,
  getLightColor,
  getLightIntensity,
  isNight,
  isMorning,
} from './environment';
import { EnvironmentProvider, useEnvironment } from './EnvironmentContext';

// ============================================
// TERRENO CIRCULAR COM DETALHES
// ============================================

export function Ground({ radius = 50 }) {
  const [hovered, setHovered] = useState(false);
  
  // Geometria do terreno com subdivisões para variação de cor
  const groundGeo = useMemo(() => {
    const geo = new THREE.CircleGeometry(radius, 64);
    // Adicionar variação sutil na altura (micro-detalhes)
    const positions = geo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const noise = (Math.sin(x * 2) + Math.cos(y * 2)) * 0.02;
      positions.setZ(i, noise);
    }
    geo.computeVertexNormals();
    return geo;
  }, [radius]);
  
  return (
    <mesh 
      ref={groundRef}
      receiveShadow 
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <bufferGeometry attach="geometry" {...groundGeo} />
      <meshStandardMaterial
        color="#3a7d3a"
        roughness={0.95}
        metalness={0.0}
      />
    </mesh>
  );
}

const groundRef = { current: null };

// ============================================
// GRAMA PROCEDURAL (instanced)
// ============================================

export function GrassField({ radius = 45, count = 8000 }) {
  const grassGeo = useMemo(() => {
    const bladeGeo = new THREE.PlaneGeometry(0.08, 0.4);
    bladeGeo.translate(0, 0.2, 0);
    bladeGeo.rotateX(-Math.PI / 2);
    
    const instancedGeo = new THREE.InstancedBufferGeometry();
    instancedGeo.index = bladeGeo.index;
    instancedGeo.attributes = bladeGeo.attributes;
    
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const rotations = new Float32Array(count);
    const colorOffsets = new Float32Array(count);
    
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(Math.random()) * (radius - 3);
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = r * Math.cos(theta);
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = r * Math.sin(theta);
      scales[i] = 0.7 + Math.random() * 0.5;
      rotations[i] = Math.random() * Math.PI * 2;
      colorOffsets[i] = Math.random();
    }
    
    instancedGeo.setAttribute('position', new THREE.BufferAttribute(bladeGeo.attributes.position.array, 3));
    instancedGeo.setAttribute('normal', new THREE.BufferAttribute(bladeGeo.attributes.normal.array, 3));
    instancedGeo.setAttribute('uv', new THREE.BufferAttribute(bladeGeo.attributes.uv.array, 2));
    instancedGeo.setIndex(bladeGeo.index);
    
    instancedGeo.setAttribute('instancePosition', new THREE.InstancedBufferAttribute(positions, 3));
    instancedGeo.setAttribute('instanceScale', new THREE.InstancedBufferAttribute(scales, 1));
    instancedGeo.setAttribute('instanceRotation', new THREE.InstancedBufferAttribute(rotations, 1));
    instancedGeo.setAttribute('instanceColorOffset', new THREE.InstancedBufferAttribute(colorOffsets, 1));
    
    return instancedGeo;
  }, [radius, count]);
  
  return (
    <mesh
      geometry={grassGeo}
      material={new THREE.MeshStandardMaterial({
        color: '#3a7d3a',
        roughness: 0.95,
        metalness: 0.0,
        side: THREE.DoubleSide,
        alphaTest: 0.1,
        transparent: true,
      })}
      frustumCulled={false}
    />
  );
}

// ============================================
// CÉU DINÂMICO COM SOL/LUA REALISTAS
// ============================================

export function Sky({ lightFactor, hour, isNight }) {
  const sunPosition = useMemo(() => {
    const phi = (lightFactor - 0.5) * Math.PI * 2; // -PI/2 to PI/2
    const height = Math.sin(phi) * 80;
    const dist = Math.cos(phi) * 100;
    return [dist, height, -30];
  }, [lightFactor]);
  
  const moonPosition = useMemo(() => {
    const phi = (lightFactor + 0.5) * Math.PI * 2;
    const height = Math.sin(phi) * 80;
    const dist = Math.cos(phi) * 100;
    return [dist, height, -30];
  }, [lightFactor]);
  
  // Cores do céu baseadas na hora
  const skyColor = useMemo(() => {
    if (lightFactor > 0.6) {
      // Dia claro
      return new THREE.Color('#87ceeb');
    } else if (lightFactor > 0.3) {
      // Pôr/nascer do sol
      const t = (lightFactor - 0.3) / 0.3;
      return new THREE.Color('#ff6b35').lerp(new THREE.Color('#87ceeb'), t);
    } else if (lightFactor > 0.15) {
      // Crepúsculo
      const t = (lightFactor - 0.15) / 0.15;
      return new THREE.Color('#1a1a3a').lerp(new THREE.Color('#ff6b35'), t);
    } else {
      // Noite
      return new THREE.Color('#0a0a2e');
    }
  }, [lightFactor]);
  
  const fogColor = useMemo(() => {
    if (lightFactor > 0.5) return new THREE.Color('#87ceeb');
    if (lightFactor > 0.2) return new THREE.Color('#ff6b35');
    return new THREE.Color('#0a0a2e');
  }, [lightFactor]);
  
  return (
    <>
      {/* Esfera do céu */}
      <mesh position={[0, 0, 0]} scale={300}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshBasicMaterial
          color={skyColor}
          side={THREE.BackSide}
          fog={false}
        />
      </mesh>
      
      {/* Nuvens sutis (baixa poly) */}
      <group>
        {[...Array(12)].map((_, i) => (
          <mesh
            key={i}
            position={[
              Math.cos(i * 0.5) * 60 + Math.random() * 20,
              30 + Math.random() * 20,
              Math.sin(i * 0.5) * 60 + Math.random() * 20
            ]}
            scale={[3 + Math.random() * 2, 1.5 + Math.random(), 3 + Math.random() * 2]}
            rotation={[-Math.PI / 6, i * 0.5, 0]}
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial
              color={isNight ? '#2a2a4a' : '#ffffff'}
              opacity={isNight ? 0.15 : 0.4}
              transparent
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
      
      {/* Sol */}
      <group position={sunPosition}>
        <mesh>
          <sphereGeometry args={[8, 24, 24]} />
          <meshBasicMaterial
            color={isNight ? '#2a2a4a' : '#ffdd44'}
            fog={false}
          />
        </mesh>
        {!isNight && (
          <pointLight
            color="#fff8cc"
            intensity={2.5}
            distance={300}
            decay={2}
          />
        )}
      </group>
      
      {/* Lua */}
      <group position={moonPosition}>
        <mesh>
          <sphereGeometry args={[6, 20, 20]} />
          <meshBasicMaterial
            color={isNight ? '#f0f0e0' : '#2a2a4a'}
            fog={false}
          />
        </mesh>
        {isNight && (
          <pointLight
            color="#aaaacc"
            intensity={0.4}
            distance={200}
            decay={2}
          />
        )}
      </group>
      
      {/* Estrelas (apenas à noite) */}
      {isNight && (
        <group>
          {[...Array(200)].map((_, i) => (
            <mesh
              key={i}
              position={[
                (Math.random() - 0.5) * 400,
                Math.random() * 100 + 20,
                (Math.random() - 0.5) * 400
              ]}
              scale={0.5 + Math.random() * 0.5}
            >
              <sphereGeometry args={[0.5, 6, 6]} />
              <meshBasicMaterial color="#ffffff" fog={false} />
            </mesh>
          ))}
        </group>
      )}
    </>
  );
}

// ============================================
// ILUMINAÇÃO DINÂMICA COMPLETA
// ============================================

export function SceneLights({ environment }) {
  const { light, weather, rain, season, hour } = environment;
  const isNightTime = hour >= 22 || hour < 5;
  const isDawnDusk = (hour >= 5 && hour < 7) || (hour >= 19 && hour < 21);
  
  const lightColor = getLightColor(light);
  const lightIntensity = getLightIntensity(light);
  const isNight = isNightTime;
  const isDawn = hour >= 5 && hour < 7;
  const isDusk = hour >= 19 && hour < 21;
  
  return (
    <>
      {/* Luz direcional principal (Sol/Lua) */}
      <directionalLight
        position={[50, 100, 50]}
        intensity={lightIntensity}
        color={`rgb(${Math.round(lightColor.r * 255)}, ${Math.round(lightColor.g * 255)}, ${Math.round(lightColor.b * 255)})`}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={300}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-bias={-0.0005}
        shadow-normalBias={0.1}
      />
      
      {/* Luz ambiente suave */}
      <ambientLight
        intensity={0.25 + light * 0.5}
        color={isNight ? '#1a1a3a' : isDawnDusk ? '#ffb347' : '#fff8e8'}
      />
      
      {/* Luz hemisférica (céu/terra) */}
      <hemisphereLight
        groundColor={isNight ? '#0a0a1a' : season === 'inverno' ? '#2a3a2a' : '#3a5a2a'}
        skyColor={isNight ? '#1a1a3a' : isDawnDusk ? '#ffb347' : '#87ceeb'}
        intensity={0.4 + light * 0.3}
      />
      
      {/* Luz de preenchimento quente (nascer/pôr do sol) */}
      {(isDawn || isDusk) && (
        <directionalLight
          position={[-30, 10, -30]}
          intensity={0.3}
          color="#ff8c42"
          castShadow={false}
        />
      )}
      
      {/* Neblina volumétrica baseada no clima/hora */}
      <fog
        attach="fog"
        args={[
          weather === 'rain' || weather === 'storm' ? '#778899' : 
          season === 'inverno' ? '#b0c4de' : 
          isDawnDusk ? '#ffb347' : '#87ceeb',
          weather === 'rain' ? 15 : weather === 'storm' ? 8 : isDawnDusk ? 40 : 100,
          weather === 'rain' ? 80 : weather === 'storm' ? 40 : isDawnDusk ? 150 : 300,
        ]}
      />
      
      {/* Partículas de chuva */}
      {rain && <RainParticles intensity={weather === 'storm' ? 2 : 1} />}
    </>
  );
}

/** Partículas de chuva otimizadas */
function RainParticles({ intensity = 1 }) {
  const pointsRef = useRef();
  const count = 800 * intensity;
  
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 150;
      pos[i * 3 + 1] = Math.random() * 80 + 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 150;
    }
    return pos;
  }, [count]);
  
  useFrame((_, delta) => {
    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position.array;
    const speed = 40 * delta;
    
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] -= speed;
      if (pos[i * 3 + 1] < 0) {
        pos[i * 3 + 1] = 80 + Math.random() * 20;
        pos[i * 3] = (Math.random() - 0.5) * 150;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 150;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });
  
  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} itemSize={3} array={positions} />
      </bufferGeometry>
      <pointsMaterial
        color="#aaaacc"
        size={0.08}
        transparent
        opacity={0.5}
        sizeAttenuation
      />
    </points>
  );
}

// ============================================
// CENA PRINCIPAL DO MUNDO (dentro do Canvas)
// ============================================

export function WorldScene({ 
  objects, 
  environment, 
  onObjectInteract, 
  characterPosition 
}) {
  const isNightTime = isNight(environment.hour);
  
  return (
    <>
      <Sky lightFactor={environment.light} hour={environment.hour} isNight={isNightTime} />
      <SceneLights environment={environment} />
      
      {/* Terreno principal */}
      <Ground radius={60} />
      
      {/* Grama procedural */}
      <GrassField radius={55} count={6000} />
      
      {/* Objetos do mundo */}
      <group name="world-objects">
        {objects.map((obj) => (
          <WorldObject
            key={obj.id}
            object={obj}
            onInteract={onObjectInteract}
            isNight={isNightTime}
          />
        ))}
      </group>
      
      {/* Sombra de contato do personagem */}
      <ContactShadows
        position={characterPosition || [0, 0, 0]}
        opacity={0.3}
        scale={10}
        blur={2}
        far={5}
      />
      
      {/* Controles de câmera */}
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        minDistance={5}
        maxDistance={80}
        minPolarAngle={0.1}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={characterPosition || [0, 0, 0]}
        enableDamping
        dampingFactor={0.05}
      />
      
      {/* Pós-processamento */}
      <Effects>
        <Bloom
          intensity={0.15}
          luminanceThreshold={0.8}
          luminanceSmoothing={0.02}
        />
        <Vignette intensity={0.15} />
        <ChromaticAberration intensity={0.3} />
        <Noise opacity={0.02} />
      </Effects>
      
      {/* Environment map para reflexos */}
      <Environment
        preset={environment.light > 0.5 ? 'sunset' : 'night'}
        background={false}
        resolution={256}
      />
    </>
  );
}

// ============================================
// HOOK DE SIMULAÇÃO DE AMBIENTE (TEMPO REAL)
// ============================================

export function useEnvironmentSimulation(initialEnv = INITIAL_ENVIRONMENT) {
  const [environment, setEnvironment] = useState(initialEnv);
  const elapsedRef = useRef(1);

  useFrame((_, delta) => {
    const now = new Date();
    const realHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    elapsedRef.current += delta;
    if (elapsedRef.current < 1) return;
      elapsedRef.current = 0;
    // Calcular light factor baseado na hora real (6h = 0, 18h = 1)
    let lightFactor;
    if (realHour >= 6 && realHour <= 18) {
      lightFactor = (realHour - 6) / 12; // 0 a 1
    } else if (realHour < 6) {
      lightFactor = 0; // madrugada
    } else {
      lightFactor = 0; // noite
    }
    
    // Suavizar transição
    const smoothLight = lightFactor; // pode adicionar interpolação se quiser
    
    // Estação baseada no mês real
    const month = now.getMonth();
    const seasons = ['verão', 'outono', 'inverno', 'primavera'];
    const season = seasons[Math.floor(month / 3)];
    
    setEnvironment(prev => ({
      ...prev,
      hour: realHour,
      period: realHour < 6 ? 'madrugada' : realHour < 12 ? 'manhã' : realHour < 18 ? 'tarde' : 'noite',
      light: smoothLight,
      season,
      temperature: 20 + Math.sin((realHour - 6) / 24 * Math.PI * 2) * 8,
      humidity: 50 + Math.sin((realHour + 6) / 24 * Math.PI * 2) * 20,
      weather: 'clear',
      rain: false,
    }));
  });
  
  return { environment };
}

export { 
  INITIAL_ENVIRONMENT, 
  advanceTime, 
  getLightColor, 
  getLightIntensity, 
  isNight, 
  isMorning 
} from './environment';
export { generateWorldObjects } from './worldObjects';
export { WorldObject } from './WorldObjects.jsx';