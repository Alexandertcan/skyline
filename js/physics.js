// 2D Flight Simulation Physics, Events, Weather, and Settlement Logic

import { sound } from './audio.js?v=20261201a';

const TOD_CYCLE = ['dawn', 'day', 'dusk', 'night'];

function buildRouteProfile(origin, dest, distKm, flightConfig, randomWeather) {
  const originElev = origin.elevationFt || 0;
  const destElev = dest.elevationFt || 0;

  // Dynamic sky / time-of-day progression across flight (1 shift on short routes, 2 on longer routes)
  const startTod = TOD_CYCLE.includes(flightConfig.timeOfDay) ? flightConfig.timeOfDay : 'day';
  const startIdx = TOD_CYCLE.indexOf(startTod);
  const phaseCount = distKm > 360 ? 3 : 2;
  const timePhases = Array.from({ length: phaseCount }, (_, i) => TOD_CYCLE[(startIdx + i) % TOD_CYCLE.length]);

  // Multi-biome & varying terrain elevation profile along the flight
  const crossWater =
    origin.region !== dest.region ||
    origin.biome === '岛屿' ||
    dest.biome === '岛屿' ||
    (origin.biome === '海岸' && dest.biome === '海岸');

  const midBiomePool = ['森林', '峡谷', '沙漠', '雪山', '都市'];
  if (crossWater) midBiomePool.unshift('海洋');
  const hash = (origin.name.charCodeAt(0) + dest.name.charCodeAt(0) + distKm) % midBiomePool.length;
  const midBiome1 = crossWater ? '海洋' : midBiomePool[hash];
  const midBiome2 =
    origin.region === 'highland' || dest.region === 'highland' || Math.max(originElev, destElev) >= 1400
      ? '雪山'
      : midBiomePool[(hash + 2) % midBiomePool.length];

  const ridgeElev1 = midBiome1 === '海洋' ? 0 : Math.round((originElev + destElev) * 0.45 + 320);
  const ridgeElev2 =
    midBiome2 === '海洋'
      ? 0
      : midBiome2 === '雪山'
      ? Math.max(1550, Math.round(Math.max(originElev, destElev) + 260))
      : midBiome2 === '峡谷'
      ? Math.max(780, Math.round((originElev + destElev) * 0.55 + 220))
      : Math.round((originElev + destElev) * 0.5 + 240);

  const terrainSegments = [
    { pct: 0.0, biome: origin.biome, elevFt: originElev },
    { pct: 0.28, biome: midBiome1, elevFt: ridgeElev1 },
    { pct: 0.58, biome: midBiome2, elevFt: ridgeElev2 },
    { pct: 0.82, biome: dest.biome, elevFt: Math.round((ridgeElev2 + destElev) * 0.42 + destElev * 0.58) },
    { pct: 1.0, biome: dest.biome, elevFt: destElev }
  ];

  // Dynamic localized weather intensity fronts along the route
  const weatherSegments = randomWeather
    ? [
        { pct: 0.0, type: flightConfig.startWeather || (Math.random() < 0.7 ? 'clear' : flightConfig.weatherType) },
        { pct: 0.36, type: Math.random() < 0.52 ? 'rain' : Math.random() < 0.5 ? 'windy' : 'clear' },
        { pct: 0.65, type: midBiome2 === '雪山' ? 'snow' : Math.random() < 0.45 ? 'storm' : 'clear' },
        { pct: 1.0, type: flightConfig.weatherType || 'clear' }
      ]
    : [
        { pct: 0.0, type: 'clear' },
        { pct: 1.0, type: 'clear' }
      ];

  return { timePhases, terrainSegments, weatherSegments };
}

