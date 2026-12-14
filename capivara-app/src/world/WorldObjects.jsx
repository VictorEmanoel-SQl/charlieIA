/**
 * WorldObjects.jsx — Componentes React Three Fiber para objetos low-poly detalhados
 * Renderiza geometrias procedurais com materiais PBR stylized
 */

import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/Addons.js';
import { COLORS } from './worldObjects';

// ============================================
// MATERIAIS COMPARTILHADOS
// ============================================

const materials = {
  // Vegetação
  trunk: new THREE.MeshStandardMaterial({ 
    color: COLORS.trunk, 
    roughness: 0.9, 
    metalness: 0.05 
  }),
  trunkLight: new THREE.MeshStandardMaterial({ 
    color: COLORS.trunkLight, 
    roughness: 0.85, 
    metalness: 0.05 
  }),
  leavesLight: new THREE.MeshStandardMaterial({ 
    color: COLORS.leavesLight, 
    roughness: 0.7, 
    metalness: 0.0 
  }),
  leavesMid: new THREE.MeshStandardMaterial({ 
    color: COLORS.leavesMid, 
    roughness: 0.65, 
    metalness: 0.0 
  }),
  leavesDark: new THREE.MeshStandardMaterial({ 
    color: COLORS.leavesDark, 
    roughness: 0.6, 
    metalness: 0.0 
  }),
  leavesAutumn: new THREE.MeshStandardMaterial({ 
    color: COLORS.leavesAutumn, 
    roughness: 0.65, 
    metalness: 0.0 
  }),
  bushLight: new THREE.MeshStandardMaterial({ 
    color: COLORS.bushLight, 
    roughness: 0.75, 
    metalness: 0.0 
  }),
  bushMid: new THREE.MeshStandardMaterial({ 
    color: COLORS.bushMid, 
    roughness: 0.7, 
    metalness: 0.0 
  }),
  bushDark: new THREE.MeshStandardMaterial({ 
    color: COLORS.bushDark, 
    roughness: 0.65, 
    metalness: 0.0 
  }),
  berry: new THREE.MeshStandardMaterial({ 
    color: COLORS.berry, 
    roughness: 0.3, 
    emissive: COLORS.berry, 
    emissiveIntensity: 0.15 
  }),
  flowerStem: new THREE.MeshStandardMaterial({ 
    color: COLORS.stem, 
    roughness: 0.8 
  }),
  flowerPink: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerPink, 
    roughness: 0.4, 
    emissive: COLORS.flowerPink, 
    emissiveIntensity: 0.1 
  }),
  flowerYellow: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerYellow, 
    roughness: 0.4, 
    emissive: COLORS.flowerYellow, 
    emissiveIntensity: 0.1 
  }),
  flowerWhite: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerWhite, 
    roughness: 0.5, 
    emissive: COLORS.flowerWhite, 
    emissiveIntensity: 0.05 
  }),
  flowerPurple: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerPurple, 
    roughness: 0.4, 
    emissive: COLORS.flowerPurple, 
    emissiveIntensity: 0.1 
  }),
  flowerOrange: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerOrange, 
    roughness: 0.4, 
    emissive: COLORS.flowerOrange, 
    emissiveIntensity: 0.1 
  }),
  flowerCenter: new THREE.MeshStandardMaterial({ 
    color: COLORS.flowerYellow, 
    emissive: COLORS.flowerYellow, 
    emissiveIntensity: 0.3 
  }),
  rockLight: new THREE.MeshStandardMaterial({ 
    color: COLORS.rockLight, 
    roughness: 0.95, 
    metalness: 0.05 
  }),
  rockMid: new THREE.MeshStandardMaterial({ 
    color: COLORS.rockMid, 
    roughness: 0.9, 
    metalness: 0.1 
  }),
  rockDark: new THREE.MeshStandardMaterial({ 
    color: COLORS.rockDark, 
    roughness: 0.95, 
    metalness: 0.1 
  }),
  moss: new THREE.MeshStandardMaterial({ 
    color: COLORS.moss, 
    roughness: 0.85, 
    metalness: 0.0 
  }),
  logMain: new THREE.MeshStandardMaterial({ 
    color: COLORS.logMain, 
    roughness: 0.9, 
    metalness: 0.0 
  }),
  logEnd: new THREE.MeshStandardMaterial({ 
    color: COLORS.logEnd, 
    roughness: 0.85, 
    metalness: 0.0 
  }),
  mushroomCap: new THREE.MeshStandardMaterial({ 
    color: COLORS.mushroomCap, 
    roughness: 0.6, 
    metalness: 0.0 
  }),
  mushroomCapAlt: new THREE.MeshStandardMaterial({ 
    color: COLORS.mushroomCapAlt, 
    roughness: 0.6, 
    metalness: 0.0 
  }),
  mushroomStem: new THREE.MeshStandardMaterial({ 
    color: COLORS.mushroomStem, 
    roughness: 0.7 
  }),
  mushroomSpot: new THREE.MeshStandardMaterial({ 
    color: COLORS.mushroomSpot, 
    roughness: 0.2 
  }),
  water: new THREE.MeshPhysicalMaterial({
    color: COLORS.waterDeep,
    metalness: 0,
    roughness: 0.05,
    transmission: 0.9,
    thickness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide,
  }),
  waterShallow: new THREE.MeshPhysicalMaterial({
    color: COLORS.waterShallow,
    metalness: 0,
    roughness: 0.1,
    transmission: 0.8,
    side: THREE.DoubleSide,
  }),
  sand: new THREE.MeshStandardMaterial({ 
    color: COLORS.sand, 
    roughness: 0.95, 
    metalness: 0.0 
  }),
  dirt: new THREE.MeshStandardMaterial({ 
    color: COLORS.dirt, 
    roughness: 0.95, 
    metalness: 0.0 
  }),
  burrowDark: new THREE.MeshStandardMaterial({ 
    color: COLORS.burrowDark, 
    roughness: 0.9, 
    side: THREE.BackSide 
  }),
  firefly: new THREE.MeshBasicMaterial({ 
    color: COLORS.firefly, 
    transparent: true, 
    opacity: 0.8 
  }),
  grassLight: new THREE.MeshStandardMaterial({ 
    color: COLORS.grassLight, 
    roughness: 0.95, 
    metalness: 0.0 
  }),
  grassMid: new THREE.MeshStandardMaterial({ 
    color: COLORS.grassMid, 
    roughness: 0.9, 
    metalness: 0.0 
  }),
  grassDark: new THREE.MeshStandardMaterial({ 
    color: COLORS.grassDark, 
    roughness: 0.85, 
    metalness: 0.0 
  }),
};

