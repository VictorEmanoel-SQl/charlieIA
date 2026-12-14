/**
 * Character.jsx — Personagem 3D (Charlie a Capivara)
 * Animações, pathfinding simples, sistema "alcançar e olhar"
 * Placeholder: cápsula com olhos até ter o .glb exportado
 */
import { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Modelo da capivara (será substituído pelo .glb exportado)
const CAPYBARA_MODEL_URL = '/capybara.glb'; // Colocar na pasta public/

// ============================================
// PLACEHOLDER: Cápsula com olhos (enquanto não tem .glb)
// ============================================

function CapsulePlaceholder({ position, rotation, isMoving, isSleeping, lookAtTarget }) {
  const headRef = useRef();
  const bodyRef = useRef();
  const leftEyeRef = useRef();
  const rightEyeRef = useRef();
  const [blink, setBlink] = useState(0);

  // Pisca aleatório
  useFrame(() => {
    if (Math.random() < 0.002 && !isSleeping) {
      setBlink(1);
      setTimeout(() => setBlink(0), 150);
    }
  });

  // Olhar para alvo
  useFrame(() => {
    if (lookAtTarget && headRef.current) {
      const target = new THREE.Vector3().fromArray(lookAtTarget);
      const headPos = new THREE.Vector3();
      headRef.current.getWorldPosition(headPos);
      headRef.current.lookAt(target.x, headPos.y, target.z);
    }
  });

  // Animação de andar
  useFrame((_, delta) => {
    if (isMoving && bodyRef.current) {
      bodyRef.current.position.y = Math.sin(performance.now() / 200) * 0.05;
      bodyRef.current.rotation.z = Math.sin(performance.now() / 200) * 0.05;
    } else if (bodyRef.current) {
      bodyRef.current.position.y = 0;
      bodyRef.current.rotation.z = 0;
    }
  });

  // Dormindo: cabeça baixa, olhos fechados
  const headRotation = isSleeping ? [-Math.PI / 3, 0, 0] : [0, 0, 0];
  const eyeScale = isSleeping || blink ? [1, 0.1, 1] : [1, 1, 1];

  return (
    <group position={position} rotation={rotation}>
      {/* Corpo (cápsula) */}
      <mesh ref={bodyRef} castShadow receiveShadow>
        <capsuleGeometry args={[0.6, 1.0, 4, 8]} />
        <meshStandardMaterial
          color="#8b6f4f"
          roughness={0.8}
          metalness={0.0}
        />
      </mesh>

      {/* Cabeça */}
      <group ref={headRef} position={[0, 1.2, 0.7]} rotation={headRotation}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[0.55, 16, 16]} />
          <meshStandardMaterial color="#a07d5a" roughness={0.8} />
        </mesh>

        {/* Orelhas */}
        <mesh position={[-0.35, 0.35, 0]} castShadow>
          <coneGeometry args={[0.15, 0.3, 8]} />
          <meshStandardMaterial color="#8b6f4f" roughness={0.8} />
        </mesh>
        <mesh position={[0.35, 0.35, 0]} castShadow>
          <coneGeometry args={[0.15, 0.3, 8]} />
          <meshStandardMaterial color="#8b6f4f" roughness={0.8} />
        </mesh>

        {/* Olhos */}
        <group position={[-0.2, 0.1, 0.45]}>
          <mesh castShadow scale={eyeScale}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.1} />
          </mesh>
          <mesh position={[0.02, 0.02, 0.05]} scale={[0.3, 0.3, 0.3]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.0} />
          </mesh>
        </group>
        <group position={[0.2, 0.1, 0.45]}>
          <mesh castShadow scale={eyeScale}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.1} />
          </mesh>
          <mesh position={[0.02, 0.02, 0.05]} scale={[0.3, 0.3, 0.3]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.0} />
          </mesh>
        </group>

        {/* Nariz */}
        <mesh position={[0, -0.15, 0.5]} castShadow>
          <sphereGeometry args={[0.15, 8, 8]} />
          <meshStandardMaterial color="#5d4a3a" roughness={0.7} />
        </mesh>
      </group>

      {/* Pernas traseiras */}
      <mesh position={[-0.3, -0.7, -0.5]} castShadow>
        <capsuleGeometry args={[0.15, 0.4, 4, 8]} />
        <meshStandardMaterial color="#7a5d3f" roughness={0.8} />
      </mesh>
      <mesh position={[0.3, -0.7, -0.5]} castShadow>
        <capsuleGeometry args={[0.15, 0.4, 4, 8]} />
        <meshStandardMaterial color="#7a5d3f" roughness={0.8} />
      </mesh>

      {/* Pernas dianteiras */}
      <mesh position={[-0.3, -0.7, 0.7]} castShadow>
        <capsuleGeometry args={[0.15, 0.4, 4, 8]} />
        <meshStandardMaterial color="#7a5d3f" roughness={0.8} />
      </mesh>
      <mesh position={[0.3, -0.7, 0.7]} castShadow>
        <capsuleGeometry args={[0.15, 0.4, 4, 8]} />
        <meshStandardMaterial color="#7a5d3f" roughness={0.8} />
      </mesh>
    </group>
  );
}

