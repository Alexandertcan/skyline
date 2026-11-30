// 2D Flight Simulation Physics, Events, Weather, and Settlement Logic

import { sound } from './audio.js?v=20261130e';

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
    altitude: 0,       // feet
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
    autopilotTargetAlt: 5000,
    mealState: 'idle', // 'idle' | 'serving' | 'done'
    mealTimer: 0,

    // Environment & Settings
    themeSetting: (settings && settings.theme) || 'auto',
    randomWeather,
    randomChallenges,
    weatherType: flightConfig.weatherType || 'clear', // 'clear' | 'rain' | 'storm' | 'snow' | 'windy'
    timeOfDay: flightConfig.timeOfDay, // 'day' | 'dusk' | 'night'
    windKt: flightConfig.windKt,       // + tailwind, - headwind
    wetRunway: flightConfig.wetRunway,
    snowing: flightConfig.weatherType === 'snow',
    storms,
    inTurbulence: false,
    inStorm: false,
    lightningAlpha: 0,
    windshearActive: false,
    windshearTimer: 0,

    // State flags & callouts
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
  if (!sim.headingReversed) {
    return sim.totalDistKm - sim.traveledKm;
  }
  return sim.traveledKm;
}

export function getRemainingKm(sim) {
  return Math.max(0, getSignedRemainingKm(sim));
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
  sound.updateFlightAmbience({
    thrustPct: sim.thrust,
    airspeedKt: sim.airspeed,
    spoilersPct: sim.spoilers,
    inTurbulence: sim.inTurbulence,
    inStorm: sim.inStorm,
    raining: sim.wetRunway && getRemainingKm(sim) < 38,
    onGround: sim.altitude <= 0.5
  });
}