// ============================================
// GEOMETRIAS PROCEDURAIS (memozadas)
// ============================================

function createTreeGeometries(height, layers, baseRadius, radialSegments = 6) {
  const geometries = [];
  
  // Tronco
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.45, height, radialSegments, 1, false);
  trunkGeo.translate(0, height / 2, 0);
  geometries.push({ geometry: trunkGeo, material: materials.trunk });
  
  // Camadas da copa
  for (let i = 0; i < layers; i++) {
    const progress = i / Math.max(1, layers - 1);
    const layerHeight = height / layers * 1.3;
    const y = height * 0.6 + progress * height * 0.4;
    const radius = baseRadius * (1 - progress * 0.55);
    
    let geo;
    if (i % 2 === 0) {
      geo = new THREE.ConeGeometry(radius, layerHeight, radialSegments);
    } else {
      geo = new THREE.IcosahedronGeometry(radius * 0.9, 0);
      geo.scale(1, 0.7, 1);
    }
    geo.translate(0, y, 0);
    
    // Material varia por camada
    let material;
    if (i === layers - 1) material = materials.leavesLight;
    else if (i === 0) material = materials.leavesDark;
    else material = materials.leavesMid;
    
    geometries.push({ geometry: geo, material });
  }
  
  return geometries;
}

function createSmallTreeGeometries(height, baseRadius = 1.5) {
  const geometries = [];
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.25, height * 0.5, 5);
  trunkGeo.translate(0, height * 0.25, 0);
  geometries.push({ geometry: trunkGeo, material: materials.trunkLight });
  
  const foliageGeo = new THREE.ConeGeometry(baseRadius, height * 0.7, 6);
  foliageGeo.translate(0, height * 0.6, 0);
  geometries.push({ geometry: foliageGeo, material: materials.leavesMid });
  
  return geometries;
}