export function createFlightSession({ plane, model, origin, dest, flightConfig, hiredCrew, mission, settings }) {
  const distKm = flightConfig.distanceKm;
  const hasCaptain = hiredCrew.includes('captain_lin');
  const hasCopilot = hiredCrew.includes('copilot_su');
  const hasPurser = hiredCrew.includes('purser_chen');
  const hasRadarPro = plane.upgrades.includes('radar_pro');
  const hasEcoEngine = plane.upgrades.includes('eco_engine');
  const hasAutopilot = plane.upgrades.includes('autopilot');
  const randomWeather = settings ? settings.randomWeather !== false : true;
  const randomChallenges = settings ? settings.randomChallenges !== false : true;
  const originElev = origin.elevationFt || 0;
  const destElev = dest.elevationFt || 0;
  const routeProfile = buildRouteProfile(origin, dest, distKm, flightConfig, randomWeather);

  // Generate weather cells along the route only if randomWeather is enabled
  const storms = [];
  if (randomWeather && distKm > 160) {
    const stormPos = Math.round(distKm * (0.32 + Math.random() * 0.28));
    storms.push({
      atDistFromOrigin: stormPos,
      widthKm: 28 + Math.random() * 18,
      severity: Math.random() < 0.58 ? 'thunderstorm' : 'turbulence',
      warned: false
    });
  }
  if (randomWeather && distKm > 380 && Math.random() < 0.7) {
    storms.push({
      atDistFromOrigin: Math.round(distKm * (0.66 + Math.random() * 0.14)),
      widthKm: 24 + Math.random() * 14,
      severity: Math.random() < 0.45 ? 'thunderstorm' : 'turbulence',
      warned: false
    });
  }

  return {
    plane,
    model,
    origin,
    dest,
    mission,
    hasCaptain,
    hasCopilot,
    hasPurser,
    hasRadarPro,
    hasEcoEngine,
    hasAutopilot,

    // Phase: 'boarding' | 'ready' | 'flight' | 'crashed' | 'landed'
    phase: 'boarding',
    boardingProgress: 0,
    boardingDuration: 6.5, // seconds unless skipped

    // Route & time
    totalDistKm: distKm,
    traveledKm: 0,
    maxTraveledKm: 0,
    headingReversed: false,
    turnAngle: 0, // 0 rad = facing right, Math.PI rad = facing left
    gearBounce: 0,
    simSpeed: 1,
    paused: false,
    flightTimeSec: 0,

    // Aircraft kinematics
    xWorldPx: 0,
    airspeed: 0,       // knots
    altitude: originElev, // feet ASL (matches departure airport elevation)
    groundElevFt: originElev,
    aglFt: 0,
    vspeed: 0,         // ft/min
    pitch: 0,          // degrees (+ up, - down)
    pitchInput: 0,     // -1, 0, +1
    thrust: 0,         // 0..100
    spoilers: 0,       // 0..100
    fuel: flightConfig.totalFuelPct,
    fuelLoadedCost: flightConfig.fuelCost,
    ticketPrice: flightConfig.ticketPrice,
    passengers: flightConfig.passengers,
    mealEnabled: flightConfig.mealEnabled,
    mealCost: flightConfig.mealCost,
    crewCost: flightConfig.crewCost,
    landingFee: flightConfig.landingFee,

    // Systems
    seatbeltOn: true,
    flapsOn: true,
    gearDown: true,
    gearAnim: 1,       // 1 = down, 0 = up
    brakesOn: true,
    lightsOn: false,
    autopilotOn: false,
    autopilotTargetAlt: Math.max(4800, Math.max(originElev, destElev) + 2800),
    mealState: 'idle', // 'idle' | 'serving' | 'done'
    mealTimer: 0,

    // Environment & Dynamic Route Progression
    themeSetting: (settings && settings.theme) || 'auto',
    randomWeather,
    randomChallenges,
    routeProfile,
    weatherType: flightConfig.weatherType || 'clear', // 'clear' | 'rain' | 'storm' | 'snow' | 'windy'
    timeOfDay: routeProfile.timePhases[0], // current active sky phase ('dawn'|'day'|'dusk'|'night')
    windKt: flightConfig.windKt,       // + tailwind, - headwind
    wetRunway: flightConfig.wetRunway,
    snowing: flightConfig.weatherType === 'snow',
    rainLevel: 0,
    snowLevel: 0,
    storms,
    inTurbulence: false,
    inStorm: false,
    lightningAlpha: 0,
    windshearActive: false,
    windshearTimer: 0,

    // State flags & callouts
    condition: plane.condition ?? 100,
    conditionWarned: false,
    structuralRiskTimer: 0,
    lowFuelWarned: false,
    fuelEmptyWarned: false,
    fuelDegraded: false,
    hasTakenOff: false,
    atcClimbDone: false,
    stretchPrompted: false,
    descentPrompted: false,
    landingCleared: false,
    wetWarned: false,
    lightsPrompted: false,
    sinkWarnCooldown: 0,
    stallWarnCooldown: 0,
    overspeedWarnCooldown: 0,
    unbeltInjuryCooldown: 0,
    seatbeltCruisePenaltySec: 0,

    // Emergency & Random Challenges
    emergencyActive: false,
    emergencyTriggered: false,
    emergencyTimer: hasPurser ? 190 : 150,
    emergencyTargetSec: hasPurser ? 190 : 150,
    emergencyThresholdKm: distKm * (0.38 + Math.random() * 0.22),
    activeChallenge: null, // { type, title, bonus, done, failed, timer }
    challengeTriggered: false,
    maxThrustLimit: 100,
    corridorTimer: 0,
    gearCycledOnce: false,

    // Cabin & satisfaction
    satisfaction: 100,
    injuredPax: 0,
    attendantX: 0.18, // normalized 0..1 inside cabin
    attendantDir: 1,

    // Touchdown metrics
    touchdownSpeed: 0,
    touchdownSinkRate: 0,
    touchdownRecorded: false,
    landedAtOrigin: false,
    fieldLanding: false,
    crashReason: '',
    crashTimer: 0,
    smokeParticles: [],
    fireParticles: [],

    // Radio & GPWS Callout trackers
    calloutMarks: { 1000: false, 500: false, 400: false, 300: false, 200: false, 100: false, 50: false, 40: false, 30: false, 20: false, 10: false, 5: false, retard: false },
    terrainWarnCooldown: 0,
    gearWarnCooldown: 0,

    // UI Radio Banner
    radioText: '',
    radioTimer: 0,
    warningText: '',
    warningTimer: 0
  };
}

export function showRadio(sim, text, duration = 4.2) {
  sim.radioText = text;
  sim.radioTimer = duration;
  sound.playRadioSquelch();
}

export function showWarning(sim, text, duration = 1.8) {
  sim.warningText = text;
  sim.warningTimer = duration;
}

export function getSignedRemainingKm(sim) {
  // Always measured relative to fixed destination endpoint (origin -> dest never swap)
  return sim.totalDistKm - sim.traveledKm;
}

export function getRemainingKm(sim) {
  return Math.max(0, getSignedRemainingKm(sim));
}

function smoothStep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function getRouteEnvironment(sim) {
  const prof = sim.routeProfile;
  if (!prof) {
    return {
      groundElevFt: 0,
      biomeA: sim.origin.biome,
      biomeB: sim.dest.biome,
      biomeBlend: 0,
      todA: sim.timeOfDay || 'day',
      todB: sim.timeOfDay || 'day',
      todBlend: 0,
      currentTimeOfDay: sim.timeOfDay || 'day',
      rainLevel: sim.wetRunway ? 1 : 0,
      snowLevel: sim.snowing ? 1 : 0,
      stormLevel: sim.inStorm ? 1 : 0
    };
  }

  const dist = Math.max(1, sim.totalDistKm);
  const progress = Math.max(0, Math.min(1, sim.traveledKm / dist));

  // Time of day smooth transition along flight progress
  const phases = prof.timePhases;
  const skyPos = progress * Math.max(0, phases.length - 1);
  const skyIdx = Math.min(phases.length - 1, Math.floor(skyPos));
  const nextSkyIdx = Math.min(phases.length - 1, skyIdx + 1);
  const todBlend = smoothStep(skyPos - skyIdx);
  const todA = phases[skyIdx];
  const todB = phases[nextSkyIdx];
  const currentTimeOfDay = todBlend >= 0.5 ? todB : todA;

  // Terrain biome & ground elevation smooth interpolation
  const segs = prof.terrainSegments;
  let segIdx = 0;
  for (let i = 0; i < segs.length - 1; i++) {
    if (progress >= segs[i].pct && progress <= segs[i + 1].pct) {
      segIdx = i;
      break;
    }
  }
  const sA = segs[segIdx];
  const sB = segs[Math.min(segs.length - 1, segIdx + 1)];
  const span = Math.max(0.0001, sB.pct - sA.pct);
  const localT = smoothStep((progress - sA.pct) / span);
  let groundElevFt = sA.elevFt + (sB.elevFt - sA.elevFt) * localT;

  // Lock level airport plateau for the 10 km departure & arrival runways
  const signedRem = getSignedRemainingKm(sim);
  if (sim.traveledKm <= 10.5) {
    groundElevFt = sim.origin.elevationFt || 0;
  } else if (signedRem <= 10.5 && signedRem >= -4) {
    groundElevFt = (sim.headingReversed ? sim.origin.elevationFt : sim.dest.elevationFt) || 0;
  }

  // Localized weather intensity along flight progress
  const wSegs = prof.weatherSegments || [];
  let rainLevel = 0;
  let snowLevel = 0;
  let stormLevel = 0;
  if (wSegs.length >= 2) {
    let wi = 0;
    for (let i = 0; i < wSegs.length - 1; i++) {
      if (progress >= wSegs[i].pct && progress <= wSegs[i + 1].pct) {
        wi = i;
        break;
      }
    }
    const wA = wSegs[wi];
    const wB = wSegs[Math.min(wSegs.length - 1, wi + 1)];
    const wt = smoothStep((progress - wA.pct) / Math.max(0.0001, wB.pct - wA.pct));
    const val = (t, target) => (t === target ? 1 : 0);
    rainLevel = val(wA.type, 'rain') * (1 - wt) + val(wB.type, 'rain') * wt;
    snowLevel = val(wA.type, 'snow') * (1 - wt) + val(wB.type, 'snow') * wt;
    stormLevel = val(wA.type, 'storm') * (1 - wt) + val(wB.type, 'storm') * wt;
  }

  return {
    groundElevFt: Math.round(groundElevFt),
    biomeA: sA.biome,
    biomeB: sB.biome,
    biomeBlend: localT,
    todA,
    todB,
    todBlend,
    currentTimeOfDay,
    rainLevel,
    snowLevel,
    stormLevel
  };
}

