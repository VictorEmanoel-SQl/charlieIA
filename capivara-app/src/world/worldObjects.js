/**
 * worldObjects.js — Objetos do mundo low-poly detalhados
 * Estilo cozy/low-poly inspirado nas screenshots de referência
 * Mundo circular espaçoso com 30+ objetos bem distribuídos
 */

import * as THREE from 'three';

// ============================================
// CONFIGURAÇÃO DO MUNDO
// ============================================

const WORLD_RADIUS = 45; // Mundo circular espaçoso
const OBJECT_COUNT = {
  trees: 6,       // Árvores grandes
  smallTrees: 8,  // Árvores menores
  bushes: 12,     // Arbustos
  flowers: 15,    // Flores em grupos
  rocks: 8,       // Pedras variadas
  logs: 4,        // Troncos caídos
  mushrooms: 6,   // Cogumelos
  pond: 1,        // Lago
  burrow: 1,      // Toca
  fireflies: 3,   // Vaga-lumes (pontos de luz)
};

// Paleta de cores low-poly cozy
const COLORS = {
  // Terreno
  grassLight: '#4ade80',
  grassMid: '#22c55e',
  grassDark: '#16a34a',
  dirt: '#8b6f4f',
  sand: '#fde68a',
  
  // Árvores
  trunk: '#5d4037',
  trunkLight: '#6d4c41',
  leavesLight: '#4ade80',
  leavesMid: '#22c55e',
  leavesDark: '#15803d',
  leavesAutumn: '#fb923c',
  
  // Arbustos
  bushLight: '#4ade80',
  bushMid: '#22c55e',
  bushDark: '#16a34a',
  berry: '#ef4444',
  
  // Flores
  flowerPink: '#f472b6',
  flowerYellow: '#fde047',
  flowerWhite: '#fafafa',
  flowerPurple: '#c084fc',
  flowerOrange: '#fb923c',
  flowerRed: '#ef4444',
  stem: '#166534',
  
  // Pedras
  rockLight: '#9ca3af',
  rockMid: '#6b7280',
  rockDark: '#374151',
  moss: '#2dd4bf',
  
  // Água
  waterShallow: '#06b6d4',
  waterDeep: '#0e7490',
  waterSurface: '#22d3ee',
  
  // Toca
  burrowEntrance: '#374151',
  burrowDark: '#111827',
  
  // Troncos
  logMain: '#4b382a',
  logEnd: '#5d4037',
  
  // Cogumelos
  mushroomCap: '#f87171',
  mushroomCapAlt: '#fde047',
  mushroomStem: '#f5f5dc',
  mushroomSpot: '#fafafa',
  
  // Vaga-lumes
  firefly: '#fde047',
};

/**
 * Gera posição aleatória dentro do círculo (com margem)
 */
function randomPosition(radius = WORLD_RADIUS - 5, minRadius = 3) {
  const r = Math.sqrt(Math.random()) * (radius - minRadius) + minRadius;
  const theta = Math.random() * Math.PI * 2;
  return [r * Math.cos(theta), 0, r * Math.sin(theta)];
}

/**
 * Verifica se posição está longe o suficiente de outras
 */
function isPositionValid(pos, existingPositions, minDist = 4) {
  return !existingPositions.some(existing => {
    const dx = pos[0] - existing[0];
    const dz = pos[2] - existing[2];
    return Math.sqrt(dx * dx + dz * dz) < minDist;
  });
}

/**
 * Gera todas as posições válidas
 */
function generatePositions(count, minDist = 4) {
  const positions = [];
  let attempts = 0;
  const maxAttempts = count * 50;
  
  while (positions.length < count && attempts < maxAttempts) {
    const pos = randomPosition();
    if (isPositionValid(pos, positions, minDist)) {
      positions.push(pos);
    }
    attempts++;
  }
  return positions;
}

// ============================================
// GERADORES DE GEOMETRIA LOW-POLY
// ============================================