function createBushGeometry(radius = 1.2) {
  const geo = new THREE.SphereGeometry(radius, 7, 5);
  geo.scale(1, 0.55, 1);
  
  // Adicionar ruído nos vértices
  const positions = geo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const noise = Math.sin(x * 10) * Math.cos(z * 10) * 0.08;
    positions.setXYZ(i, x + noise, y * (0.8 + Math.abs(noise)), z + noise);
  }
  geo.computeVertexNormals();
  
  // Mesclar em 2 materiais (base + topo)
  const baseGeo = geo.clone();
  const topGeo = geo.clone();
  
  return [
    { geometry: baseGeo, material: materials.bushMid, scale: [1, 0.9, 1], y: 0 },
    { geometry: topGeo, material: materials.bushLight, scale: [0.85, 0.7, 0.85], y: radius * 0.3 },
  ];
}

function createFlowerGeometry(color) {
  const group = new THREE.Group();
  
  // Haste
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.025, 0.35, 4);
  const stem = new THREE.Mesh(stemGeo, materials.flowerStem);
  stem.position.y = 0.175;
  stem.castShadow = true;
  group.add(stem);
  
  // Pétalas
  const petalGeo = new THREE.ConeGeometry(0.1, 0.22, 4);
  let petalMat;
  switch (color) {
    case COLORS.flowerPink: petalMat = materials.flowerPink; break;
    case COLORS.flowerYellow: petalMat = materials.flowerYellow; break;
    case COLORS.flowerWhite: petalMat = materials.flowerWhite; break;
    case COLORS.flowerPurple: petalMat = materials.flowerPurple; break;
    case COLORS.flowerOrange: petalMat = materials.flowerOrange; break;
    default: petalMat = materials.flowerPink;
  }
  
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.08, 0.4, Math.sin(angle) * 0.08);
    petal.rotation.set(-Math.PI / 2.5, angle, 0);
    petal.scale.set(1, 1.3, 0.5);
    petal.castShadow = true;
    group.add(petal);
  }
  
  // Centro
  const centerGeo = new THREE.SphereGeometry(0.05, 6, 6);
  const center = new THREE.Mesh(centerGeo, materials.flowerCenter);
  center.position.y = 0.38;
  group.add(center);
  
  return group;
}

function createRockGeometry(baseRadius = 1) {
  const geo = new THREE.DodecahedronGeometry(baseRadius, 0);
  const positions = geo.attributes.position;
  
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const noise = 0.15 + Math.random() * 0.15;
    positions.setXYZ(i, 
      x + Math.sin(x * 7 + y * 5) * noise,
      y * (0.5 + Math.random() * 0.3) + Math.cos(x * 5 + z * 7) * noise * 0.5,
      z + Math.sin(z * 7 + y * 3) * noise
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function createMushroomGeometry(capRadius = 0.5, stemHeight = 0.4) {
  const group = new THREE.Group();
  
  const capGeo = new THREE.ConeGeometry(capRadius, capRadius * 0.5, 8);
  const capColor = Math.random() > 0.5 ? COLORS.mushroomCap : COLORS.mushroomCapAlt;
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ 
    color: capColor, 
    roughness: 0.6 
  }));
  cap.position.y = stemHeight + capRadius * 0.2;
  cap.castShadow = true;
  group.add(cap);
  
  // Manchas
  const spotGeo = new THREE.SphereGeometry(capRadius * 0.12, 6, 6);
  const spotMat = new THREE.MeshStandardMaterial({ color: COLORS.mushroomSpot, roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * capRadius * 0.6;
    const spot = new THREE.Mesh(spotGeo, spotMat);
    spot.position.set(Math.cos(angle) * r, stemHeight + capRadius * 0.35, Math.sin(angle) * r);
    spot.scale.set(1, 0.4, 1);
    group.add(spot);
  }
  
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.09, stemHeight, 6);
  const stem = new THREE.Mesh(stemGeo, materials.mushroomStem);
  stem.position.y = stemHeight / 2;
  stem.castShadow = true;
  group.add(stem);
  
  return group;
}