export function stepFlight(sim, rawDt) {
  if (sim.paused) return;

  // Timers
  if (sim.radioTimer > 0) {
    sim.radioTimer -= rawDt;
    if (sim.radioTimer <= 0) sim.radioText = '';
  }
  if (sim.warningTimer > 0) {
    sim.warningTimer -= rawDt;
    if (sim.warningTimer <= 0) sim.warningText = '';
  }
  if (sim.lightningAlpha > 0) {
    sim.lightningAlpha = Math.max(0, sim.lightningAlpha - rawDt * 2.5);
  }

  // Smooth visual turnaround animation (plane pivots in place while background stays unchanged)
  const targetTurn = sim.headingReversed ? Math.PI : 0;
  if (Math.abs(sim.turnAngle - targetTurn) > 0.001) {
    const step = Math.min(Math.abs(targetTurn - sim.turnAngle), rawDt * 4.8);
    sim.turnAngle += Math.sign(targetTurn - sim.turnAngle) * step;
  } else {
    sim.turnAngle = targetTurn;
  }

  // Smooth touchdown gear suspension recovery
  if (sim.gearBounce > 0.01) {
    sim.gearBounce *= Math.max(0, 1 - rawDt * 8.5);
  } else {
    sim.gearBounce = 0;
  }

  // Boarding phase
  if (sim.phase === 'boarding') {
    sim.boardingProgress += rawDt / sim.boardingDuration;
    if (sim.boardingProgress >= 1) {
      finishBoarding(sim);
    }
    return;
  }

  if (sim.phase === 'ready') {
    // Waiting for user to click "启动发动机"
    return;
  }

  if (sim.phase === 'crashed') {
    sim.crashTimer += rawDt;
    updateCrashParticles(sim, rawDt);
    return;
  }

  if (sim.phase === 'landed') return;

  // Sub-step active flight simulation at high simSpeed so takeoff/landing stay silky smooth
  const subSteps = Math.max(1, sim.simSpeed || 1);
  const baseDt = Math.min(0.05, rawDt);
  const subRawDt = rawDt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    if (sim.phase !== 'flight') break;
    stepFlightSub(sim, baseDt, subRawDt);
  }

  // Audio ambience & engine update once per rendered frame
  const envNow = getRouteEnvironment(sim);
  const signedRem = getSignedRemainingKm(sim);
  sound.updateFlightAmbience({
    thrustPct: sim.thrust,
    airspeedKt: sim.airspeed,
    spoilersPct: sim.spoilers,
    inTurbulence: sim.inTurbulence,
    inStorm: sim.inStorm || envNow.stormLevel > 0.45,
    raining: envNow.rainLevel > 0.25 || (sim.wetRunway && signedRem > -8 && signedRem < 38),
    onGround: (sim.aglFt ?? 0) <= 0.5
  });
}

