/**
 * worldObjects.js — Definição dos 25+ objetos interativos da floresta
 * Formato exato conforme especificação do contexto.txt.txt
 */

// Posições base para distribuição orgânica (ajuste fino depois)
const basePositions = {
  trees: [
    { x: 7.0, z: -9.0 },
    { x: -8.0, z: 6.0 },
  ],
  burrows: [
    { x: 0.5, z: 1.5 },
  ],
  ponds: [
    { x: -5.0, z: -4.0 },
  ],
  rocks: [
    { x: 3.0, z: 2.0 },
    { x: -2.0, z: -6.0 },
    { x: 6.0, z: 4.0 },
    { x: -7.0, z: -2.0 },
    { x: 1.0, z: 8.0 },
  ],
  bushes: [
    { x: 4.0, z: -3.0 },
    { x: -3.0, z: 5.0 },
    { x: 8.0, z: 1.0 },
    { x: -6.0, z: -5.0 },
    { x: 2.0, z: -7.0 },
    { x: -4.0, z: 3.0 },
    { x: 5.0, z: 6.0 },
    { x: -1.0, z: -8.0 },
  ],
  flowers: [
    { x: 3.5, z: -2.5 },
    { x: -2.5, z: 4.5 },
    { x: 7.5, z: 0.5 },
    { x: -5.5, z: -4.5 },
    { x: 1.5, z: -6.5 },
    { x: -3.5, z: 2.5 },
    { x: 4.5, z: 5.5 },
    { x: -0.5, z: -7.5 },
  ],
  computers: [
    { x: 0.0, z: 0.0 },
  ],
};

/**
 * Gera a lista completa de objetos do mundo (mínimo 25)
 * @returns {Array<Object>} Array de objetos no formato exato
 */
export function generateWorldObjects() {
  const objects = [];
  let idCounter = 0;

  const nextId = (prefix) => `${prefix}_${String(++idCounter).padStart(2, '0')}`;

  // Trees (2) — shake, fruits/max_fruits
  basePositions.trees.forEach((pos, i) => {
    objects.push({
      id: nextId('tree'),
      type: 'tree',
      name: i === 0 ? 'Árvore Grande' : 'Árvore Frutífera',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['shake'],
      state: { fruits: 5, max_fruits: 5 },
    });
  });

  // Burrow (1) — enter, last_visited
  basePositions.burrows.forEach((pos) => {
    objects.push({
      id: nextId('burrow'),
      type: 'burrow',
      name: 'Toca Aconchegante',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['enter'],
      state: { last_visited: null },
    });
  });

  // Pond (1) — drink
  basePositions.ponds.forEach((pos) => {
    objects.push({
      id: nextId('pond'),
      type: 'pond',
      name: 'Lagoa Cristalina',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['drink'],
      state: {},
    });
  });

  // Rocks (5) — inspect, discovered:bool
  basePositions.rocks.forEach((pos) => {
    objects.push({
      id: nextId('rock'),
      type: 'rock',
      name: 'Pedra Antiga',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['inspect'],
      state: { discovered: false },
    });
  });

  // Bushes (8) — inspect, harvest, berries/max
  basePositions.bushes.forEach((pos) => {
    objects.push({
      id: nextId('bush'),
      type: 'bush',
      name: 'Arbusto de Frutas',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['inspect', 'harvest'],
      state: { berries: 3, max: 3 },
    });
  });

  // Flowers (8) — sniff, discovered:bool
  basePositions.flowers.forEach((pos) => {
    objects.push({
      id: nextId('flower'),
      type: 'flower',
      name: 'Flor Silvestre',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['sniff'],
      state: { discovered: false },
    });
  });

  // Computer (1) — inspect, use, power/plugged/boot_seq
  basePositions.computers.forEach((pos) => {
    objects.push({
      id: nextId('computer'),
      type: 'computer',
      name: 'Terminal de Pesquisa',
      position: { x: pos.x, y: 0.0, z: pos.z },
      interactions: ['inspect', 'use'],
      state: { power: 100, plugged: true, boot_seq: 0 },
    });
  });

  // Validação: mínimo 25 objetos
  console.assert(objects.length >= 25, `Mundo deve ter ≥25 objetos, tem ${objects.length}`);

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
 * Tipos de interação por tipo de objeto
 */
export const INTERACTIONS_BY_TYPE = {
  tree: ['shake'],
  burrow: ['enter'],
  pond: ['drink'],
  rock: ['inspect'],
  bush: ['inspect', 'harvest'],
  flower: ['sniff'],
  computer: ['inspect', 'use'],
};

/**
 * Rótulos amigáveis para interações (pt-BR)
 */
export const INTERACTION_LABELS = {
  shake: 'Sacudir',
  enter: 'Entrar',
  drink: 'Beber',
  inspect: 'Inspecionar',
  harvest: 'Colher',
  sniff: 'Cheirar',
  use: 'Usar',
};