function createLogGeometry(length = 3, radius = 0.3) {
  const geo = new THREE.CylinderGeometry(radius * 0.9, radius, length, 6, 1, false);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function createPondGeometry(radius = 6) {
  const group = new THREE.Group();
  
  // Água
  const waterGeo = new THREE.CircleGeometry(radius, 32);
  const water = new THREE.Mesh(waterGeo, materials.water);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  water.receiveShadow = true;
  group.add(water);
  
  // Margem
  const shoreGeo = new THREE.RingGeometry(radius, radius + 0.8, 32);
  const shore = new THREE.Mesh(shoreGeo, materials.sand);
  shore.rotation.x = -Math.PI / 2;
  shore.position.y = 0.02;
  shore.receiveShadow = true;
  group.add(shore);
  
  return group;
}

function createBurrowGeometry() {
  const group = new THREE.Group();
  
  const entranceGeo = new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const entrance = new THREE.Mesh(entranceGeo, new THREE.MeshStandardMaterial({ 
    color: COLORS.burrowEntrance, 
    roughness: 0.9, 
    side: THREE.DoubleSide 
  }));
  entrance.rotation.x = -Math.PI / 2;
  entrance.position.y = 0.1;
  entrance.receiveShadow = true;
  group.add(entrance);
  
  const interiorGeo = new THREE.CylinderGeometry(1.2, 1, 0.5, 12, 1, true);
  const interior = new THREE.Mesh(interiorGeo, materials.burrowDark);
  interior.position.y = 0.25;
  group.add(interior);
  
  const dirtGeo = new THREE.RingGeometry(1.5, 2.2, 16);
  const dirt = new THREE.Mesh(dirtGeo, materials.dirt);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.01;
  dirt.receiveShadow = true;
  group.add(dirt);
  
  return group;
}

function createFireflyGeometry(count = 8, radius = 3) {
  const group = new THREE.Group();
  const particleGeo = new THREE.SphereGeometry(0.05, 4, 4);
  
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const y = Math.random() * 2 + 0.5;
    
    const particle = new THREE.Mesh(particleGeo, materials.firefly);
    particle.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    particle.userData = { 
      baseY: y, 
      angle: angle, 
      radius: r, 
      speed: 0.5 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2 
    };
    group.add(particle);
  }
  
  return group;
}

// ============================================
// COMPONENTES R3F
// ============================================

/**
 * Árvore procedural grande
 */
export function Tree({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  height = 6,
  layers = 3,
  baseRadius = 2.8,
  foliageColor,
  season = 'spring',
  fruits = 3,
  onInteract,
  ...props
}) {
  const groupRef = useRef();
  const [hovered, setHovered] = useState(false);
  
  const treeGeoms = useMemo(() => createTreeGeometries(height, layers, baseRadius), 
    [height, layers, baseRadius]);
  
  // Criar frutas usando useMemo (evita problema de parser com useEffect)
  const fruitMeshes = useMemo(() => {
    if (season !== 'spring' || fruits <= 0) return [];
    const meshes = [];
    for (let i = 0; i < fruits; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = baseRadius * (0.4 + Math.random() * 0.4);
      const y = height * (0.4 + Math.random() * 0.4);
      const fruitGeo = new THREE.SphereGeometry(0.12, 6, 6);
      const fruitMat = new THREE.MeshStandardMaterial({ 
        color: '#ef4444', 
        roughness: 0.3, 
        emissive: '#ef4444', 
        emissiveIntensity: 0.2 
      });
      const fruit = new THREE.Mesh(fruitGeo, fruitMat);
      fruit.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      fruit.scale.setScalar(0.8 + Math.random() * 0.4);
      fruit.castShadow = true;
      meshes.push(fruit);
    }
    return meshes;
  }, [season, fruits, height, baseRadius]);
;
  
  return (
    <group 
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      {treeGeoms.map((layer, i) => (
        <mesh
          key={`tree_layer_${i}`}
          geometry={layer.geometry}
          material={season === 'autumn' ? materials.leavesAutumn : (layer.material || (i < 2 ? materials.trunk : materials.leavesMid))}
          castShadow
          receiveShadow
        />
      ))}
      {fruitMeshes.map((fruit, i) => (
        <mesh
          key={`fruit_${i}`}
          geometry={fruit.geometry}
          material={fruit.material}
          position={fruit.position}
          scale={fruit.scale}
          castShadow
        />
      ))}
      
      {/* Indicador de interação */}
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(2.5, 2.8, 16)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.4, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.1, 0]}
        />
      )}
    </group>
  );
}

