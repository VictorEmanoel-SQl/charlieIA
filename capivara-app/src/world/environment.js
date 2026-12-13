/**
 * environment.js — Simulação de ambiente vivo (tempo de simulação separado do real)
 * Controla: estação, hora, luz, clima, temperatura, umidade, solo, nutrientes
 */

// Estado inicial do ambiente (padrão primavera, tarde)
export const INITIAL_ENVIRONMENT = {
  season: 'primavera',
  hour: 16,
  period: 'tarde',
  temperature: 22.5,
  humidity: 55.0,
  rain: false,
  weather: 'clear',
  light: 0.62, // 0-1 controla intensidade/cor da luz da cena
  soil_moisture: 0.55,
  nutrients: 0.5,
};

// Constantes de simulação
const SEASONS = ['primavera', 'verão', 'outono', 'inverno'];
const SEASON_DURATION_HOURS = 24 * 7; // 7 dias por estação (tempo de simulação)
const DAY_DURATION_MS = 60 * 1000; // 1 minuto real = 24h simulação (ajustável)
const TIME_SCALE = 1.0; // Multiplicador de velocidade (1.0 = normal)

/**
 * Calcula o fator de luz (0-1) baseado na hora do dia
 * 0 = meia-noite escuro, 1 = meio-dia pleno
 */
export function calculateLightFactor(hour) {
  // Curva senoidal suave: nascer 6h, pôr 18h
  const normalizedHour = (hour % 24) / 24;
  const lightCurve = Math.sin(normalizedHour * 2 * Math.PI - Math.PI / 2);
  // Mapear de [-1, 1] para [0.1, 1.0] (mínimo 0.1 para nunca ficar totalmente escuro)
  return Math.max(0.1, Math.min(1.0, (lightCurve + 1) / 2 * 0.9 + 0.1));
}

/**
 * Determina período do dia baseado na hora
 */
export function getPeriod(hour) {
  const h = hour % 24;
  if (h >= 5 && h < 12) return 'manhã';
  if (h >= 12 && h < 18) return 'tarde';
  if (h >= 18 && h < 22) return 'noite';
  return 'madrugada';
}

/**
 * Atualiza temperatura baseada em estação, hora e clima
 */
export function calculateTemperature(baseTemp, hour, season, weather) {
  let temp = baseTemp;

  // Variação diária (±5°C)
  const dailyVariation = Math.sin(((hour % 24) - 6) / 24 * 2 * Math.PI) * 5;
  temp += dailyVariation;

  // Ajuste sazonal
  const seasonOffsets = { primavera: 2, verão: 8, outono: -2, inverno: -8 };
  temp += seasonOffsets[season] || 0;

  // Clima
  if (weather === 'rain') temp -= 3;
  if (weather === 'storm') temp -= 5;
  if (weather === 'clear') temp += 1;

  return Math.round(temp * 10) / 10;
}

/**
 * Atualiza umidade baseada em clima e hora
 */
export function calculateHumidity(baseHumidity, hour, weather, rain) {
  let humidity = baseHumidity;

  // Variação diária (mais úmido de madrugada)
  const dailyVariation = Math.sin(((hour % 24) + 6) / 24 * 2 * Math.PI) * 15;
  humidity += dailyVariation;

  // Chuva aumenta umidade
  if (rain) humidity += 20;
  if (weather === 'storm') humidity += 30;

  return Math.max(10, Math.min(100, Math.round(humidity * 10) / 10));
}

/**
 * Transição de clima (Markov chain simples)
 */
export function nextWeather(currentWeather, season) {
  const transitions = {
    clear: { clear: 0.7, cloudy: 0.2, rain: 0.1 },
    cloudy: { clear: 0.3, cloudy: 0.5, rain: 0.2 },
    rain: { clear: 0.2, cloudy: 0.3, rain: 0.4, storm: 0.1 },
    storm: { rain: 0.6, storm: 0.3, cloudy: 0.1 },
  };

  const probs = transitions[currentWeather] || transitions.clear;
  const rand = Math.random();
  let cumulative = 0;

  for (const [weather, prob] of Object.entries(probs)) {
    cumulative += prob;
    if (rand <= cumulative) return weather;
  }
  return 'clear';
}