/**
 * Cria geometria de tronco (cilindro cônico low-poly)
 */
function createTrunkGeometry(height = 2, radiusTop = 0.25, radiusBottom = 0.45, radialSegments = 6) {
  return new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, 1, false);
}

/**
 * Cria geometria de copa da árvore (camadas de cones/icosahedros)
 */
function createFoliageGeometry(layers = 3, baseRadius = 2.5, height = 4, radialSegments = 6) {
  const geometries = [];
  
  for (let i = 0; i < layers; i++) {
    const progress = i / (layers - 1);
    const layerHeight = height / layers;
    const y = progress * height;
    const radius = baseRadius * (1 - progress * 0.6);
    
    // Alternar entre cone e icosaedro para variação
    if (i % 2 === 0) {
      const geo = new THREE.ConeGeometry(radius, layerHeight * 1.5, radialSegments);
      geo.translate(0, y + layerHeight * 0.5, 0);
      geometries.push(geo);
    } else {
      const geo = new THREE.IcosahedronGeometry(radius * 0.85, 0);
      geo.translate(0, y + layerHeight * 0.7, 0);
      geo.scale(1, 0.7, 1);
      geometries.push(geo);
    }
  }
  
  // Mesclar geometrias
  const merged = BufferGeometryUtils.mergeGeometries(geometries);
  return merged;
}

/**
 * Cria arbusto (esfera achatada com ruído)
 */
function createBushGeometry(radius = 1.2, widthSegments = 7, heightSegments = 5) {
  const geo = new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  geo.scale(1, 0.6, 1);
  
  // Adicionar variação nos vértices
  const positions = geo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    
    // Ruído simples baseado na posição
    const noise = Math.sin(x * 10) * Math.cos(z * 10) * 0.08;
    positions.setXYZ(i, x + noise, y * (0.8 + Math.abs(noise)), z + noise);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cria flor (haste + pétalas)
 */
function createFlowerGeometry(petalCount = 6) {
  const group = new THREE.Group();
  
  // Haste
  const stemGeo = new THREE.CylinderGeometry(0.02, 0.03, 0.4, 4);
  const stemMat = new THREE.MeshStandardMaterial({ color: COLORS.stem, roughness: 0.8 });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.2;
  group.add(stem);
  
  // Pétalas
  const petalGeo = new THREE.ConeGeometry(0.12, 0.25, 4);
  const petalColors = [COLORS.flowerPink, COLORS.flowerYellow, COLORS.flowerWhite, COLORS.flowerPurple, COLORS.flowerOrange];
  const color = petalColors[Math.floor(Math.random() * petalColors.length)];
  const petalMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, emissive: color, emissiveIntensity: 0.1 });
  
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.position.set(Math.cos(angle) * 0.15, 0.5, Math.sin(angle) * 0.15);
    petal.rotation.set(-Math.PI / 3, angle, 0);
    petal.scale.set(1, 1.2, 0.6);
    group.add(petal);
  }
  
  // Centro
  const centerGeo = new THREE.SphereGeometry(0.06, 6, 6);
  const centerMat = new THREE.MeshStandardMaterial({ color: COLORS.flowerYellow, emissive: COLORS.flowerYellow, emissiveIntensity: 0.2 });
  const center = new THREE.Mesh(centerGeo, centerMat);
  center.position.y = 0.42;
  group.add(center);
  
  return group;
}

/**
 * Cria pedra irregular (dodecaedro distorcido)
 */