/**
 * Árvore pequena
 */
export function SmallTree({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  height = 3.5,
  onInteract,
  ...props
}) {
  return (
    <group 
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={onInteract}
      {...props}
    >
      <mesh
        geometry={new THREE.CylinderGeometry(0.12, 0.25, height * 0.5, 5)}
        material={materials.trunkLight}
        position={[0, height * 0.25, 0]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={new THREE.ConeGeometry(1.5, height * 0.7, 6)}
        material={materials.leavesMid}
        position={[0, height * 0.6, 0]}
        castShadow
        receiveShadow
      />
    </group>
  );
}

/**
 * Arbusto
 */
export function Bush({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  berries = 2,
  flowers = false,
  flowerColor,
  onInteract,
  ...props
}) {
  const groupRef = useRef();
  const [hovered, setHovered] = useState(false);
  const berryRefs = useRef([]);
  const flowerRefs = useRef([]);
  
  const bushParts = useMemo(() => createBushGeometry(1.2), []);
  
  // Frutas
  useEffect(() => {
    if (berries > 0) {
      berryRefs.current = [];
      for (let i = 0; i < berries; i++) {
        const angle = Math.random() * Math.PI * 2;
        const r = 0.5 + Math.random() * 0.5;
        const y = 0.3 + Math.random() * 0.6;
        const berryGeo = new THREE.SphereGeometry(0.08, 6, 6);
        const berry = new THREE.Mesh(berryGeo, materials.berry);
        berry.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        berry.scale.setScalar(0.7 + Math.random() * 0.5);
        berry.castShadow = true;
        berryRefs.current.push(berry);
        if (groupRef.current) groupRef.current.add(berry);
      }
    }
    return () => berryRefs.current.forEach(b => b.parent?.remove(b));
  }, [berries]);
  
  // Flores no arbusto
  useEffect(() => {
    if (flowers) {
      flowerRefs.current = [];
      const petalMat = new THREE.MeshStandardMaterial({ 
        color: flowerColor || COLORS.flowerPink, 
        roughness: 0.4, 
        emissive: flowerColor || COLORS.flowerPink, 
        emissiveIntensity: 0.1 
      });
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + Math.random() * 0.5;
        const r = 0.6 + Math.random() * 0.4;
        const y = 0.4 + Math.random() * 0.5;
        const flower = new THREE.Mesh(
          new THREE.ConeGeometry(0.08, 0.18, 4),
          petalMat
        );
        flower.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        flower.rotation.set(-Math.PI / 2, angle, 0);
        flower.scale.set(1, 1.2, 0.5);
        flower.castShadow = true;
        flowerRefs.current.push(flower);
        if (groupRef.current) groupRef.current.add(flower);
      }
    }
    return () => flowerRefs.current.forEach(f => f.parent?.remove(f));
  }, [flowers, flowerColor]);
  
  return (
    <group 
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      {bushParts.map((part, i) => (
        <mesh
          key={`bush_${i}`}
          geometry={part.geometry}
          material={part.material}
          position={[0, part.y || 0, 0]}
          scale={part.scale || 1}
          castShadow
          receiveShadow
        />
      ))}
      
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(1.8, 2.1, 16)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.4, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.05, 0]}
        />
      )}
    </group>
  );
}

/**
 * Flor
 */
export function Flower({ 
  position = [0, 0, 0], 
  scale = 1,
  color,
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const flowerGroup = useRef();
  
  useEffect(() => {
    const group = createFlowerGeometry(color);
    if (flowerGroup.current) flowerGroup.current.add(group);
    return () => { if (flowerGroup.current) flowerGroup.current.remove(group); };
  }, [color]);
  
  return (
    <group 
      ref={flowerGroup}
      position={position}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(0.3, 0.4, 8)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.5, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, 0]}
        />
      )}
    </group>
  );
}