function stepFlightSub(sim, dt, rawDt) {
  // Active flight phase
  sim.flightTimeSec += dt;
  const env = getRouteEnvironment(sim);
  sim.groundElevFt = env.groundElevFt;
  sim.timeOfDay = env.currentTimeOfDay;
  sim.rainLevel = env.rainLevel;
  sim.snowLevel = env.snowLevel;
  sim.snowing = sim.weatherType === 'snow' || env.snowLevel > 0.3;
  const aglFt = Math.max(0, sim.altitude - env.groundElevFt);
  sim.aglFt = aglFt;
  const model = sim.model;

  // Gear animation
  const targetGear = sim.gearDown ? 1 : 0;
  sim.gearAnim += (targetGear - sim.gearAnim) * Math.min(1, dt * 3.5);

  // Low-maintenance (<40%) structural / mechanical crash risk
  if (sim.hasTakenOff && sim.condition < 40) {
    if (aglFt > 35 && !sim.conditionWarned) {
      sim.conditionWarned = true;
      showWarning(sim, `危险: 飞机维修度仅 ${Math.round(sim.condition)}% (<40%)! 随时可能故障坠毁!`, 4.2);
      showRadio(sim, '告警: 机体长期缺修 (<40%)! 结构疲劳与引擎过热，高负载飞行极易坠毁!', 5.6);
      sound.playWarning();
    }
    if (aglFt > 150 && sim.flightTimeSec > 7.5) {
      sim.structuralRiskTimer += dt;
      const deficitRatio = (40 - sim.condition) / 40;
      const speedMul = sim.airspeed > 260 ? 1.45 : 1.0;
      const crashProb = (0.065 + deficitRatio * 0.16) * speedMul;
      if (sim.structuralRiskTimer > 3.0 && Math.random() < crashProb * dt) {
        triggerCrash(sim, `飞机维修严重不足 (${Math.round(sim.condition)}% < 40%) 导致空中故障解体坠毁`);
        return;
      }
    }
  }

  // Check fuel & fuel exhaustion handling degradation
  const aircraftFuelMult = model.id === 'seagull24' ? 0.80 : model.id === 'a350' ? 0.82 : 1;
  const burnMult = (sim.hasEcoEngine ? 0.85 : 1) * (sim.hasCaptain ? 0.92 : 1) * aircraftFuelMult;
  if (sim.fuel > 0 && sim.thrust > 0) {
    // Burn proportional to thrust and distance/time
    const burnPerSec = (0.045 + (sim.thrust / 100) * 0.17) * model.fuelBurnFactor * burnMult;
    sim.fuel = Math.max(0, sim.fuel - burnPerSec * dt);
  }
  const isFuelLow = sim.fuel > 0 && sim.fuel <= 12;
  const isFuelEmpty = sim.fuel <= 0;
  sim.fuelDegraded = isFuelEmpty;

  if (isFuelLow && !sim.lowFuelWarned && aglFt > 5) {
    sim.lowFuelWarned = true;
    showWarning(sim, '燃油偏低 (<12%)! 油压下降、手感变沉、推力受限，请尽快备降!', 4.0);
    showRadio(sim, '副驾驶: 燃油将尽! 最大推力受限、操控响应变慢，请尽快下降着陆!', 5.2);
    sound.playWarning();
  }

  if (isFuelEmpty) {
    sim.thrust = 0;
    if (!sim.fuelEmptyWarned && aglFt > 5) {
      sim.fuelEmptyWarned = true;
      showWarning(sim, '燃油耗尽! 引擎熄火·操控变沉重、机头下沉加快!', 4.5);
      showRadio(sim, '副驾驶: 燃油彻底耗尽! 引擎停转且液压失压，抬头迟钝、下滑沉重，请注意拉平滑翔!', 6.0);
      sound.playWarning();
    } else if (aglFt > 50 && !sim.warningText) {
      showWarning(sim, '燃油耗尽! 引擎熄火 · 无动力操控沉重!', 1.2);
    }
  }

  // Check active storm/turbulence cell
  const posFromOrigin = sim.traveledKm;
  let inStorm = false;
  let inTurb = false;
  for (const st of sim.storms) {
    const distAhead = sim.headingReversed
      ? posFromOrigin - st.atDistFromOrigin
      : st.atDistFromOrigin - posFromOrigin;
    const warnDist = sim.hasRadarPro ? 32 : 18;
    if (!st.warned && distAhead > 0 && distAhead < warnDist && sim.hasTakenOff) {
      st.warned = true;
      const eta = Math.max(3, Math.round(distAhead / Math.max(1.2, sim.airspeed * 0.0075)));
      if (st.severity === 'thunderstorm') {
        showRadio(sim, `雷达: 距雷暴 ${eta} 秒`, 4.5);
        sound.playWarning();
      } else {
        showRadio(sim, '航路上有微弱气流', 4.0);
      }
    }
    if (Math.abs(posFromOrigin - st.atDistFromOrigin) < st.widthKm * 0.5 && sim.altitude > 800 && sim.altitude < 11500) {
      if (st.severity === 'thunderstorm') inStorm = true;
      else inTurb = true;
    }
  }
  if (inStorm && !sim.inStorm) {
    showRadio(sim, '遇到颠簸!', 3.2);
    if (!sim.seatbeltOn) sound.playWarning();
  }
  sim.inStorm = inStorm;
  sim.inTurbulence = inStorm || inTurb;

  if (sim.inStorm && Math.random() < dt * 0.7) {
    sim.lightningAlpha = 0.85;
    sound.playThunder();
  }

  // Random Challenges & Emergency Events (gated by sim.randomChallenges)
  if (
    sim.randomChallenges &&
    sim.hasTakenOff &&
    !sim.challengeTriggered &&
    sim.totalDistKm > 200 &&
    sim.traveledKm >= sim.emergencyThresholdKm &&
    getRemainingKm(sim) > 120
  ) {
    sim.challengeTriggered = true;
    const roll = Math.random();
    if (roll < 0.35) {
      sim.emergencyTriggered = true;
      sim.emergencyActive = true;
      sim.activeChallenge = { type: 'medical', title: '客舱医疗急救', bonus: 9000, done: false };
      showRadio(
        sim,
        `有乘客身体不适，乘务员正在照料。请在${sim.emergencyTargetSec}秒内着陆（也可返回${sim.origin.name}，无惩罚）`,
        7.0
      );
      sound.playChime();
    } else if (roll < 0.65) {
      const engLimit = model.id === 'dc10' ? 85 : 62;
      sim.maxThrustLimit = engLimit;
      sim.thrust = Math.min(sim.thrust, sim.maxThrustLimit);
      sim.activeChallenge = { type: 'engine_failure', title: '单发失效迫降', bonus: 11000, done: true };
      showWarning(
        sim,
        model.id === 'dc10'
          ? '挑战触发: 右发失效! 三发冗余生效，推力保持 85%'
          : '挑战触发: 右发失效! 最大可用推力降至 62%',
        4.0
      );
      showRadio(sim, '机组: 单发失效，注意保持空速安全着陆 (+$11,000 奖金)', 5.5);
      sound.playWarning();
    } else if (roll < 0.88) {
      sim.activeChallenge = { type: 'atc_corridor', title: '空管高度走廊管制 (3500-5000 英尺)', bonus: 6500, done: false, progress: 0 };
      showRadio(sim, '空中管制: 请保持 3,500 - 5,000 英尺巡航 20 秒 (+$6,500 奖金)', 5.5);
      sound.playChime();
    }
  }

  // Update active challenges
  if (sim.activeChallenge && sim.activeChallenge.type === 'atc_corridor' && !sim.activeChallenge.done) {
    if (sim.altitude >= 3500 && sim.altitude <= 5000) {
      sim.activeChallenge.progress += dt;
      if (sim.activeChallenge.progress >= 20) {
        sim.activeChallenge.done = true;
        showRadio(sim, '空中管制: 高度保持任务完成! 奖励 +$6,500', 4.0);
        sound.playSuccess();
      }
    }
  }

  // Random approach windshear when randomWeather is ON
  if (
    sim.randomWeather &&
    sim.hasTakenOff &&
    !sim.windshearActive &&
    (sim.weatherType === 'windy' || sim.weatherType === 'storm') &&
    getRemainingKm(sim) < 35 &&
    getRemainingKm(sim) > 12 &&
    sim.altitude > 600 &&
    Math.random() < dt * 0.25
  ) {
    sim.windshearActive = true;
    sim.windshearTimer = 6.5;
    showWarning(sim, 'WINDSHEAR! 遭遇进近风切变，注意补推力!', 3.0);
    sound.playSinkRate();
  }
  if (sim.windshearTimer > 0) {
    sim.windshearTimer -= dt;
    if (sim.windshearTimer <= 0) sim.windshearActive = false;
  }

  if (sim.emergencyActive) {
    sim.emergencyTimer = Math.max(0, sim.emergencyTimer - dt);
    if (sim.emergencyTimer <= 0) {
      sim.satisfaction = Math.max(0, sim.satisfaction - dt * 1.5);
    }
    if (sim.activeChallenge && sim.activeChallenge.type === 'medical') {
      sim.activeChallenge.done = sim.emergencyTimer > 0;
    }
  }

  // Pitch control & autopilot (sluggish / nose-heavy when fuel exhausted or low)
  const turbDamp = model.id === 'a320' ? 0.4 : 1;
  if (aglFt <= 0.15) {
    // On runway: smooth rotation & nosewheel derotation
    const rotMin = model.id === 'falcon8' ? (sim.flapsOn ? 68 : 80) : (sim.flapsOn ? 82 : 100);
    if (sim.pitchInput > 0 && sim.airspeed >= rotMin) {
      const groundPitchRate = isFuelEmpty ? 7.5 : 15;
      sim.pitch = Math.min(16, sim.pitch + groundPitchRate * dt);
    } else if (sim.pitch > 0 && sim.airspeed < rotMin) {
      sim.pitch = Math.max(0, sim.pitch - 11 * dt);
    } else if (sim.pitchInput <= 0) {
      sim.pitch = Math.max(0, sim.pitch - 12 * dt);
    }
  } else {
    // Airborne
    if (sim.pitchInput !== 0) {
      sim.autopilotOn = false;
      const airPitchRate = isFuelEmpty ? 5.6 : isFuelLow ? 10.2 : 14;
      sim.pitch += sim.pitchInput * airPitchRate * dt;
    } else if (sim.autopilotOn && sim.hasAutopilot && !isFuelEmpty) {
      const altErr = sim.autopilotTargetAlt - sim.altitude;
      const desiredPitch = Math.max(-10, Math.min(12, altErr * 0.012));
      sim.pitch += (desiredPitch - sim.pitch) * Math.min(1, dt * 2.5);
    } else {
      // Gentle aerodynamic trim damping (nose drops heavier without fuel/hydraulics)
      const trimTarget = isFuelEmpty ? -5.8 : sim.thrust > 55 ? 0.4 : -2.2;
      const trimRate = isFuelEmpty ? 0.52 : 0.22;
      sim.pitch += (trimTarget - sim.pitch) * Math.min(1, dt * trimRate);
    }

    if (isFuelEmpty && aglFt > 10) {
      // Dead-stick buffeting / slight control wobble when gliding unpowered
      sim.pitch += Math.sin(sim.flightTimeSec * 2.8) * 1.4 * dt;
    }

    // Turbulence buffeting (A320neo FBW dampens 60%)
    if (sim.inTurbulence) {
      const bump = (Math.sin(sim.flightTimeSec * 9.5) + Math.cos(sim.flightTimeSec * 14)) * (sim.inStorm ? 3.5 : 1.5) * turbDamp;
      sim.pitch += bump * dt;
    }

    sim.pitch = Math.max(-20, Math.min(22, sim.pitch));
  }

  // Enforce maxThrustLimit (including low-fuel starvation cap)
  const effectiveMaxThrust = isFuelLow ? Math.min(sim.maxThrustLimit, 84) : sim.maxThrustLimit;
  sim.thrust = Math.min(sim.thrust, effectiveMaxThrust);

  // Airspeed physics
  const maxThrustAccel = model.id === 'concorde' ? 68 : 34; // Concorde supersonic afterburner (~860-920 kt!)
  const thrustAccel = (sim.thrust / 100) * maxThrustAccel;
  const flapDrag = sim.flapsOn ? 0.022 : 0;
  const gearDrag = sim.gearAnim * 0.016;
  const spoilerDrag = (sim.spoilers / 100) * 0.09;
  const deadEngineDrag = isFuelEmpty ? 0.024 : 0;
  const baseDrag = 0.072 + flapDrag + gearDrag + spoilerDrag + deadEngineDrag;
  const dragDecel = sim.airspeed * baseDrag;
  const pitchGravity = Math.sin((sim.pitch * Math.PI) / 180) * 18;
  const groundBrakeDecel =
    aglFt <= 0.5
      ? (sim.brakesOn ? (sim.wetRunway ? 22 : 36) : sim.touchdownRecorded ? 10 : 0)
      : 0;
  const groundFriction = aglFt <= 0.5 ? 2.8 : 0;

  const netAccel = thrustAccel - dragDecel - pitchGravity - groundBrakeDecel - groundFriction;
  const speedCap = Math.max(520, model.maxSpeed + 30);
  sim.airspeed = Math.max(0, Math.min(speedCap, sim.airspeed + netAccel * dt));

  // Stall & Lift (soften low-altitude stall sink below 180 ft AGL so slowing down to land feels gentle!)
  const currentStall = sim.flapsOn ? model.flapStallSpeed : model.stallSpeed;
  const isStalling = aglFt > 25 && sim.airspeed < currentStall;

  if (aglFt <= 0.15) {
    // On ground: continuous liftoff transition relative to airport elevation
    const rotateSpeed = model.id === 'falcon8' ? (sim.flapsOn ? 70 : 84) : (sim.flapsOn ? 88 : 108);
    if (sim.airspeed >= rotateSpeed && sim.pitch > 1.8) {
      const liftTargetVs = Math.max(
        60,
        sim.airspeed * Math.sin((sim.pitch * Math.PI) / 180) * 95 * model.climbRateFactor + (sim.flapsOn ? 180 : 0)
      );
      sim.vspeed += (liftTargetVs - sim.vspeed) * Math.min(1, dt * 4.5);
      sim.altitude = Math.max(env.groundElevFt, sim.altitude + (sim.vspeed / 60) * dt);
    } else {
      sim.altitude = env.groundElevFt;
      sim.vspeed += (0 - sim.vspeed) * Math.min(1, dt * 10);
    }
  } else {
    // Airborne vertical speed (ft/min)
    const pitchRad = (sim.pitch * Math.PI) / 180;
    const flapLiftBonus = sim.flapsOn ? 320 : 0;
    const spoilerSink = (sim.spoilers / 100) * 1150;
    const deadEngineSink = isFuelEmpty ? 340 : 0;
    const speedLiftRatio = Math.min(1.25, sim.airspeed / Math.max(90, currentStall + 18));
    let targetVs = sim.airspeed * Math.sin(pitchRad) * 102 * model.climbRateFactor + flapLiftBonus * speedLiftRatio - spoilerSink - deadEngineSink;

    if (isStalling) {
      const deficit = currentStall - sim.airspeed;
      if (aglFt < 180) {
        // Near runway: gentle flare sink instead of sudden meteorite drop when slowing down to land
        targetVs = Math.min(targetVs, -Math.min(580, 220 + deficit * 8));
      } else {
        targetVs -= deficit * 42 + 480;
        sim.pitch = Math.max(-18, sim.pitch - 6 * dt);
        sim.stallWarnCooldown -= rawDt;
        if (sim.stallWarnCooldown <= 0) {
          showWarning(sim, '失速!', 1.2);
          sound.playStallAlert();
          sim.stallWarnCooldown = 1.4;
        }
      }
    }

    if (sim.inTurbulence) {
      targetVs += Math.sin(sim.flightTimeSec * 7.2) * (sim.inStorm ? 550 : 220) * turbDamp;
    }

    // Soft aerodynamic ground-effect cushion near runway for easier, smoother landings
    if (aglFt < 48 && targetVs < -380 && sim.pitch > -5 && !isFuelEmpty) {
      targetVs *= 0.78;
    }

    const vsResp = isFuelEmpty ? 2.1 : 3.0;
    sim.vspeed += (targetVs - sim.vspeed) * Math.min(1, dt * vsResp);
    sim.altitude += (sim.vspeed / 60) * dt;
    sim.altitude = Math.min(18000, sim.altitude);
  }

  sim.aglFt = Math.max(0, sim.altitude - env.groundElevFt);

  if (sim.aglFt >= 6 && !sim.hasTakenOff) {
    sim.hasTakenOff = true;
    showRadio(sim, '起飞了!', 2.8);
    sound.playChime();
  }

  // Helpful auto-gear deployment on final descent if player forgot
  if (sim.hasTakenOff && sim.aglFt > 5 && sim.aglFt < 180 && sim.vspeed < -40 && !sim.gearDown) {
    sim.gearDown = true;
    sound.playGearHydraulic();
    showRadio(sim, '副驾驶: 已自动为您放下起落架', 3.0);
  }

  // Overspeed check
  const maxSafe = sim.gearDown || sim.flapsOn ? 235 : model.maxSpeed;
  if (sim.aglFt > 10 && sim.airspeed > maxSafe) {
    sim.overspeedWarnCooldown -= rawDt;
    if (sim.overspeedWarnCooldown <= 0) {
      showWarning(sim, sim.gearDown || sim.flapsOn ? '襟翼/起落架超速! 请收起' : '超速!', 1.3);
      sound.playOverspeedClacker();
      sim.overspeedWarnCooldown = 1.8;
    }
  }

  // Velocity vector along fixed 1D route (reverses cleanly when turned around in mid-air)
  const effectiveWind = sim.headingReversed ? -sim.windKt : sim.windKt;
  const groundSpeed = Math.max(0, sim.airspeed + effectiveWind * 0.45);
  const kmPerSec = groundSpeed * 0.0076;
  const velDir = sim.headingReversed ? -1 : 1;
  sim.traveledKm += velDir * kmPerSec * dt;
  sim.xWorldPx = sim.traveledKm * 220;
  sim.maxTraveledKm = Math.max(sim.maxTraveledKm || 0, sim.traveledKm);

  const signedRemKm = getSignedRemainingKm(sim);

  // Contextual Radio & Cabin Logic
  updateCalloutsAndCabin(sim, dt, rawDt, signedRemKm, sim.aglFt);

  // Touchdown / Terrain & Runway checks
  if (sim.altitude <= env.groundElevFt) {
    handleGroundContact(sim, signedRemKm, env.groundElevFt);
  }
}