function stepFlightSub(sim, dt, rawDt) {
  // Active flight phase
  sim.flightTimeSec += dt;
  const model = sim.model;

  // Gear animation
  const targetGear = sim.gearDown ? 1 : 0;
  sim.gearAnim += (targetGear - sim.gearAnim) * Math.min(1, dt * 3.5);

  // Check fuel
  const burnMult = (sim.hasEcoEngine ? 0.85 : 1) * (sim.hasCaptain ? 0.92 : 1);
  if (sim.fuel > 0 && sim.thrust > 0) {
    // Burn proportional to thrust and distance/time
    const burnPerSec = (0.045 + (sim.thrust / 100) * 0.17) * model.fuelBurnFactor * burnMult;
    sim.fuel = Math.max(0, sim.fuel - burnPerSec * dt);
  }
  if (sim.fuel <= 0) {
    sim.thrust = 0;
    if (sim.altitude > 50) {
      showWarning(sim, '燃油耗尽! 引擎熄火!', 1.2);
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
      sim.maxThrustLimit = 62;
      sim.thrust = Math.min(sim.thrust, sim.maxThrustLimit);
      sim.activeChallenge = { type: 'engine_failure', title: '单发失效迫降', bonus: 11000, done: true };
      showWarning(sim, '挑战触发: 右发失效! 最大可用推力降至 62%', 4.0);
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

  // Pitch control & autopilot
  if (sim.altitude <= 0.15) {
    // On runway: smooth rotation & nosewheel derotation
    if (sim.pitchInput > 0 && sim.airspeed >= (sim.flapsOn ? 82 : 100)) {
      sim.pitch = Math.min(16, sim.pitch + 15 * dt);
    } else if (sim.pitch > 0 && sim.airspeed < 82) {
      sim.pitch = Math.max(0, sim.pitch - 11 * dt);
    } else if (sim.pitchInput <= 0) {
      sim.pitch = Math.max(0, sim.pitch - 12 * dt);
    }
  } else {
    // Airborne
    if (sim.pitchInput !== 0) {
      sim.autopilotOn = false;
      sim.pitch += sim.pitchInput * 14 * dt;
    } else if (sim.autopilotOn && sim.hasAutopilot) {
      const altErr = sim.autopilotTargetAlt - sim.altitude;
      const desiredPitch = Math.max(-10, Math.min(12, altErr * 0.012));
      sim.pitch += (desiredPitch - sim.pitch) * Math.min(1, dt * 2.5);
    } else {
      // Gentle aerodynamic trim damping toward shallow glide/level
      const trimTarget = sim.thrust > 55 ? 0.4 : -2.2;
      sim.pitch += (trimTarget - sim.pitch) * Math.min(1, dt * 0.22);
    }

    // Turbulence buffeting
    if (sim.inTurbulence) {
      const bump = (Math.sin(sim.flightTimeSec * 9.5) + Math.cos(sim.flightTimeSec * 14)) * (sim.inStorm ? 3.5 : 1.5);
      sim.pitch += bump * dt;
    }

    sim.pitch = Math.max(-20, Math.min(22, sim.pitch));
  }

  // Enforce maxThrustLimit (e.g. engine failure challenge)
  sim.thrust = Math.min(sim.thrust, sim.maxThrustLimit);

  // Airspeed physics
  const thrustAccel = (sim.thrust / 100) * 34; // max ~34 kt/s thrust force
  const flapDrag = sim.flapsOn ? 0.022 : 0;
  const gearDrag = sim.gearAnim * 0.016;
  const spoilerDrag = (sim.spoilers / 100) * 0.09;
  const baseDrag = 0.072 + flapDrag + gearDrag + spoilerDrag;
  const dragDecel = sim.airspeed * baseDrag;
  const pitchGravity = Math.sin((sim.pitch * Math.PI) / 180) * 18;
  const groundBrakeDecel = sim.altitude <= 0.5 && sim.brakesOn ? (sim.wetRunway ? 18 : 34) : 0;
  const groundFriction = sim.altitude <= 0.5 ? 2.5 : 0;

  const netAccel = thrustAccel - dragDecel - pitchGravity - groundBrakeDecel - groundFriction;
  sim.airspeed = Math.max(0, Math.min(520, sim.airspeed + netAccel * dt));

  // Stall & Lift
  const currentStall = sim.flapsOn ? model.flapStallSpeed : model.stallSpeed;
  const isStalling = sim.altitude > 20 && sim.airspeed < currentStall;

  if (sim.altitude <= 0.15) {
    // On ground: continuous liftoff transition without vertical jump
    const rotateSpeed = sim.flapsOn ? 88 : 108;
    if (sim.airspeed >= rotateSpeed && sim.pitch > 1.8) {
      const liftTargetVs = Math.max(
        60,
        sim.airspeed * Math.sin((sim.pitch * Math.PI) / 180) * 95 * model.climbRateFactor + (sim.flapsOn ? 180 : 0)
      );
      sim.vspeed += (liftTargetVs - sim.vspeed) * Math.min(1, dt * 4.5);
      sim.altitude += (sim.vspeed / 60) * dt;
    } else {
      sim.altitude = 0;
      sim.vspeed += (0 - sim.vspeed) * Math.min(1, dt * 10);
    }
  } else {
    // Airborne vertical speed (ft/min)
    const pitchRad = (sim.pitch * Math.PI) / 180;
    const flapLiftBonus = sim.flapsOn ? 320 : 0;
    const spoilerSink = (sim.spoilers / 100) * 1150;
    const speedLiftRatio = Math.min(1.25, sim.airspeed / Math.max(90, currentStall + 18));
    let targetVs = sim.airspeed * Math.sin(pitchRad) * 102 * model.climbRateFactor + flapLiftBonus * speedLiftRatio - spoilerSink;

    if (isStalling) {
      const deficit = currentStall - sim.airspeed;
      targetVs -= deficit * 65 + 750;
      sim.pitch = Math.max(-18, sim.pitch - 8 * dt);
      sim.stallWarnCooldown -= rawDt;
      if (sim.stallWarnCooldown <= 0) {
        showWarning(sim, '失速!', 1.2);
        sound.playStallAlert();
        sim.stallWarnCooldown = 1.4;
      }
    }

    if (sim.inTurbulence) {
      targetVs += Math.sin(sim.flightTimeSec * 7.2) * (sim.inStorm ? 550 : 220);
    }

    sim.vspeed += (targetVs - sim.vspeed) * Math.min(1, dt * 3.0);
    sim.altitude += (sim.vspeed / 60) * dt;
    sim.altitude = Math.min(16000, sim.altitude);
  }

  if (sim.altitude >= 6 && !sim.hasTakenOff) {
    sim.hasTakenOff = true;
    showRadio(sim, '起飞了!', 2.8);
    sound.playChime();
  }

  // Overspeed check
  const maxSafe = sim.gearDown || sim.flapsOn ? 235 : model.maxSpeed;
  if (sim.altitude > 10 && sim.airspeed > maxSafe) {
    sim.overspeedWarnCooldown -= rawDt;
    if (sim.overspeedWarnCooldown <= 0) {
      showWarning(sim, sim.gearDown || sim.flapsOn ? '襟翼/起落架超速! 请收起' : '超速!', 1.3);
      sound.playOverspeedClacker();
      sim.overspeedWarnCooldown = 1.8;
    }
  }

  // Distance progression (1 km = 220 world px; synced 1:1 with runway markings)
  const effectiveWind = sim.headingReversed ? -sim.windKt : sim.windKt;
  const groundSpeed = Math.max(0, sim.airspeed + effectiveWind * 0.45);
  const kmPerSec = groundSpeed * 0.0076;
  const deltaKm = kmPerSec * dt;
  sim.xWorldPx += deltaKm * 220;

  if (!sim.headingReversed) {
    sim.traveledKm += deltaKm;
  } else {
    sim.traveledKm -= deltaKm;
  }
  sim.maxTraveledKm = Math.max(sim.maxTraveledKm || 0, sim.traveledKm);

  const signedRemKm = getSignedRemainingKm(sim);

  // Contextual Radio & Cabin Logic
  updateCalloutsAndCabin(sim, dt, rawDt, signedRemKm);

  // Touchdown / Runway checks
  if (sim.altitude <= 0) {
    handleGroundContact(sim, signedRemKm);
  }
}

function updateCalloutsAndCabin(sim, dt, rawDt, remKm) {
  // Climb ATC greeting
  if (sim.hasTakenOff && !sim.atcClimbDone && sim.altitude > 2800) {
    sim.atcClimbDone = true;
    showRadio(sim, `塔台 ${sim.origin.name}: 请联系塔台，祝飞行顺利`, 4.2);
  }

  // Passengers want to walk in calm cruise
  if (
    sim.hasTakenOff &&
    !sim.stretchPrompted &&
    sim.altitude > 3200 &&
    !sim.inTurbulence &&
    sim.seatbeltOn &&
    remKm > 140
  ) {
    sim.stretchPrompted = true;
    showRadio(sim, '乘客想起来活动，可以关闭安全带指示灯', 4.5);
  }

  // Seatbelt penalty / injury logic
  if (sim.hasTakenOff && sim.altitude > 10) {
    if (!sim.seatbeltOn && (sim.inTurbulence || sim.altitude < 1200 || Math.abs(sim.vspeed) > 2200)) {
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
    } else if (sim.seatbeltOn && sim.stretchPrompted && !sim.inTurbulence && remKm > 120 && sim.altitude > 3000) {
      sim.seatbeltCruisePenaltySec += dt;
      if (sim.seatbeltCruisePenaltySec > 16) {
        sim.satisfaction = Math.max(40, sim.satisfaction - dt * 0.25);
      }
    }
  }

  // Meal service progress
  if (sim.mealState === 'serving') {
    sim.mealTimer += dt;
    sim.attendantX += sim.attendantDir * dt * 0.16;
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
  if (sim.hasTakenOff && !sim.landingCleared && remKm < 58) {
    sim.landingCleared = true;
    showRadio(sim, `塔台 ${targetCity.name}: 可以着陆`, 4.5);
    sound.playChime();
  }
  if (sim.landingCleared && sim.wetRunway && !sim.wetWarned && remKm < 42) {
    sim.wetWarned = true;
    showRadio(sim, `降雨: ${targetCity.name}的跑道会湿滑`, 4.5);
  }

  // Copilot approach reminders
  if (sim.hasTakenOff && remKm < 90 && sim.altitude < 3400) {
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

  // Sink rate & GPWS Terrain Pull Up warnings near ground
  if (sim.hasTakenOff && sim.altitude > 20 && sim.altitude < 1200 && sim.vspeed < -1450) {
    sim.terrainWarnCooldown -= rawDt;
    if (sim.terrainWarnCooldown <= 0) {
      showWarning(sim, 'TERRAIN! PULL UP! 立即拉起机头!', 2.2);
      sound.playTerrainPullUp();
      sim.terrainWarnCooldown = 2.6;
    }
  } else if (sim.hasTakenOff && sim.altitude > 20 && sim.altitude < 2200 && sim.vspeed < -1650) {
    sim.sinkWarnCooldown -= rawDt;
    if (sim.sinkWarnCooldown <= 0) {
      showRadio(sim, '副驾驶: 下降太快! 抬高机头!', 2.4);
      sound.playSinkRate();
      sim.sinkWarnCooldown = 2.8;
    }
  }

  // Too Low Gear GPWS alert near destination runway
  if (sim.hasTakenOff && remKm > -2 && remKm < 16 && sim.altitude > 40 && sim.altitude < 650 && !sim.gearDown && sim.vspeed < -100) {
    sim.gearWarnCooldown -= rawDt;
    if (sim.gearWarnCooldown <= 0) {
      showWarning(sim, 'TOO LOW GEAR! 请立即放下起落架!', 2.4);
      sound.playTooLowGear();
      sim.gearWarnCooldown = 3.2;
    }
  }

  // Radio Altimeter GPWS Callouts on final approach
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
      if (!sim.calloutMarks[m.key] && sim.altitude <= m.alt && sim.altitude > m.alt - 45) {
        sim.calloutMarks[m.key] = true;
        sound.playAltitudeCallout(m.key);
        break;
      }
    }
    if (!sim.calloutMarks.retard && sim.altitude <= 25 && sim.thrust > 25) {
      sim.calloutMarks.retard = true;
      sound.playAltitudeCallout('retard');
    }
  }
}

function handleGroundContact(sim, remKm) {
  const impactVs = Math.round(Math.abs(sim.vspeed));
  sim.altitude = 0;
  if (sim.vspeed < 0) sim.vspeed = 0;

  // Before takeoff: still on 10 km departure runway [-0.8 .. 9.2 km]
  if (!sim.hasTakenOff) {
    sim.vspeed = 0;
    if (sim.traveledKm > 9.2) {
      triggerCrash(sim, '起飞滑跑冲出跑道');
    }
    return;
  }

  // Signed distance to target 10 km runway [-1.0 .. +9.0 km] (handles overshoot even after U-turn return)
  const signedRemKm = sim.headingReversed ? sim.traveledKm : sim.totalDistKm - sim.traveledKm;
  const inRunwayZone = signedRemKm <= 9.0 && signedRemKm >= -1.0;

  if (!inRunwayZone) {
    triggerCrash(sim, signedRemKm > 9.0 ? '未抵达跑道提前坠地' : '冲出跑道末端');
    return;
  }

  if (!sim.touchdownRecorded) {
    sim.touchdownRecorded = true;
    sim.touchdownSpeed = Math.round(sim.airspeed);
    sim.touchdownSinkRate = impactVs;
    sim.gearBounce = Math.min(7, Math.max(1.5, impactVs / 210));

    if (!sim.gearDown) {
      triggerCrash(sim, '未放下起落架');
      return;
    }

    const maxSink = sim.hasCaptain ? 1680 : 1520;
    if (sim.touchdownSinkRate > maxSink || sim.touchdownSpeed > 220) {
      triggerCrash(sim, '触地冲击过大');
      return;
    }

    if (!sim.seatbeltOn) {
      const unbeltHurt = Math.max(1, Math.round(sim.passengers * 0.25));
      sim.injuredPax = Math.min(sim.passengers, sim.injuredPax + unbeltHurt);
      sim.satisfaction = Math.max(0, sim.satisfaction - 35);
      showRadio(sim, `${unbeltHurt} 名乘客受伤·地点: 着陆阶段! 安全带指示灯未打开`, 4.0);
    } else if (sim.touchdownSinkRate > 1050) {
      sim.satisfaction = Math.max(0, sim.satisfaction - 15);
      showRadio(sim, '重着陆! 请开启刹车与扰流板减速', 3.5);
    } else {
      showRadio(sim, '平稳接地! 请刹车停稳飞机', 3.5);
    }
    sound.playTouchdownChirp();
    sound.playChime();
  }

  // Rolling out on destination runway
  if (signedRemKm < -1.2) {
    triggerCrash(sim, '着陆后刹车不及冲出跑道');
    return;
  }

  if (sim.airspeed <= 18) {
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
  const remKm = getRemainingKm(sim);
  if (remKm <= 0.1 || remKm > 95) return null;
  const idealAlt = remKm * 165; // ~3 degree glide path
  const diff = sim.altitude - idealAlt;
  const ratio = diff / Math.max(220, idealAlt * 0.35);
  // Returns count of white dots (0..4): 2 white 2 red = on glidepath
  if (ratio > 0.75) return 4;
  if (ratio > 0.25) return 3;
  if (ratio > -0.25) return 2;
  if (ratio > -0.75) return 1;
  return 0;
}

export function computeFlightSettlement(sim) {
  const crashed = sim.phase === 'crashed';
  const landedCity = sim.headingReversed ? sim.origin : sim.dest;
  const isDivert = sim.headingReversed;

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
  if (sim.touchdownSinkRate < 550) smoothness = '完美着陆';
  else if (sim.touchdownSinkRate > 1050) smoothness = '重着陆';

  const sat = Math.round(sim.satisfaction);
  const repGain = isDivert
    ? 2
    : Math.max(1, Math.round((sat / 100) * 10 + (smoothness === '完美着陆' ? 4 : 1)));

  const wear = smoothness === '重着陆' ? 14 : 6;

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