/**
 * Verifica se está chovendo baseado no clima
 */
export function isRaining(weather) {
  return weather === 'rain' || weather === 'storm';
}

/**
 * Avança o tempo de simulação
 * @param {Object} env - Estado atual do ambiente
 * @param {number} deltaMs - Delta time em milissegundos (tempo real)
 * @param {number} timeScale - Multiplicador de velocidade
 * @returns {Object} Novo estado do ambiente
 */
export function advanceTime(env, deltaMs, timeScale = TIME_SCALE) {
  const newEnv = { ...env };

  // Converter delta real para horas de simulação
  const simHours = (deltaMs / DAY_DURATION_MS) * 24 * timeScale;

  // Atualizar hora (wrap 24h)
  newEnv.hour = (newEnv.hour + simHours) % 24;

  // Atualizar período
  newEnv.period = getPeriod(newEnv.hour);

  // Atualizar luz (0-1) — ESSENCIAL para iluminação da cena
  newEnv.light = calculateLightFactor(newEnv.hour);

  // A cada hora de simulação, chance de mudar clima
  if (Math.random() < simHours * 0.1) {
    newEnv.weather = nextWeather(newEnv.weather, newEnv.season);
  }

  newEnv.rain = isRaining(newEnv.weather);

  // Atualizar temperatura e umidade
  newEnv.temperature = calculateTemperature(
    22.5, // base
    newEnv.hour,
    newEnv.season,
    newEnv.weather
  );
  newEnv.humidity = calculateHumidity(
    55.0, // base
    newEnv.hour,
    newEnv.weather,
    newEnv.rain
  );

  // Solo e nutrientes mudam lentamente
  if (newEnv.rain) {
    newEnv.soil_moisture = Math.min(1.0, newEnv.soil_moisture + simHours * 0.02);
  } else {
    newEnv.soil_moisture = Math.max(0.1, newEnv.soil_moisture - simHours * 0.005);
  }

  newEnv.nutrients = Math.max(0.1, Math.min(1.0, newEnv.nutrients + (Math.random() - 0.5) * 0.01));

  // Troca de estação a cada SEASON_DURATION_HOURS
  const totalHours = (Date.now() / 3600000) * timeScale; // aproximação
  const seasonIndex = Math.floor((totalHours / SEASON_DURATION_HOURS) % 4);
  newEnv.season = SEASONS[seasonIndex];

  return newEnv;
}

/**
 * Retorna cor do sol/lua baseada no fator de luz
 * Usado para iluminar a cena Three.js
 */
export function getLightColor(lightFactor) {
  if (lightFactor > 0.5) {
    // Dia: amarelo quente → branco
    const t = (lightFactor - 0.5) / 0.5;
    return {
      r: 1.0,
      g: 0.95 + t * 0.05,
      b: 0.8 + t * 0.2,
    };
  } else {
    // Noite: azul escuro → roxo suave
    const t = lightFactor / 0.5;
    return {
      r: 0.3 + t * 0.2,
      g: 0.3 + t * 0.1,
      b: 0.5 + t * 0.2,
    };
  }
}

/**
 * Retorna intensidade da luz direcional (sol/lua)
 */
export function getLightIntensity(lightFactor) {
  // Dia: 1.0 a 2.0, Noite: 0.1 a 0.5
  return 0.1 + lightFactor * 1.9;
}

/**
 * Verifica se é noite (personagem deve dormir)
 */
export function isNight(hour) {
  const h = hour % 24;
  return h >= 22 || h < 5;
}

/**
 * Verifica se é hora de acordar
 */
export function isMorning(hour) {
  const h = hour % 24;
  return h >= 5 && h < 8;
}