/**
 * Pedra
 */
export function Rock({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  hasMoss = false,
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const rockGeo = useMemo(() => createRockGeometry(1), []);
  
  return (
    <group 
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      <mesh
        geometry={rockGeo}
        material={hasMoss ? materials.moss : (scale > 1.2 ? materials.rockDark : materials.rockMid)}
        castShadow
        receiveShadow
      />
      {hasMoss && (
        <mesh
          geometry={new THREE.SphereGeometry(scale * 0.6, 8, 6)}
          material={materials.moss}
          position={[0, scale * 0.3, 0]}
          scale={[1.1, 0.3, 1.1]}
          castShadow
        />
      )}
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(scale * 1.3, scale * 1.5, 12)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.4, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.05, 0]}
        />
      )}
    </group>
  );
}

/**
 * Flor (wrapper para usar com estado)
 */
export function FlowerWrapper({ 
  object, 
  onInteract 
}) {
  const [picked, setPicked] = useState(false);
  const [hovered, setHovered] = useState(false);
  
  if (picked) return null;
  
  return (
    <Flower
      position={[object.position.x, object.position.y, object.position.z]}
      scale={object.scale || 1}
      color={object.state.color}
      onInteract={() => {
        setPicked(true);
        onInteract?.(object.id, 'pick');
      }}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    />
  );
}

/**
 * Cogumelo
 */
export function Mushroom({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  capRadius = 0.5,
  stemHeight = 0.4,
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const mushroomGroup = useRef();
  
  useEffect(() => {
    const group = createMushroomGeometry(capRadius, stemHeight);
    if (mushroomGroup.current) mushroomGroup.current.add(group);
    return () => { if (mushroomGroup.current) mushroomGroup.current.remove(group); };
  }, [capRadius, stemHeight]);
  
  return (
    <group 
      ref={mushroomGroup}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(0.6, 0.8, 12)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.4, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.02, 0]}
        />
      )}
    </group>
  );
}

/**
 * Tronco caído
 */
export function Log({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  scale = 1,
  length = 3,
  radius = 0.3,
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const logGeo = useMemo(() => createLogGeometry(length, radius), [length, radius]);
  
  return (
    <group 
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
      {...props}
    >
      <mesh
        geometry={logGeo}
        material={materials.logMain}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={new THREE.CylinderGeometry(radius * 1.1, radius * 0.8, 0.2, 6)}
        material={materials.logEnd}
        position={[length / 2, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={new THREE.CylinderGeometry(radius * 0.8, radius * 1.1, 0.2, 6)}
        material={materials.logEnd}
        position={[-length / 2, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      />
      {hovered && (
        <mesh
          geometry={new THREE.BoxGeometry(length + 0.5, 0.8, radius * 2 + 0.5)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.3, 
            wireframe: true 
          })}
          position={[0, 0.5, 0]}
        />
      )}
    </group>
  );
}

/**
 * Lago
 */
export function Pond({ 
  position = [0, 0, 0], 
  scale = 1,
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const pondGroup = useRef();
  
  useEffect(() => {
    const group = createPondGeometry(6 * (scale || 1));
    if (pondGroup.current) pondGroup.current.add(group);
    return () => { if (pondGroup.current) pondGroup.current.remove(group); };
  }, [scale]);
  
  return (
    <group 
      ref={pondGroup}
      position={position}
      scale={scale}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
    >
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(7, 7.5, 32)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#06b6d4', 
            transparent: true, 
            opacity: 0.3, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.1, 0]}
        />
      )}
    </group>
  );
}

/**
 * Toca
 */
export function Burrow({ 
  position = [0, 0, 0], 
  rotation = [0, 0, 0], 
  onInteract,
  ...props
}) {
  const [hovered, setHovered] = useState(false);
  const burrowGroup = useRef();
  
  useEffect(() => {
    const group = createBurrowGeometry();
    if (burrowGroup.current) burrowGroup.current.add(group);
    return () => { if (burrowGroup.current) burrowGroup.current.remove(group); };
  }, []);
  
  return (
    <group 
      ref={burrowGroup}
      position={position}
      rotation={rotation}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      onClick={onInteract}
    >
      {hovered && (
        <mesh
          geometry={new THREE.RingGeometry(2, 2.5, 16)}
          material={new THREE.MeshBasicMaterial({ 
            color: '#fde047', 
            transparent: true, 
            opacity: 0.4, 
            side: THREE.DoubleSide 
          })}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.15, 0]}
        />
      )}
    </group>
  );
}