function updateCalloutsAndCabin(sim, dt, rawDt, remKm, aglFt = sim.altitude) {
  // Climb ATC greeting
  if (sim.hasTakenOff && !sim.atcClimbDone && aglFt > 2600) {
    sim.atcClimbDone = true;
    showRadio(sim, `塔台 ${sim.origin.name}: 请联系塔台，祝飞行顺利`, 4.2);
  }

  // Passengers want to walk in calm cruise
  if (
    sim.hasTakenOff &&
    !sim.stretchPrompted &&
    aglFt > 2800 &&
    !sim.inTurbulence &&
    sim.seatbeltOn &&
    remKm > 140
  ) {
    sim.stretchPrompted = true;
    showRadio(sim, '乘客想起来活动，可以关闭安全带指示灯', 4.5);
  }

  // Seatbelt penalty / injury logic
  if (sim.hasTakenOff && aglFt > 10) {
    if (!sim.seatbeltOn && (sim.inTurbulence || aglFt < 1100 || Math.abs(sim.vspeed) > 2200)) {
      sim.unbeltInjuryCooldown -= dt;
      if (sim.unbeltInjuryCooldown <= 0) {
        const newlyInjured = Math.min(sim.passengers - sim.injuredPax, Math.max(1, Math.round(sim.passengers * 0.04)));
        if (newlyInjured > 0) {
          sim.injuredPax += newlyInjured;
          sim.satisfaction = Math.max(0, sim.satisfaction - 8);
          showWarning(sim, `${newlyInjured} 名乘客因未系安全带磕伤! 请打开安全带指示灯`, 2.5);
          sound.playWarning();
        }
        sim.unbeltInjuryCooldown = 8;
      }
    } else if (sim.seatbeltOn && sim.stretchPrompted && !sim.inTurbulence && remKm > 120 && aglFt > 2800) {
      sim.seatbeltCruisePenaltySec += dt;
      if (sim.seatbeltCruisePenaltySec > 16) {
        sim.satisfaction = Math.max(40, sim.satisfaction - dt * 0.25);
      }
    }
  }

  // Meal service progress (Pegasus 320 twin-aisle galley +45% faster!)
  if (sim.mealState === 'serving') {
    const mealSpeedMul = sim.model.id === 'pegasus320' ? 1.45 : 1;
    sim.mealTimer += dt * mealSpeedMul;
    sim.attendantX += sim.attendantDir * dt * 0.16 * mealSpeedMul;
    if (sim.attendantX > 0.78) sim.attendantDir = -1;
    if (sim.attendantX < 0.15) sim.attendantDir = 1;
    if (sim.mealTimer >= 14) {
      sim.mealState = 'done';
      const bonus = sim.hasPurser ? 12 : 7;
      sim.satisfaction = Math.min(100, sim.satisfaction + bonus);
      showRadio(sim, '餐食已发放，乘客满意度提升', 4.0);
      sound.playChime();
    }
  } else if (sim.seatbeltOn) {
    sim.attendantX = 0.14;
  } else {
    // Gentle stroll in cabin
    sim.attendantX = 0.18 + (Math.sin(sim.flightTimeSec * 0.4) * 0.5 + 0.5) * 0.35;
  }

  // Descent clearance
  const targetCity = sim.headingReversed ? sim.origin : sim.dest;
  if (sim.hasTakenOff && !sim.descentPrompted && remKm < Math.min(260, sim.totalDistKm * 0.48)) {
    sim.descentPrompted = true;
    showRadio(sim, `空中管制: 可开始下降，飞往${targetCity.name}`, 4.5);
  }

  // Landing clearance & wet runway warning
  if (sim.hasTakenOff && !sim.landingCleared && remKm < 58 && remKm > -12) {
    sim.landingCleared = true;
    showRadio(sim, `塔台 ${targetCity.name}: 可以着陆`, 4.5);
    sound.playChime();
  }
  if (sim.landingCleared && sim.wetRunway && !sim.wetWarned && remKm < 42 && remKm > -12) {
    sim.wetWarned = true;
    showRadio(sim, `降雨: ${targetCity.name}的跑道会湿滑`, 4.5);
  }

  // Copilot approach reminders
  if (sim.hasTakenOff && remKm < 90 && remKm > -4 && aglFt < 3400) {
    if (!sim.seatbeltOn && !sim.lightsPrompted) {
      showRadio(sim, '副驾驶: 打开安全带指示灯', 3.5);
    }
    if (!sim.lightsOn && !sim.lightsPrompted) {
      sim.lightsPrompted = true;
      setTimeout(() => {
        if (sim.phase === 'flight' && !sim.lightsOn) {
          showRadio(sim, '副驾驶: 打开着陆灯', 3.5);
        }
      }, 2200);
    }
  }

  // Sink rate & GPWS Terrain Pull Up warnings near ground / mountain ridges (uses AGL)
  if (sim.hasTakenOff && aglFt > 20 && aglFt < 900 && sim.vspeed < -2200) {
    sim.terrainWarnCooldown -= rawDt;
    if (sim.terrainWarnCooldown <= 0) {
      showWarning(sim, 'TERRAIN! PULL UP! 注意降低下降率!', 2.2);
      sound.playTerrainPullUp();
      sim.terrainWarnCooldown = 2.6;
    }
  } else if (sim.hasTakenOff && aglFt > 20 && aglFt < 1800 && sim.vspeed < -2400) {
    sim.sinkWarnCooldown -= rawDt;
    if (sim.sinkWarnCooldown <= 0) {
      showRadio(sim, '副驾驶: 垂直速度偏大，可略微抬头减速', 2.4);
      sound.playSinkRate();
      sim.sinkWarnCooldown = 2.8;
    }
  }

  // Too Low Gear GPWS alert near destination runway (uses AGL)
  if (sim.hasTakenOff && remKm > -2 && remKm < 16 && aglFt > 40 && aglFt < 650 && !sim.gearDown && sim.vspeed < -100) {
    sim.gearWarnCooldown -= rawDt;
    if (sim.gearWarnCooldown <= 0) {
      showWarning(sim, 'TOO LOW GEAR! 请立即放下起落架!', 2.4);
      sound.playTooLowGear();
      sim.gearWarnCooldown = 3.2;
    }
  }

  // Radio Altimeter GPWS Callouts on final approach (AGL)
  if (sim.hasTakenOff && remKm > -2 && remKm < 26 && sim.vspeed < -80) {
    const marks = [
      { alt: 1000, key: 1000 },
      { alt: 500, key: 500 },
      { alt: 400, key: 400 },
      { alt: 300, key: 300 },
      { alt: 200, key: 200 },
      { alt: 100, key: 100 },
      { alt: 50, key: 50 },
      { alt: 40, key: 40 },
      { alt: 30, key: 30 },
      { alt: 20, key: 20 },
      { alt: 10, key: 10 },
      { alt: 5, key: 5 }
    ];
    for (const m of marks) {
      if (!sim.calloutMarks[m.key] && aglFt <= m.alt && aglFt > m.alt - 45) {
        sim.calloutMarks[m.key] = true;
        sound.playAltitudeCallout(m.key);
        break;
      }
    }
    if (!sim.calloutMarks.retard && aglFt <= 25 && sim.thrust > 25) {
      sim.calloutMarks.retard = true;
      sound.playAltitudeCallout('retard');
    }
  }
}