// ============================================
// MODELO GLB REAL (quando disponível)
// ============================================

function CapybaraModel({ position, rotation, isMoving, isSleeping, lookAtTarget, animations }) {
  const { scene, materials } = useGLTF(CAPYBARA_MODEL_URL);
  const { actions } = useAnimations(animations, scene);
  const mixerRef = useRef();
  const modelRef = useRef();

  // Configurar sombras
  useEffect(() => {
    scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  // Animações
  useFrame((_, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(delta);
    }
  });

  // Olhar para alvo
  useFrame(() => {
    if (lookAtTarget && modelRef.current) {
      const target = new THREE.Vector3().fromArray(lookAtTarget);
      const head = modelRef.current.getObjectByName('Head') || modelRef.current.getObjectByName('head');
      if (head) {
        const headPos = new THREE.Vector3();
        head.getWorldPosition(headPos);
        head.lookAt(target.x, headPos.y, target.z);
      }
    }
  });

  // Controlar animações baseado no estado
  useEffect(() => {
    if (!actions) return;
    if (isSleeping) {
      actions.sleep?.play();
      actions.walk?.stop();
      actions.idle?.stop();
    } else if (isMoving) {
      actions.walk?.play();
      actions.idle?.stop();
      actions.sleep?.stop();
    } else {
      actions.idle?.play();
      actions.walk?.stop();
      actions.sleep?.stop();
    }
  }, [isMoving, isSleeping, actions]);

  return (
    <group ref={modelRef} position={position} rotation={rotation} scale={1}>
      <primitive object={scene} />
    </group>
  );
}

// ============================================
// COMPONENTE PRINCIPAL DO PERSONAGEM
// ============================================

export function Character({
  position: initialPosition = [0, 0, 0],
  targetPosition,
  isMoving = false,
  isSleeping = false,
  lookAtTarget,
  onArrive,
}) {
  const [useModel, setUseModel] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const positionRef = useRef(new THREE.Vector3().fromArray(initialPosition));
  const targetRef = useRef(targetPosition ? new THREE.Vector3().fromArray(targetPosition) : null);
  const arrivingRef = useRef(false);

  // Velocidade de movimento (unidades por segundo)
  const MOVE_SPEED = 3.0;
  const ARRIVAL_THRESHOLD = 0.3;

  // Tentar carregar modelo GLB
  useEffect(() => {
    const loader = new GLTFLoader();
    loader.load(
      CAPYBARA_MODEL_URL,
      (gltf) => {
        if (gltf.animations && gltf.animations.length > 0) {
          setUseModel(true);
          setModelLoaded(true);
        }
      },
      undefined,
      (err) => {
        console.warn('Modelo .glb não encontrado, usando placeholder:', err.message);
        setUseModel(false);
        setModelLoaded(true);
      }
    );
  }, []);

  // Sistema de movimento "alcançar e olhar"
  useFrame((_, delta) => {
    if (!targetRef.current || !isMoving) return;

    const currentPos = positionRef.current;
    const target = targetRef.current.clone();
    target.y = currentPos.y; // Manter no chão

    const distance = currentPos.distanceTo(target);

    if (distance < ARRIVAL_THRESHOLD) {
      // Chegou ao destino
      positionRef.current.copy(target);
      targetRef.current = null;
      arrivingRef.current = false;
      onArrive?.();
      return;
    }

    // Mover em direção ao alvo
    const direction = target.clone().sub(currentPos).normalize();
    const moveDistance = Math.min(MOVE_SPEED * delta, distance);

    currentPos.addScaledVector(direction, moveDistance);

    // Rotacionar personagem para enfrentar direção do movimento
    // (rotação Y suave)
    const targetRotation = Math.atan2(direction.x, direction.z);
    // Suavizar rotação
    // Note: a rotação real é aplicada no componente via props
  });

  // Atualizar target quando muda
  useEffect(() => {
    if (targetPosition) {
      targetRef.current = new THREE.Vector3().fromArray(targetPosition);
      arrivingRef.current = true;
    }
  }, [targetPosition]);

  const currentPos = positionRef.current.toArray();
  const currentRot = [0, targetRef.current
    ? Math.atan2(targetRef.current.x - currentPos[0], targetRef.current.z - currentPos[2])
    : 0, 0];

  if (!modelLoaded) {
    return null; // Aguardar decisão de modelo
  }

  if (useModel) {
    return (
      <CapybaraModel
        position={currentPos}
        rotation={currentRot}
        isMoving={isMoving}
        isSleeping={isSleeping}
        lookAtTarget={lookAtTarget}
        onArrive={onArrive}
      />
    );
  }

  return (
    <CapsulePlaceholder
      position={currentPos}
      rotation={currentRot}
      isMoving={isMoving}
      isSleeping={isSleeping}
      lookAtTarget={lookAtTarget}
    />
  );
}

// ============================================
// HOOK PARA PATHFINDING SIMPLES (Raycast-based)
// ============================================

export function usePathfinding(scene, characterPosition) {
  const raycaster = useRef(new THREE.Raycaster());
  const [obstacles, setObstacles] = useState([]);

  // Registrar obstáculos (objetos do mundo)
  const registerObstacles = (objects) => {
    const obs = objects
      .filter((o) => ['tree', 'rock', 'bush', 'computer'].includes(o.type))
      .map((o) => ({
        position: new THREE.Vector3(o.position.x, 0, o.position.z),
        radius: o.type === 'tree' ? 2.5 : o.type === 'rock' ? 1.5 : 1.2,
      }));
    setObstacles(obs);
  };

  // Encontrar caminho simples (evitar obstáculos por raycast)
  const findPath = (start, goal) => {
    const path = [start.clone()];
    const current = start.clone();
    const direction = goal.clone().sub(start).normalize();
    const distance = start.distanceTo(goal);
    const steps = Math.ceil(distance / 1.0);

    for (let i = 1; i <= steps; i++) {
      const next = start.clone().addScaledVector(direction, distance * (i / steps));
      next.y = 0;

      // Verificar colisão com obstáculos
      let collision = false;
      for (const obs of obstacles) {
        if (next.distanceTo(obs.position) < obs.radius) {
          collision = true;
          break;
        }
      }

      if (collision) {
        // Desviar perpendicularmente
        const perp = new THREE.Vector3(-direction.z, 0, direction.x);
        const offset = perp.clone().multiplyScalar(2.0);
        next.add(offset);
      }

      path.push(next);
    }

    path.push(goal);
    return path;
  };

  return { registerObstacles, findPath };
}

// ============================================
// AÇÕES DE INTERAÇÃO DO PERSONAGEM
// ============================================

export const CHARACTER_ACTIONS = {
  idle: { name: 'em espera', duration: 2000 },
  wander: { name: 'passeando', duration: 5000 },
  seek_food: { name: 'procurando comida', duration: 8000 },
  sleep: { name: 'dormindo', duration: 10000 },
  explore: { name: 'explorando', duration: 6000 },
  play: { name: 'brincando', duration: 4000 },
  socialize: { name: 'buscando companhia', duration: 5000 },
  hide: { name: 'se escondendo', duration: 3000 },
  come_to_user: { name: 'vindo até você', duration: 5000 },
  go_to: { name: 'caminhando até um lugar', duration: 6000 },
  experiment: { name: 'testando uma ideia', duration: 4000 },
  research: { name: 'pesquisando', duration: 7000 },
  draw: { name: 'desenhando', duration: 8000 },
  request: { name: 'pedindo ajuda', duration: 3000 },
};

export default Character;