/**
 * Vaga-lumes (partículas animadas)
 */
export function Fireflies({ 
  position = [0, 0, 0], 
  count = 8, 
  radius = 3,
  activeAtNight = true,
  ...props
}) {
  const particlesRef = useRef();
  const [isNight, setIsNight] = useState(false);
  
  useFrame((_, delta) => {
    if (!activeAtNight || !isNight || !particlesRef.current) return;
    
    particlesRef.current.children.forEach((particle) => {
      const { baseY, angle, radius: r, speed, phase } = particle.userData;
      particle.userData.phase = phase + delta * speed;
      particle.position.x = Math.cos(angle + particle.userData.phase) * r;
      particle.position.z = Math.sin(angle + particle.userData.phase) * r;
      particle.position.y = baseY + Math.sin(particle.userData.phase * 2) * 0.3;
      particle.material.opacity = 0.4 + Math.sin(particle.userData.phase * 3) * 0.4;
    });
  });
  
  // Receber hora do ambiente via context ou prop
  useEffect(() => {
    // TODO: conectar com environment context
    setIsNight(true); // temp
  }, []);
  
  const fireflyGroup = useMemo(() => createFireflyGeometry(count, radius), [count, radius]);
  
  return (
    <group position={position} {...props}>
      {isNight && (
        <group ref={particlesRef}>
          {fireflyGroup.children.map((p, i) => (
            <mesh
              key={i}
              geometry={p.geometry}
              material={materials.firefly}
              position={p.position}
            />
          ))}
        </group>
      )}
    </group>
  );
}

/**
 * Fábrica principal - escolhe componente baseado no tipo
 */
export function WorldObject({ 
  object, 
  onInteract,
  isNight = false 
}) {
  const pos = [object.position.x, object.position.y, object.position.z];
  const rot = object.rotation ? [object.rotation.x || 0, object.rotation.y || 0, object.rotation.z || 0] : [0, 0, 0];
  const scale = object.scale || 1;
  const state = object.state || {};
  
  const handleClick = (interaction) => onInteract?.(object.id, interaction);
  const handleInteraction = (interaction) => handleClick(interaction);
  
  switch (object.type) {
    case 'tree':
      return (
        <Tree
          position={pos}
          rotation={rot}
          scale={scale}
          height={state.height}
          layers={state.layers}
          baseRadius={state.baseRadius}
          foliageColor={state.foliageColor}
          season={state.season}
          fruits={state.fruits}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'small_tree':
      return (
        <SmallTree
          position={pos}
          rotation={rot}
          scale={scale}
          height={state.height}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'bush':
      return (
        <Bush
          position={pos}
          rotation={rot}
          scale={scale}
          berries={state.berries}
          flowers={state.flowers}
          flowerColor={state.flowerColor}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'flower':
      return (
        <FlowerWrapper
          object={object}
          onInteract={handleClick}
        />
      );
      
    case 'rock':
      return (
        <Rock
          position={pos}
          rotation={rot}
          scale={scale}
          hasMoss={state.hasMoss}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'log':
      return (
        <Log
          position={pos}
          rotation={rot}
          scale={scale}
          length={state.length}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'mushroom':
      return (
        <Mushroom
          position={pos}
          rotation={rot}
          scale={scale}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'pond':
      return (
        <Pond
          position={pos}
          scale={scale}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'burrow':
      return (
        <Burrow
          position={pos}
          rotation={rot}
          onInteract={(interaction) => handleClick(interaction)}
        />
      );
      
    case 'firefly_spawn':
      return (
        <Fireflies
          position={pos}
          count={state.count}
          radius={state.radius}
          activeAtNight={state.activeAtNight}
        />
      );
      
    default:
      return null;
  }
}

export { materials, COLORS };