function handleGroundContact(sim, remKm, groundElevFt = 0) {
  const impactVs = Math.round(Math.abs(sim.vspeed));
  sim.altitude = groundElevFt;
  sim.aglFt = 0;
  if (sim.vspeed < 0) sim.vspeed = 0;

  // Before takeoff: still on departure runway
  if (!sim.hasTakenOff) {
    sim.vspeed = 0;
    if (sim.traveledKm > 9.5) {
      triggerCrash(sim, '起飞滑跑冲出跑道');
    }
    return;
  }

  if (!sim.touchdownRecorded) {
    sim.touchdownRecorded = true;
    sim.touchdownSpeed = Math.round(sim.airspeed);
    sim.touchdownSinkRate = impactVs;
    sim.gearBounce = Math.min(7, Math.max(1.5, impactVs / 280));

    // Only horizontal (>280 kt) or vertical (>2,600 / 2,900 ft/min) overspeed causes a crash!
    const maxSpeed = 280;
    const maxSink = sim.hasCaptain ? 2900 : 2600;
    if (sim.touchdownSpeed > maxSpeed || sim.touchdownSinkRate > maxSink) {
      const reason =
        sim.touchdownSpeed > maxSpeed
          ? `水平接地超速 (${sim.touchdownSpeed} > ${maxSpeed} 节)`
          : `垂直接地超速 (${sim.touchdownSinkRate} > ${maxSink} 英尺/分)`;
      triggerCrash(sim, reason);
      return;
    }

    if (!sim.gearDown) {
      sim.gearDown = true;
    }

    const destDist = sim.totalDistKm - sim.traveledKm;
    const atDest = destDist >= -4 && destDist <= 14;
    const atOrigin = sim.traveledKm >= -4 && sim.traveledKm <= 14;
    sim.landedAtOrigin = !atDest && atOrigin;
    sim.fieldLanding = !atDest && !atOrigin;

    if (!sim.seatbeltOn) {
      const unbeltHurt = Math.max(1, Math.round(sim.passengers * 0.15));
      sim.injuredPax = Math.min(sim.passengers, sim.injuredPax + unbeltHurt);
      sim.satisfaction = Math.max(0, sim.satisfaction - 20);
      showRadio(sim, `${unbeltHurt} 名乘客磕碰·安全带未扣! 正在减速停机`, 4.0);
    } else if (sim.fieldLanding) {
      sim.satisfaction = Math.max(45, sim.satisfaction - 12);
      showRadio(sim, '安全接地! 正在刹车减速完成降落', 3.5);
    } else if (sim.touchdownSinkRate > 1650) {
      sim.satisfaction = Math.max(55, sim.satisfaction - 10);
      showRadio(sim, '重着陆已安全接地! 正在刹车停稳', 3.5);
    } else {
      showRadio(sim, '平稳接地! 正在刹车停稳飞机', 3.5);
    }
    sound.playTouchdownChirp();
    sound.playChime();
  }

  if (sim.airspeed <= 28) {
    sim.phase = 'landed';
    sound.stopAllLoops();
    sound.playSuccess();
  }
}