function createRockGeometry(baseRadius = 1, detail = 0) {
  const geo = new THREE.DodecahedronGeometry(baseRadius, detail);
  
  // Distorcer vértices para forma irregular
  const positions = geo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    
    const noise = 0.15 + Math.random() * 0.15;
    const nx = x + Math.sin(x * 7 + y * 5) * noise;
    const ny = y * (0.5 + Math.random() * 0.3) + Math.cos(x * 5 + z * 7) * noise * 0.5;
    const nz = z + Math.sin(z * 7 + y * 3) * noise;
    
    positions.setXYZ(i, nx, ny, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cria tronco caído
 */
function createLogGeometry(length = 3, radius = 0.3) {
  const geo = new THREE.CylinderGeometry(radius * 0.9, radius, length, 6, 1, false);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Cria cogumelo
 */
function createMushroomGeometry(capRadius = 0.5, stemHeight = 0.4) {
  const group = new THREE.Group();
  
  // Chapéu (cone achatado)
  const capGeo = new THREE.ConeGeometry(capRadius, capRadius * 0.5, 8);
  const capColors = [COLORS.mushroomCap, COLORS.mushroomCapAlt];
  const capMat = new THREE.MeshStandardMaterial({ color: capColors[Math.floor(Math.random() * capColors.length)], roughness: 0.6 });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = stemHeight + capRadius * 0.2;
  group.add(cap);
  
  // Manchas no chapéu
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
  
  // Haste
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.09, stemHeight, 6);
  const stemMat = new THREE.MeshStandardMaterial({ color: COLORS.mushroomStem, roughness: 0.7 });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = stemHeight / 2;
  group.add(stem);
  
  return group;
}

/**
 * Cria lago (plano com geometria de margem)
 */
function createPondGeometry(radius = 6) {
  const group = new THREE.Group();
  
  // Água
  const waterGeo = new THREE.CircleGeometry(radius, 32);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: COLORS.waterDeep,
    metalness: 0,
    roughness: 0.05,
    transmission: 0.9,
    thickness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    side: THREE.DoubleSide,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  group.add(water);
  
  // Margem (anel de areia/terra)
  const shoreGeo = new THREE.RingGeometry(radius, radius + 0.8, 32);
  const shoreMat = new THREE.MeshStandardMaterial({ color: COLORS.sand, roughness: 0.9, side: THREE.DoubleSide });
  const shore = new THREE.Mesh(shoreGeo, shoreMat);
  shore.rotation.x = -Math.PI / 2;
  shore.position.y = 0.02;
  group.add(shore);
  
  // Pedras na margem
  const rockCount = 8;
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + Math.random() * 0.3;
    const r = radius + Math.random() * 0.6;
    const rockGeo = createRockGeometry(0.3 + Math.random() * 0.3);
    const rockMat = new THREE.MeshStandardMaterial({ 
      color: [COLORS.rockLight, COLORS.rockMid, COLORS.rockDark][Math.floor(Math.random() * 3)],
      roughness: 0.9 
    });
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(Math.cos(angle) * r, 0.15, Math.sin(angle) * r);
    rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    group.add(rock);
  }
  
  return group;
}

/**
 * Cria toca
 */
function createBurrowGeometry() {
  const group = new THREE.Group();
  
  // Entrada (semi-esfera)
  const entranceGeo = new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const entranceMat = new THREE.MeshStandardMaterial({ color: COLORS.burrowEntrance, roughness: 0.9, side: THREE.DoubleSide });
  const entrance = new THREE.Mesh(entranceGeo, entranceMat);
  entrance.rotation.x = -Math.PI / 2;
  entrance.position.y = 0.1;
  group.add(entrance);
  
  // Interior escuro
  const interiorGeo = new THREE.CylinderGeometry(1.2, 1, 0.5, 12, 1, true);
  const interiorMat = new THREE.MeshStandardMaterial({ color: COLORS.burrowDark, side: THREE.BackSide });
  const interior = new THREE.Mesh(interiorGeo, interiorMat);
  interior.position.y = 0.25;
  group.add(interior);
  
  // Terra ao redor
  const dirtGeo = new THREE.RingGeometry(1.5, 2.2, 16);
  const dirtMat = new THREE.MeshStandardMaterial({ color: COLORS.dirt, roughness: 0.95, side: THREE.DoubleSide });
  const dirt = new THREE.Mesh(dirtGeo, dirtMat);
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.01;
  group.add(dirt);
  
  return group;
}

// ============================================
// GERAÇÃO COMPLETA DO MUNDO
// ============================================

/**
 * Gera todos os objetos do mundo com posições bem distribuídas
 */
export function generateWorldObjects() {
  const objects = [];
  const existingPositions = [];
  let idCounter = 0;
  
  const nextId = (prefix) => `${prefix}_${String(++idCounter).padStart(2, '0')}`;
  
  // 1. ÁRVORES GRANDES (6) - distantes umas das outras
  const treePositions = generatePositions(OBJECT_COUNT.trees, 12);
  treePositions.forEach((pos, i) => {
    const height = 5 + Math.random() * 2;
    const layers = 3 + Math.floor(Math.random() * 2);
    const baseRadius = 2.5 + Math.random() * 0.8;
    const seasonVariation = Math.random();
    
    let foliageColor;
    if (seasonVariation < 0.7) {
      foliageColor = [COLORS.leavesLight, COLORS.leavesMid, COLORS.leavesDark][Math.floor(Math.random() * 3)];
    } else {
      foliageColor = COLORS.leavesAutumn;
    }
    
    objects.push({
      id: nextId('tree'),
      type: 'tree',
      name: i < 2 ? 'Árvore Grande' : 'Árvore Frutífera',
      position: { x: pos[0], y: 0, z: pos[1] },
      rotation: { y: Math.random() * Math.PI * 2 },
      scale: 1 + Math.random() * 0.3,
      interactions: ['shake', 'climb'],
      state: { 
        fruits: Math.floor(Math.random() * 3) + 3, 
        max_fruits: 5,
        height,
        layers,
        baseRadius,
        foliageColor,
        season: seasonVariation < 0.7 ? 'spring' : 'autumn'
      },
      geometry: 'procedural_tree',
    });
    existingPositions.push([pos[0], pos[1]]);
  });
  
  // 2. ÁRVORES PEQUENAS/MÉDIAS (8)
  const smallTreePositions = generatePositions(OBJECT_COUNT.smallTrees, 8);
  smallTreePositions.forEach((pos) => {
    const height = 2.5 + Math.random() * 2;
    objects.push({
      id: nextId('sapling'),
      type: 'small_tree',
      name: 'Arvoreta',
      position: { x: pos[0], y: 0, z: pos[1] },
      rotation: { y: Math.random() * Math.PI * 2 },
      scale: 0.6 + Math.random() * 0.4,
      interactions: ['shake', 'inspect'],
      state: { 
        fruits: Math.floor(Math.random() * 2), 
        max_fruits: 2,
        height,
        discovered: Math.random() > 0.5
      },
      geometry: 'procedural_tree_small',
    });
    existingPositions.push([pos[0], pos[1]]);
  });
  
  // 3. ARBUSTOS (12) - em grupos
  const bushPositions = generatePositions(OBJECT_COUNT.bushes, 5);
  bushPositions.forEach((pos) => {
    const hasBerries = Math.random() > 0.3;
    const berryCount = hasBerries ? Math.floor(Math.random() * 4) + 1 : 0;
    const bushType = Math.random();
    
    objects.push({
      id: nextId('bush'),
      type: 'bush',
      name: bushType < 0.5 ? 'Arbusto de Frutas' : 'Arbusto Florido',
      position: { x: pos[0], y: 0, z: pos[1] },
      rotation: { y: Math.random() * Math.PI * 2 },
      scale: 0.8 + Math.random() * 0.4,
      interactions: ['inspect', 'harvest', 'hide'],
      state: { 
        berries: berryCount, 
        max: 4,
        flowers: bushType >= 0.5,
        flowerColor: [COLORS.flowerPink, COLORS.flowerWhite, COLORS.flowerPurple][Math.floor(Math.random() * 3)],
        discovered: Math.random() > 0.4
      },
      geometry: 'procedural_bush',
    });
    existingPositions.push([pos[0], pos[1]]);
  });
  
  // 4. FLORES (15) - em pequenos grupos de 3
  const flowerGroups = 5;
  const flowersPerGroup = 3;
  for (let g = 0; g < flowerGroups; g++) {
    const centerPos = randomPosition(WORLD_RADIUS - 8, 5);
    const groupColor = [COLORS.flowerPink, COLORS.flowerYellow, COLORS.flowerWhite, COLORS.flowerPurple, COLORS.flowerOrange][g % 5];
    
    for (let i = 0; i < flowersPerGroup; i++) {
      const angle = (i / flowersPerGroup) * Math.PI * 2 + Math.random() * 0.5;
      const r = 0.5 + Math.random() * 0.8;
      const pos = [centerPos[0] + Math.cos(angle) * r, 0, centerPos[1] + Math.sin(angle) * r];
      
      objects.push({
        id: nextId('flower'),
        type: 'flower',
        name: 'Flor Silvestre',
        position: { x: pos[0], y: 0, z: pos[1] },
        scale: 0.7 + Math.random() * 0.4,
        interactions: ['sniff', 'pick'],
        state: { 
          color: groupColor,
          discovered: Math.random() > 0.6,
          picked: false
        },
        geometry: 'procedural_flower',
      });
    }
  }
  
  // 5. PEDRAS (8) - variadas
  const rockPositions = generatePositions(OBJECT_COUNT.rocks, 6);
  rockPositions.forEach((pos) => {
    const size = 0.6 + Math.random() * 1.2;
    const rockType = Math.random();
    
    objects.push({
      id: nextId('rock'),
      type: 'rock',
      name: rockType < 0.3 ? 'Pedra Musgosa' : rockType < 0.6 ? 'Pedra Grande' : 'Seixo',
      position: { x: pos[0], y: 0, z: pos[1] },
      rotation: { x: (Math.random() - 0.5) * 0.5, y: Math.random() * Math.PI * 2, z: (Math.random() - 0.5) * 0.3 },
      scale: size,
      interactions: ['inspect', 'sit', 'climb'],
      state: { 
        discovered: Math.random() > 0.5,
        hasMoss: rockType < 0.3,
        mossColor: COLORS.moss,
        size
      },
      geometry: 'procedural_rock',
    });
    existingPositions.push([pos[0], pos[1]]);
  });
  
  // 6. TRONCOS CAÍDOS (4)
  const logPositions = generatePositions(OBJECT_COUNT.logs, 8);
  logPositions.forEach((pos) => {
    objects.push({
      id: nextId('log'),
      type: 'log',
      name: 'Tronco Caído',
      position: { x: pos[0], y: 0.2, z: pos[1] },
      rotation: { y: Math.random() * Math.PI * 2, z: (Math.random() - 0.5) * 0.2 },
      scale: 1 + Math.random() * 0.5,
      interactions: ['inspect', 'sit', 'cross', 'mushrooms'],
      state: { 
        hasMushrooms: Math.random() > 0.5,
        hollow: Math.random() > 0.7,
        length: 2 + Math.random() * 2
      },
      geometry: 'procedural_log',
    });
    existingPositions.push([pos[0], pos[1]]);
  });
  
  // 7. COGUMELOS (6) - perto de troncos/árvores
  const mushroomPositions = generatePositions(OBJECT_COUNT.mushrooms, 4);
  mushroomPositions.forEach((pos) => {
    objects.push({
      id: nextId('mushroom'),
      type: 'mushroom',
      name: Math.random() > 0.5 ? 'Cogumelo Vermelho' : 'Cogumelo Amarelo',
      position: { x: pos[0], y: 0, z: pos[1] },
      scale: 0.7 + Math.random() * 0.5,
      interactions: ['inspect', 'pick'],
      state: { 
        edible: Math.random() > 0.3,
        picked: false,
        glowsAtNight: Math.random() > 0.8
      },
      geometry: 'procedural_mushroom',
    });
  });
  
  // 8. LAGO (1) - central-ish
  const pondPos = randomPosition(WORLD_RADIUS * 0.4, 8);
  objects.push({
    id: nextId('pond'),
    type: 'pond',
    name: 'Lago Cristalino',
    position: { x: pondPos[0], y: 0, z: pondPos[1] },
    scale: 1.2 + Math.random() * 0.5,
    interactions: ['drink', 'fish', 'reflect', 'swim'],
    state: { 
      waterLevel: 1,
      clarity: 0.9,
      hasFish: true,
      lilyPads: Math.floor(Math.random() * 4) + 2,
      discovered: true
    },
    geometry: 'procedural_pond',
  });
  existingPositions.push([pondPos[0], pondPos[1]]);
  
  // 9. TOCA (1) - escondida
  const burrowPos = randomPosition(WORLD_RADIUS * 0.6, 10);
  objects.push({
    id: nextId('burrow'),
    type: 'burrow',
    name: 'Toca Aconchegante',
    position: { x: burrowPos[0], y: 0, z: burrowPos[1] },
    rotation: { y: Math.random() * Math.PI * 2 },
    interactions: ['enter', 'sleep', 'store', 'hide'],
    state: { 
      occupied: false,
      last_visited: null,
      cozyLevel: Math.floor(Math.random() * 3) + 3,
      hasStorage: true,
      beds: 2
    },
    geometry: 'procedural_burrow',
  });
  existingPositions.push([burrowPos[0], burrowPos[1]]);
  
  // 10. VAGA-LUMES (3 pontos de luz noturnos)
  const fireflyPositions = generatePositions(OBJECT_COUNT.fireflies, 10);
  fireflyPositions.forEach((pos) => {
    objects.push({
      id: nextId('firefly'),
      type: 'firefly_spawn',
      name: 'Vaga-Lumes',
      position: { x: pos[0], y: 1 + Math.random() * 2, z: pos[1] },
      scale: 1,
      interactions: ['watch'],
      state: { 
        activeAtNight: true,
        color: COLORS.firefly,
        count: 5 + Math.floor(Math.random() * 5),
        radius: 3 + Math.random() * 2
      },
      geometry: 'particle_firefly',
    });
  });
  
  console.log(`[World] Gerados ${objects.length} objetos no mundo circular (raio ${WORLD_RADIUS})`);
  return objects;
}

/**
 * Obtém objeto por ID
 */
export function getObjectById(objects, id) {
  return objects.find((obj) => obj.id === id);
}

/**
 * Atualiza estado de um objeto (imutável)
 */
export function updateObjectState(objects, id, newState) {
  return objects.map((obj) =>
    obj.id === id ? { ...obj, state: { ...obj.state, ...newState } } : obj
  );
}

/**
 * Interações por tipo
 */
export const INTERACTIONS_BY_TYPE = {
  tree: ['shake', 'climb'],
  small_tree: ['shake', 'inspect'],
  bush: ['inspect', 'harvest', 'hide'],
  flower: ['sniff', 'pick'],
  rock: ['inspect', 'sit', 'climb'],
  log: ['inspect', 'sit', 'cross', 'mushrooms'],
  mushroom: ['inspect', 'pick'],
  pond: ['drink', 'fish', 'reflect', 'swim'],
  burrow: ['enter', 'sleep', 'store', 'hide'],
  firefly_spawn: ['watch'],
};

export const INTERACTION_LABELS = {
  shake: 'Sacudir',
  climb: 'Subir',
  inspect: 'Inspecionar',
  harvest: 'Colher',
  hide: 'Esconder',
  sniff: 'Cheirar',
  pick: 'Colher',
  sit: 'Sentar',
  cross: 'Atravessar',
  mushrooms: 'Ver Cogumelos',
  drink: 'Beber',
  fish: 'Pescar',
  reflect: 'Ver Reflexo',
  swim: 'Nadar',
  enter: 'Entrar',
  sleep: 'Dormir',
  store: 'Guardar',
  watch: 'Observar',
};

export { WORLD_RADIUS, COLORS, OBJECT_COUNT };