function triggerCrash(sim, reason) {
  sim.phase = 'crashed';
  sim.crashReason = reason;
  sim.touchdownSpeed = sim.touchdownSpeed || Math.round(sim.airspeed);
  sim.touchdownSinkRate = sim.touchdownSinkRate || Math.round(Math.abs(sim.vspeed));
  if (!sim.seatbeltOn) {
    sim.injuredPax = sim.passengers;
  }
  sim.satisfaction = 0;
  sound.stopAllLoops();
  sound.playCrash();
}

function updateCrashParticles(sim, dt) {
  for (let i = 0; i < 4; i++) {
    sim.fireParticles.push({
      x: (Math.random() - 0.5) * 110,
      y: -Math.random() * 12,
      vx: (Math.random() - 0.5) * 28,
      vy: -40 - Math.random() * 65,
      size: 16 + Math.random() * 24,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.2
    });
  }
  sim.fireParticles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });
  sim.fireParticles = sim.fireParticles.filter(p => p.life > 0).slice(-90);
}

export function finishBoarding(sim) {
  sim.phase = 'ready';
  showRadio(sim, `塔台 ${sim.origin.name}: 可以起飞，跑道畅通`, 8);
  sound.playChime();
}

export function startEngines(sim) {
  if (sim.phase !== 'ready') return;
  sim.phase = 'flight';
  sim.brakesOn = false;
  sim.thrust = 100;
  sound.startEngine();
  sound.playClick();
  showRadio(sim, '发动机已启动! 加速滑跑后点击「抬高机头」', 4.5);
}

export function computeGlideSlopeDots(sim) {
  const aimOrigin = sim.headingReversed && sim.traveledKm < 95 && sim.totalDistKm - sim.traveledKm > 95;
  const remKm = aimOrigin ? Math.max(0, sim.traveledKm) : getRemainingKm(sim);
  if (remKm <= 0.1 || remKm > 95) return null;
  const targetCity = aimOrigin ? sim.origin : sim.dest;
  const targetElev = targetCity.elevationFt || 0;
  const idealAlt = targetElev + remKm * 165; // ~3 degree glide path to runway elevation
  const diff = sim.altitude - idealAlt;
  const ratio = diff / Math.max(220, (idealAlt - targetElev) * 0.35);
  // Returns count of white dots (0..4): 2 white 2 red = on glidepath
  if (ratio > 0.75) return 4;
  if (ratio > 0.25) return 3;
  if (ratio > -0.25) return 2;
  if (ratio > -0.75) return 1;
  return 0;
}

export function computeFlightSettlement(sim) {
  const crashed = sim.phase === 'crashed';
  const isDivert = Boolean(sim.landedAtOrigin);
  const landedCity = isDivert ? sim.origin : sim.dest;

  if (crashed) {
    const injuryCost = sim.injuredPax * 800;
    const mealExpense = sim.mealEnabled ? sim.passengers * 5 : 0;
    const net = -(sim.fuelLoadedCost + sim.crewCost + mealExpense + injuryCost);
    return {
      crashed: true,
      reason: sim.crashReason,
      touchdownSpeed: sim.touchdownSpeed,
      touchdownSinkRate: sim.touchdownSinkRate,
      satisfaction: 0,
      mealServed: sim.mealState === 'done',
      injuredPax: sim.injuredPax,
      insured: sim.plane.insured,
      ticketRevenue: 0,
      fuelCost: sim.fuelLoadedCost,
      crewCost: sim.crewCost,
      mealExpense,
      injuryCost,
      landingFee: 0,
      missionBonus: 0,
      netProfit: net,
      repChange: -20,
      salvageValue: sim.model.salvageValue,
      insurancePayout: sim.plane.insured ? Math.round(sim.model.price * 0.85) : 0
    };
  }

  const ticketRevenue = isDivert ? 0 : sim.passengers * sim.ticketPrice;
  const mealExpense = sim.mealEnabled ? sim.passengers * 5 : 0;
  const injuryCost = sim.injuredPax * 400;
  const missionBonus =
    !isDivert && sim.mission && sim.mission.cityId === landedCity.id
      ? sim.mission.bonus
      : 0;
  const challengeBonus =
    sim.activeChallenge && sim.activeChallenge.done
      ? sim.activeChallenge.bonus
      : 0;
  const challengeTitle = sim.activeChallenge && sim.activeChallenge.done ? sim.activeChallenge.title : '';

  const netProfit =
    ticketRevenue +
    missionBonus +
    challengeBonus -
    sim.fuelLoadedCost -
    sim.crewCost -
    mealExpense -
    injuryCost -
    sim.landingFee;

  let smoothness = '平稳着陆';
  if (sim.touchdownSinkRate < 850) smoothness = '完美着陆';
  else if (sim.touchdownSinkRate > 1650) smoothness = '重着陆';

  const sat = Math.min(100, Math.round(sim.satisfaction + (sim.model.id === 'a320' ? 5 : 0)));
  const queenRepBonus = !isDivert && sim.model.id === 'b747' ? 4 : 0;
  const repGain = isDivert
    ? 2
    : Math.max(1, Math.round((sat / 100) * 10 + (smoothness === '完美着陆' ? 4 : 1))) + queenRepBonus;

  const baseWear = sim.fieldLanding ? 14 : smoothness === '重着陆' ? 12 : 6;
  const wear = sim.model.id === 'b737' ? Math.max(2, Math.round(baseWear * 0.7)) : baseWear;

  return {
    crashed: false,
    isDivert,
    landedCity,
    smoothness,
    touchdownSpeed: sim.touchdownSpeed,
    touchdownSinkRate: sim.touchdownSinkRate,
    satisfaction: sat,
    mealServed: sim.mealState === 'done',
    injuredPax: sim.injuredPax,
    ticketRevenue,
    fuelCost: sim.fuelLoadedCost,
    crewCost: sim.crewCost,
    mealExpense,
    injuryCost,
    landingFee: sim.landingFee,
    missionBonus,
    challengeBonus,
    challengeTitle,
    netProfit,
    repChange: repGain,
    wear
  };
}
