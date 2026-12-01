// High-DPI Canvas Renderers: Dynamic Sky/Terrain/Weather Progression, Biome-Specific Airports, Detailed Aircraft & HiDPI HUD

import { getRemainingKm, getRouteEnvironment, getSignedRemainingKm } from './physics.js?v=20261201d';

function ensureHiDPI(canvas, logicalW, logicalH) {
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  const targetW = Math.round(logicalW * dpr);
  const targetH = Math.round(logicalH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  canvas.style.width = `${logicalW}px`;
  canvas.style.height = `${logicalH}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function lerpNum(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgbArr(c1, c2, t) {
  return [
    Math.round(lerpNum(c1[0], c2[0], t)),
    Math.round(lerpNum(c1[1], c2[1], t)),
    Math.round(lerpNum(c1[2], c2[2], t))
  ];
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function lerpHex(h1, h2, t) {
  const [r, g, b] = lerpRgbArr(hexToRgb(h1), hexToRgb(h2), t);
  return `rgb(${r},${g},${b})`;
}

const SKY_PRESETS = {
  dawn: {
    skyTop: [48, 56, 118],
    skyBot: [251, 182, 134],
    sunY: 0.56,
    nightWeight: 0.25,
    shade: 0.78,
    cloudTop: [255, 224, 212],
    cloudBot: [192, 146, 168]
  },
  day: {
    skyTop: [24, 114, 206],
    skyBot: [122, 204, 248],
    sunY: 0.18,
    nightWeight: 0.0,
    shade: 1.0,
    cloudTop: [255, 255, 255],
    cloudBot: [210, 228, 245]
  },
  dusk: {
    skyTop: [36, 44, 102],
    skyBot: [244, 140, 92],
    sunY: 0.54,
    nightWeight: 0.35,
    shade: 0.72,
    cloudTop: [255, 216, 184],
    cloudBot: [176, 112, 132]
  },
  sunset: {
    skyTop: [36, 44, 102],
    skyBot: [244, 140, 92],
    sunY: 0.54,
    nightWeight: 0.35,
    shade: 0.72,
    cloudTop: [255, 216, 184],
    cloudBot: [176, 112, 132]
  },
  night: {
    skyTop: [6, 14, 34],
    skyBot: [22, 48, 86],
    sunY: 0.2,
    nightWeight: 1.0,
    shade: 0.34,
    cloudTop: [56, 78, 108],
    cloudBot: [24, 38, 58]
  }
};

const BIOME_PALETTES = {
  海岸: { farHill: '#6ab88f', nearHill: '#469666', ground: '#c7aa78' },
  岛屿: { farHill: '#5bb59a', nearHill: '#399679', ground: '#e2c48c' },
  森林: { farHill: '#589c74', nearHill: '#33754d', ground: '#5c8a52' },
  沙漠: { farHill: '#d8ab6e', nearHill: '#be8a4c', ground: '#cfa064' },
  峡谷: { farHill: '#c97a53', nearHill: '#9a4f35', ground: '#b86c48' },
  雪山: { farHill: '#8ca9c4', nearHill: '#5f7e9c', ground: '#e8f1f8' },
  都市: { farHill: '#64748b', nearHill: '#475569', ground: '#788496' },
  海洋: { farHill: '#38bdf8', nearHill: '#0284c7', ground: '#0369a1' }
};

function tintNight(hexOrRgb, shade) {
  const rgb = Array.isArray(hexOrRgb) ? hexOrRgb : hexToRgb(hexOrRgb);
  return `rgb(${Math.round(rgb[0] * shade)},${Math.round(rgb[1] * shade + 12 * (1 - shade))},${Math.round(rgb[2] * shade + 34 * (1 - shade))})`;
}

function resolveDynamicVisuals(sim, activeCity, env) {
  const setting = sim.themeSetting || 'auto';
  const staticBiome = sim.origin?.biome || '海岸';

  if (setting !== 'auto') {
    const fixedBiomeMap = {
      dawn: staticBiome,
      coast: '海岸',
      sunset: staticBiome,
      night: staticBiome,
      snow: '雪山',
      desert: '沙漠'
    };
    const sky = SKY_PRESETS[setting] || SKY_PRESETS.day;
    const b = BIOME_PALETTES[fixedBiomeMap[setting]] || BIOME_PALETTES['海岸'];
    return {
      themeKey: setting,
      dominantBiome: fixedBiomeMap[setting],
      skyTop: sky.skyTop,
      skyBot: sky.skyBot,
      sunY: sky.sunY,
      nightWeight: sky.nightWeight,
      lit: sky.nightWeight > 0.3,
      farHill: tintNight(b.farHill, sky.shade),
      nearHill: tintNight(b.nearHill, sky.shade),
      ground: tintNight(b.ground, sky.shade),
      cloudTop: `rgba(${sky.cloudTop[0]},${sky.cloudTop[1]},${sky.cloudTop[2]},0.93)`,
      cloudBot: `rgba(${sky.cloudBot[0]},${sky.cloudBot[1]},${sky.cloudBot[2]},0.88)`
    };
  }

  // Dynamic Auto Mode: smooth time-of-day colors while keeping distant terrain scenery rock-solid (no mid-flight shape pop-ins)
  const skyA = SKY_PRESETS[env.todA] || SKY_PRESETS.day;
  const skyB = SKY_PRESETS[env.todB] || skyA;
  const st = env.todBlend || 0;
  const skyTop = lerpRgbArr(skyA.skyTop, skyB.skyTop, st);
  const skyBot = lerpRgbArr(skyA.skyBot, skyB.skyBot, st);
  const cTop = lerpRgbArr(skyA.cloudTop, skyB.cloudTop, st);
  const cBot = lerpRgbArr(skyA.cloudBot, skyB.cloudBot, st);
  const shade = lerpNum(skyA.shade, skyB.shade, st);
  const nightWeight = lerpNum(skyA.nightWeight, skyB.nightWeight, st);
  const sunY = lerpNum(skyA.sunY, skyB.sunY, st);

  const b = BIOME_PALETTES[staticBiome] || BIOME_PALETTES['海岸'];

  return {
    themeKey: nightWeight > 0.65 ? 'night' : env.currentTimeOfDay,
    dominantBiome: staticBiome,
    skyTop,
    skyBot,
    sunY,
    nightWeight,
    lit: nightWeight > 0.24,
    farHill: tintNight(b.farHill, shade),
    nearHill: tintNight(b.nearHill, shade),
    ground: tintNight(b.ground, shade),
    cloudTop: `rgba(${cTop[0]},${cTop[1]},${cTop[2]},0.93)`,
    cloudBot: `rgba(${cBot[0]},${cBot[1]},${cBot[2]},0.88)`
  };
}

export function renderFlightFrame(sim, canvases) {
  renderWorldCanvas(sim, canvases.world);
  renderAirspeedDial(sim, canvases.airspeed);
  renderAttitudeDial(sim, canvases.attitude);
  renderRadar(sim, canvases.radar);
  renderCabin(sim, canvases.cabin);
}

function renderWorldCanvas(sim, canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const env = getRouteEnvironment(sim);
  const remKm = getRemainingKm(sim);
  // Fixed world anchor: never swap activeCity/background when plane reverses direction!
  const activeCity = remKm < sim.totalDistKm * 0.5 ? sim.dest : sim.origin;
  const pal = resolveDynamicVisuals(sim, activeCity, env);
  const theme = pal.themeKey;
  const alt = Math.max(0, sim.altitude - env.groundElevFt);
  const altNorm = Math.min(1, alt / 7500);

  // Sky Gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  const topR = Math.max(4, Math.round(pal.skyTop[0] * (1 - altNorm * 0.42)));
  const topG = Math.max(8, Math.round(pal.skyTop[1] * (1 - altNorm * 0.42)));
  const topB = Math.max(22, Math.round(pal.skyTop[2] * (1 - altNorm * 0.24)));
  const botR = Math.max(12, Math.round(pal.skyBot[0] * (1 - altNorm * 0.28)));
  const botG = Math.max(24, Math.round(pal.skyBot[1] * (1 - altNorm * 0.28)));
  const botB = Math.max(46, Math.round(pal.skyBot[2] * (1 - altNorm * 0.16)));
  grad.addColorStop(0, `rgb(${topR},${topG},${topB})`);
  grad.addColorStop(1, `rgb(${botR},${botG},${botB})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dynamic Sun or Crescent Moon
  if (pal.nightWeight >= 0.65) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 220, 0.92)';
    ctx.shadowColor = 'rgba(220, 235, 255, 0.55)';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgb(${topR},${topG},${topB})`;
    ctx.beginPath();
    ctx.arc(w * 0.82 + 8, h * 0.2 - 5, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    const sunX = w * (pal.sunY > 0.35 ? 0.74 : 0.84);
    const sunY = h * pal.sunY;
    const isLow = pal.sunY > 0.35;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, isLow ? 150 : 95);
    sunGrad.addColorStop(0, isLow ? 'rgba(255, 235, 175, 0.95)' : 'rgba(255, 252, 224, 0.95)');
    sunGrad.addColorStop(0.3, isLow ? 'rgba(255, 175, 105, 0.52)' : 'rgba(255, 244, 180, 0.35)');
    sunGrad.addColorStop(1, 'rgba(255, 140, 90, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, isLow ? 150 : 95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars at high altitude, dawn, dusk, or night (stationary in sky — never jump on U-turn or speed changes)
  if (altNorm > 0.26 || pal.nightWeight > 0.18) {
    const starAlpha = Math.min(0.92, Math.max(pal.nightWeight, (altNorm - 0.26) * 1.2));
    ctx.fillStyle = `rgba(255,255,255,${starAlpha * 0.88})`;
    for (let i = 0; i < 75; i++) {
      const sx = (i * 173 + 37) % w;
      const sy = (i * 97 + 19) % (h * 0.7);
      const r = i % 4 === 0 ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smooth ground & camera Y tracking (relative to local terrain/airport elevation!)
  const isDouble = sim.model.decks === 2;
  const isWide = sim.model.id === 'pegasus320' || sim.model.id === 'dc10' || sim.model.id === 'a350';
  const isFalcon = sim.model.id === 'falcon8';
  const isConcorde = sim.model.id === 'concorde';
  const fuseH = isDouble ? 17 : isFalcon || isConcorde ? 9.5 : isWide ? 14 : 12.5;
  const planeScale = sim.model.lengthScale * 1.06;
  const wheelClearance = (fuseH + 15.4) * planeScale;

  const camBlend = 1 - Math.exp(-alt / 260);
  const groundScreenY = h * 0.75 + alt * 0.32;

  // Volumetric clouds
  drawCloudLayers(ctx, w, h, sim, groundScreenY, pal);

  // Terrain & Airport when near ground
  if (groundScreenY < h + 280) {
    drawTerrainAndRunway(ctx, w, h, groundScreenY, sim, activeCity, pal, env);
  }

  // Dynamic localized weather effects (rain / storm / snow)
  const signedRem = getSignedRemainingKm(sim);
  const hasSnow = env.snowLevel > 0.25 || sim.snowing || pal.dominantBiome === '雪山' && (sim.weatherType === 'snow' || theme === 'snow');
  const hasRain = sim.inStorm || env.rainLevel > 0.25 || env.stormLevel > 0.35 || (sim.wetRunway && signedRem > -8 && signedRem < 38);
  if (hasSnow || hasRain) {
    drawWeatherEffects(ctx, w, h, sim, pal.dominantBiome, hasSnow, hasRain);
  }

  // Plane position smoothly blends from runway wheels-on-tarmac to airborne cruise height
  const planeX = w * 0.42;
  const planeGroundY = h * 0.75 - wheelClearance;
  const planeY = planeGroundY * (1 - camBlend) + h * 0.50 * camBlend + (sim.gearBounce || 0);

  // Contrails at cruise altitude
  if (sim.altitude > 1800 && sim.airspeed > 190 && sim.phase === 'flight') {
    const faceDir = Math.cos(sim.turnAngle || 0) >= 0 ? 1 : -1;
    const tailStart = planeX - faceDir * 28;
    const tailEnd = planeX - faceDir * 320;
    ctx.save();
    const trailGrad = ctx.createLinearGradient(tailEnd, planeY, tailStart, planeY);
    trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
    trailGrad.addColorStop(1, 'rgba(255,255,255,0.52)');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = sim.model.decks === 2 ? 6.5 : 3.8;
    ctx.beginPath();
    ctx.moveTo(tailEnd, planeY + Math.sin((sim.pitch * Math.PI) / 180) * 70);
    ctx.lineTo(tailStart, planeY + 4);
    ctx.stroke();
    ctx.restore();
  }

  // Boarding stairs truck
  if (sim.phase === 'boarding') {
    drawBoardingTruck(ctx, planeX + 68, groundScreenY - 1);
  }

  // Draw Aircraft or Crash Fire
  if (sim.phase === 'crashed') {
    drawCrashFire(ctx, planeX, groundScreenY - 8, sim);
  } else {
    drawFlightPlane(ctx, planeX, planeY, sim, theme);
  }

  // Lightning flash + bolt
  if (sim.lightningAlpha > 0) {
    ctx.fillStyle = `rgba(235, 245, 255, ${sim.lightningAlpha * 0.42})`;
    ctx.fillRect(0, 0, w, h);
    if (sim.lightningAlpha > 0.55) {
      ctx.strokeStyle = `rgba(255,255,255,${sim.lightningAlpha})`;
      ctx.lineWidth = 2.5;
      const bx = w * 0.74;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx - 18, h * 0.16);
      ctx.lineTo(bx + 12, h * 0.28);
      ctx.lineTo(bx - 22, h * 0.48);
      ctx.stroke();
    }
  }
}

function drawBoardingTruck(ctx, x, groundY) {
  ctx.save();
  ctx.translate(x, groundY);
  // Chassis
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, -14, 42, 11);
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(28, -19, 14, 16);
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(32, -17, 8, 6);
  // Stairs ramp
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(2, -14);
  ctx.lineTo(-20, -34);
  ctx.lineTo(-10, -34);
  ctx.lineTo(14, -14);
  ctx.closePath();
  ctx.fill();
  // Handrail
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, -16);
  ctx.lineTo(-14, -38);
  ctx.stroke();
  // Wheels
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(8, -2, 4, 0, Math.PI * 2);
  ctx.arc(34, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCloudLayers(ctx, w, h, sim, groundScreenY, pal) {
  // High-altitude horizon cloud sea with smooth alpha fade (no abrupt pop-in at 2400 ft)
  const seaAlpha = Math.max(0, Math.min(1, (sim.altitude - 2200) / 1100));
  if (seaAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = seaAlpha;
    const puffY = h * 0.72 + Math.min(140, Math.max(0, sim.altitude - 3200) * 0.03);
    ctx.fillStyle = sim.inStorm ? 'rgba(51, 65, 85, 0.9)' : pal.cloudBot;
    for (let x = -60; x < w + 180; x += 120) {
      ctx.beginPath();
      ctx.arc(x, puffY + 42, 82, 0, Math.PI * 2);
      ctx.arc(x + 60, puffY + 26, 68, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = sim.inStorm ? 'rgba(65, 80, 102, 0.92)' : pal.cloudTop;
    for (let x = -60; x < w + 180; x += 120) {
      ctx.beginPath();
      ctx.arc(x, puffY + 34, 72, 0, Math.PI * 2);
      ctx.arc(x + 58, puffY + 20, 58, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(0, puffY + 38, w, h - puffY);
    ctx.restore();
  }

  // Mid-air volumetric clouds fixed calmly in the sky backdrop (zero jump on U-turn or simSpeed)
  const cloudLayouts = [0.06, 0.21, 0.37, 0.54, 0.69, 0.85, 0.96, 0.14];
  for (let i = 0; i < 8; i++) {
    const cx = w * cloudLayouts[i] - 34;
    const cy = h * (0.18 + ((i * 19) % 36) / 100);
    // Cloud underside shadow
    ctx.fillStyle = sim.inStorm ? 'rgba(40, 52, 70, 0.86)' : pal.cloudBot;
    ctx.beginPath();
    ctx.ellipse(cx + 34, cy + 12, 46, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloud puffs
    ctx.fillStyle = sim.inStorm ? 'rgba(68, 82, 104, 0.9)' : pal.cloudTop;
    ctx.beginPath();
    ctx.arc(cx + 8, cy, 24, 0, Math.PI * 2);
    ctx.arc(cx + 34, cy - 10, 31, 0, Math.PI * 2);
    ctx.arc(cx + 62, cy + 2, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrainAndRunway(ctx, w, h, groundY, sim, city, pal, env) {
  const biome = pal.dominantBiome || city.biome;
  const theme = pal.themeKey;
  // Stationary panoramic backdrop: mountains, hills, skyline & horizon stay fixed in place (zero wrapping/stutter)
  const scrollFar = 0;
  const scrollMed = 0;

  if (biome === '海洋') {
    // Open ocean backdrop
    ctx.fillStyle = pal.farHill;
    ctx.fillRect(0, groundY - 6, w, 12);
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundY - 2, w, h - groundY + 4);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 2;
    for (let y = groundY + 6; y < groundY + 48; y += 14) {
      for (let x = 0; x < w + 90; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 22, y - 4, x + 45, y);
        ctx.stroke();
      }
    }
  } else {
    // Layer 1: Stationary distant mountains, canyon mesas, or rolling hills
    ctx.fillStyle = pal.farHill;
    if (biome === '雪山' || theme === 'snow') {
      for (let x = -90; x <= w + 180; x += 180) {
        const px = x - scrollFar;
        ctx.beginPath();
        ctx.moveTo(px, groundY);
        ctx.lineTo(px + 90, groundY - 175);
        ctx.lineTo(px + 180, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.lit ? '#cbd5e1' : '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(px + 90, groundY - 175);
        ctx.lineTo(px + 58, groundY - 112);
        ctx.lineTo(px + 78, groundY - 104);
        ctx.lineTo(px + 94, groundY - 118);
        ctx.lineTo(px + 114, groundY - 108);
        ctx.lineTo(px + 122, groundY - 112);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.farHill;
      }
    } else if (biome === '峡谷') {
      for (let x = -120; x <= w + 240; x += 240) {
        const mx = x - scrollFar;
        ctx.beginPath();
        ctx.moveTo(mx + 10, groundY);
        ctx.lineTo(mx + 38, groundY - 135);
        ctx.lineTo(mx + 150, groundY - 135);
        ctx.lineTo(mx + 190, groundY - 72);
        ctx.lineTo(mx + 225, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 215, 170, 0.22)';
        ctx.fillRect(mx + 42, groundY - 112, 108, 6);
        ctx.fillRect(mx + 30, groundY - 78, 152, 5);
        ctx.fillStyle = pal.farHill;
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = 0; x <= w + 280; x += 280) {
        ctx.quadraticCurveTo(x - scrollFar + 140, groundY - 150, x - scrollFar + 280, groundY);
      }
      ctx.lineTo(w, groundY + 40);
      ctx.lineTo(0, groundY + 40);
      ctx.fill();
    }

    // Distant urban skyscrapers (fixed positions & heights)
    if (biome === '都市' || pal.lit) {
      let col = 0;
      for (let bx = 0; bx < w + 48; bx += 48, col++) {
        const bh = (biome === '都市' ? 58 : 36) + ((col * 37) % 72);
        ctx.fillStyle = pal.nightWeight > 0.5 ? '#132238' : biome === '都市' ? '#334155' : '#3d2c4a';
        ctx.fillRect(bx, groundY - bh, 36, bh);
        if (pal.lit || biome === '都市') {
          ctx.fillStyle = pal.lit ? 'rgba(253, 224, 71, 0.78)' : 'rgba(186, 230, 253, 0.45)';
          for (let wy = groundY - bh + 6; wy < groundY - 8; wy += 9) {
            for (let wx = bx + 5; wx < bx + 30; wx += 8) {
              if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 4, 4);
            }
          }
        }
      }
    }

    // Layer 2: Fixed foreground hills / dunes
    ctx.fillStyle = pal.nearHill;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = 0; x <= w + 220; x += 220) {
      ctx.quadraticCurveTo(x - scrollMed + 110, groundY - 92, x - scrollMed + 220, groundY);
    }
    ctx.lineTo(w, groundY + 40);
    ctx.lineTo(0, groundY + 40);
    ctx.fill();

    // Fixed horizon trees
    for (let x = 0; x < w + 260; x += 260) {
      const tx = x + 80;
      if (biome === '海岸' || biome === '岛屿' || (biome === '沙漠' && x % 520 === 0)) {
        drawPalmTree(ctx, tx, groundY);
      } else if (biome === '雪山' || biome === '森林') {
        drawPineTree(ctx, tx, groundY, biome === '雪山');
      }
    }

    // Natural fixed open ground baseline (so runway remains finite without background stuttering)
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundY - 2, w, h - groundY + 4);
  }

  // Fixed 1D World Airports: variable runway length, surface style, tier size & bespoke landmark per city!
  const RW_PX_PER_KM = 220;
  const planeX = w * 0.42;
  const signedRem = getSignedRemainingKm(sim);
  const lit = pal.lit;

  const depRwKm = sim.origin.runwayKm || 10;
  const depStartX = planeX + (-0.8 - sim.traveledKm) * RW_PX_PER_KM;
  const depEndX = planeX + (depRwKm - 0.8 - sim.traveledKm) * RW_PX_PER_KM;
  if (depEndX > -380 && depStartX < w + 380) {
    drawPlateauFoundation(ctx, depStartX, depEndX, groundY, sim.origin.elevationFt || 0, sim.origin.biome, sim.origin.tier);
    drawAirportComplex(ctx, depStartX + 275, groundY, lit, theme, sim.origin);
    drawFiniteRunway(ctx, depStartX, depEndX, groundY, sim, theme, false, sim.origin);
  }

  const arrRwKm = sim.dest.runwayKm || 10;
  const arrStartX = planeX + (signedRem - (arrRwKm - 1.0)) * RW_PX_PER_KM;
  const arrEndX = planeX + (signedRem + 1.0) * RW_PX_PER_KM;
  if (arrEndX > -380 && arrStartX < w + 380) {
    drawPlateauFoundation(ctx, arrStartX, arrEndX, groundY, sim.dest.elevationFt || 0, sim.dest.biome, sim.dest.tier);
    drawAirportComplex(ctx, arrStartX + Math.min(980, (arrEndX - arrStartX) * 0.62), groundY, lit, theme, sim.dest);
    drawFiniteRunway(ctx, arrStartX, arrEndX, groundY, sim, theme, true, sim.dest);
  }
}

function drawPlateauFoundation(ctx, rwStartX, rwEndX, groundY, elevFt, biome, tier = 'regional') {
  const visLeft = Math.max(-40, rwStartX);
  const visRight = Math.min(ctx.canvas.width + 40, rwEndX);
  if (visRight <= visLeft) return;
  const rwH = tier === 'intl' ? 42 : tier === 'local' ? 25 : 35;

  if (elevFt >= 250) {
    const wallH = Math.min(64, 18 + elevFt * 0.02);
    ctx.fillStyle = biome === '峡谷' ? '#7c2d12' : biome === '雪山' ? '#475569' : '#57534e';
    ctx.fillRect(visLeft - 14, groundY + rwH, visRight - visLeft + 28, wallH);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    for (let px = Math.floor(visLeft / 85) * 85; px < visRight; px += 85) {
      ctx.fillRect(px, groundY + rwH + 4, 14, wallH - 4);
    }
  } else if (biome === '岛屿' || biome === '海岸') {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(visLeft - 10, groundY + rwH + 2, visRight - visLeft + 20, 8);
  }
}

function drawFiniteRunway(ctx, rwStartX, rwEndX, groundY, sim, theme, isArrival, city = {}) {
  const tier = city.tier || 'regional';
  const style = city.runwayStyle || 'asphalt';
  const accent = city.accentColor || '#eab308';
  const visLeft = Math.max(-40, rwStartX);
  const visRight = Math.min(ctx.canvas.width + 40, rwEndX);
  if (visRight <= visLeft) return;

  const isIntl = tier === 'intl';
  const isLocal = tier === 'local';
  const deckH = isIntl ? 42 : isLocal ? 25 : 35;
  const apronPad = isIntl ? 5 : isLocal ? 2.5 : 4;

  // Approach Lighting System scaled by Airport Tier
  if (isArrival && rwStartX > -320) {
    const pulseCount = isIntl ? 8 : isLocal ? 3 : 6;
    const pulse = Math.floor(performance.now() / 130) % pulseCount;
    for (let i = 0; i < pulseCount; i++) {
      const ax = rwStartX - 24 - i * 32;
      ctx.fillStyle = i === pulse ? '#ffffff' : isLocal ? 'rgba(251, 146, 60, 0.68)' : 'rgba(254, 240, 138, 0.78)';
      ctx.beginPath();
      ctx.arc(ax, groundY + deckH * 0.44, i === pulse ? 4.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (isIntl && i % 2 === 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(ax - 2, groundY + 4, 4, deckH - 8);
      }
    }
  }

  // Apron shoulders & Tarmac deck color by surface type
  const apronColor = style === 'coral' ? '#e7d5b8' : style === 'sandstone' ? '#b88963' : style === 'timber_pad' ? '#785a3c' : '#94a3b8';
  const deckColor =
    theme === 'snow' || style === 'snow_grooved'
      ? '#475569'
      : style === 'coral'
      ? '#d6bfa3'
      : style === 'sandstone'
      ? '#5c3c28'
      : style === 'timber_pad'
      ? '#44403c'
      : style === 'concrete'
      ? '#334155'
      : '#262b33';

  ctx.fillStyle = apronColor;
  ctx.fillRect(visLeft, groundY - apronPad, visRight - visLeft, deckH + apronPad * 2);
  ctx.fillStyle = deckColor;
  ctx.fillRect(visLeft, groundY - 1, visRight - visLeft, deckH);

  // Concrete / snow groove expansion joints on heavy-duty runways
  if (style === 'concrete' || style === 'snow_grooved') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    const seamStart = Math.max(rwStartX + 40, Math.floor((visLeft - rwStartX) / 55) * 55 + rwStartX);
    for (let sx = seamStart; sx < Math.min(rwEndX - 40, visRight); sx += 55) {
      ctx.fillRect(sx, groundY - 1, 2, deckH);
    }
  }

  // Edge shoulder stripes
  ctx.fillStyle = isLocal ? accent : '#eab308';
  ctx.fillRect(visLeft, groundY + 1, visRight - visLeft, isLocal ? 1.5 : 2.2);
  ctx.fillRect(visLeft, groundY + deckH - 4, visRight - visLeft, isLocal ? 1.5 : 2.2);

  // Blast-pad chevrons
  ctx.strokeStyle = isLocal ? '#fde68a' : '#facc15';
  ctx.lineWidth = isLocal ? 1.8 : 2.4;
  [rwStartX + 8, rwEndX - 46].forEach((bx, endIdx) => {
    if (bx + 44 < visLeft || bx > visRight) return;
    for (let cx = 0; cx < 34; cx += 11) {
      ctx.beginPath();
      if (endIdx === 0) {
        ctx.moveTo(bx + cx + 10, groundY + 4);
        ctx.lineTo(bx + cx, groundY + deckH * 0.5);
        ctx.lineTo(bx + cx + 10, groundY + deckH - 5);
      } else {
        ctx.moveTo(bx + cx, groundY + 4);
        ctx.lineTo(bx + cx + 10, groundY + deckH * 0.5);
        ctx.lineTo(bx + cx, groundY + deckH - 5);
      }
      ctx.stroke();
    }
  });

  // Runway threshold piano keys
  ctx.fillStyle = '#f8fafc';
  const bars = isIntl ? 5 : isLocal ? 3 : 4;
  const barGap = (deckH - 10) / bars;
  [rwStartX + 54, rwEndX - 84].forEach(px => {
    if (px + 32 < visLeft || px > visRight) return;
    for (let bar = 0; bar < bars; bar++) {
      ctx.fillRect(px, groundY + 4 + bar * barGap, isLocal ? 20 : 28, Math.max(2.5, barGap * 0.55));
    }
  });

  // Runway designation ("09L/27R" for intl, "09/27" regional, "05/23" local)
  ctx.fillStyle = '#f8fafc';
  ctx.font = `bold ${isLocal ? 10 : 12}px sans-serif`;
  ctx.textAlign = 'center';
  const lblL = isIntl ? '09L' : isLocal ? '05' : '09';
  const lblR = isIntl ? '27R' : isLocal ? '23' : '27';
  if (rwStartX + 104 >= visLeft && rwStartX + 104 <= visRight) {
    ctx.fillText(lblL, rwStartX + 104, groundY + deckH * 0.62);
  }
  if (rwEndX - 104 >= visLeft && rwEndX - 104 <= visRight) {
    ctx.fillText(lblR, rwEndX - 104, groundY + deckH * 0.62);
  }
  ctx.textAlign = 'left';

  // Touchdown zone aiming blocks (intl + regional)
  if (!isLocal) {
    [rwStartX + 210, rwEndX - 246].forEach(tx => {
      if (tx + 36 < visLeft || tx > visRight) return;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(tx, groundY + 5, 36, 4.5);
      ctx.fillRect(tx, groundY + deckH - 10, 36, 4.5);
    });
  }

  // Centerline dashes
  const dashStart = Math.max(rwStartX + 125, Math.floor((visLeft - rwStartX) / 72) * 72 + rwStartX);
  const dashEnd = Math.min(rwEndX - 125, visRight);
  ctx.fillStyle = '#f8fafc';
  for (let x = dashStart; x < dashEnd; x += 72) {
    ctx.fillRect(x, groundY + deckH * 0.45, isLocal ? 26 : 38, isLocal ? 3 : 4);
  }

  // Edge lights or rustic orange cones on local fields
  const lightStep = isIntl ? 95 : isLocal ? 130 : 110;
  const lightStart = Math.max(rwStartX + 50, Math.floor((visLeft - rwStartX) / lightStep) * lightStep + rwStartX);
  for (let lx = lightStart; lx <= Math.min(rwEndX - 50, visRight); lx += lightStep) {
    if (isLocal) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(lx - 3, groundY + 3);
      ctx.lineTo(lx, groundY - 3);
      ctx.lineTo(lx + 3, groundY + 3);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = sim.wetRunway ? '#7dd3fc' : '#fef08a';
      ctx.beginPath();
      ctx.arc(lx, groundY + 2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      if (theme === 'night' || isIntl) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
        ctx.beginPath();
        ctx.arc(lx, groundY + 2, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Green threshold lights (start) & Red stop lights (end)
  if (rwStartX + 48 >= visLeft && rwStartX + 48 <= visRight) {
    ctx.fillStyle = '#22c55e';
    for (let ly = groundY + 4; ly <= groundY + deckH - 4; ly += 8) {
      ctx.beginPath(); ctx.arc(rwStartX + 48, ly, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (rwEndX - 48 >= visLeft && rwEndX - 48 <= visRight) {
    ctx.fillStyle = '#ef4444';
    for (let ly = groundY + 4; ly <= groundY + deckH - 4; ly += 8) {
      ctx.beginPath(); ctx.arc(rwEndX - 48, ly, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPalmTree(ctx, tx, groundY) {
  ctx.save();
  ctx.translate(tx, groundY);
  // Curved segmented trunk
  ctx.strokeStyle = '#7c4e29';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -34, 10, -68);
  ctx.stroke();
  ctx.strokeStyle = '#5c371a';
  ctx.lineWidth = 1.5;
  for (let y = -12; y > -64; y -= 10) {
    ctx.beginPath();
    ctx.moveTo(2, y);
    ctx.lineTo(9, y + 2);
    ctx.stroke();
  }

  // 6 arched palm fronds
  const topX = 10, topY = -68;
  const angles = [-2.6, -2.0, -1.2, -0.4, 0.25, 0.85];
  angles.forEach((ang, idx) => {
    ctx.save();
    ctx.translate(topX, topY);
    ctx.rotate(ang);
    ctx.fillStyle = idx % 2 === 0 ? '#2e8b44' : '#3ca854';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(16, -9, 34, 4);
    ctx.quadraticCurveTo(16, 4, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });

  // Coconuts
  ctx.fillStyle = '#4a2c12';
  ctx.beginPath();
  ctx.arc(topX - 2, topY + 3, 3, 0, Math.PI * 2);
  ctx.arc(topX + 3, topY + 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPineTree(ctx, tx, groundY, snowDusted) {
  ctx.save();
  ctx.translate(tx, groundY);
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(-3.5, -18, 7, 18);
  const tiers = [
    { y: -14, w: 22, h: 28 },
    { y: -32, w: 18, h: 26 },
    { y: -48, w: 13, h: 24 }
  ];
  tiers.forEach(t => {
    ctx.fillStyle = snowDusted ? '#275447' : '#256d42';
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(-t.w, t.y);
    ctx.lineTo(t.w, t.y);
    ctx.closePath();
    ctx.fill();
    if (snowDusted) {
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(0, t.y - t.h);
      ctx.lineTo(-t.w * 0.48, t.y - t.h * 0.45);
      ctx.lineTo(t.w * 0.48, t.y - t.h * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
}

function drawAirportLandmark(ctx, anchorX, groundY, city, lit) {
  const lx = anchorX + 168;
  const accent = city.accentColor || '#38bdf8';
  const lm = city.landmark || 'lightship_dock';
  ctx.save();
  switch (lm) {
    case 'ferris_wheel': {
      const cx = lx + 26, cy = groundY - 46, r = 34;
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 18, groundY); ctx.lineTo(cx, cy); ctx.lineTo(cx + 18, groundY); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      const rot = performance.now() * 0.0005;
      for (let i = 0; i < 8; i++) {
        const a = rot + (i * Math.PI) / 4;
        const gx = cx + Math.cos(a) * r, gy = cy + Math.sin(a) * r;
        ctx.strokeStyle = 'rgba(203,213,225,0.6)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.fillStyle = lit ? '#fde047' : '#f43f5e';
        ctx.beginPath(); ctx.arc(gx, gy, 3.8, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'coral_arch': {
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(lx + 12, groundY, 26, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(lx - 22, groundY - 6, 68, 6);
      break;
    }
    case 'harbor_crane': {
      ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(lx, groundY); ctx.lineTo(lx, groundY - 78); ctx.lineTo(lx + 54, groundY - 68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx, groundY - 58); ctx.lineTo(lx + 42, groundY - 70); ctx.stroke();
      ctx.fillStyle = '#0284c7'; ctx.fillRect(lx + 26, groundY - 22, 22, 16);
      break;
    }
    case 'palm_villa': {
      ctx.fillStyle = '#92400e'; ctx.fillRect(lx, groundY - 14, 4, 14); ctx.fillRect(lx + 28, groundY - 14, 4, 14);
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(lx - 4, groundY - 32, 40, 18);
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.moveTo(lx - 10, groundY - 32); ctx.lineTo(lx + 16, groundY - 48); ctx.lineTo(lx + 42, groundY - 32); ctx.closePath(); ctx.fill();
      break;
    }
    case 'wind_turbine': {
      [lx, lx + 34].forEach((wx, idx) => {
        const h = idx === 0 ? 78 : 60;
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(wx - 2, groundY - h, 4, h);
        const a0 = performance.now() * 0.003 + idx;
        ctx.save(); ctx.translate(wx, groundY - h);
        for (let b = 0; b < 3; b++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2.5, -24); ctx.lineTo(-2.5, -22); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      });
      break;
    }
    case 'ranger_lookout':
    case 'fire_tower': {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(lx - 10, groundY); ctx.lineTo(lx - 5, groundY - 54); ctx.moveTo(lx + 14, groundY); ctx.lineTo(lx + 9, groundY - 54); ctx.stroke();
      ctx.fillStyle = '#92400e'; ctx.fillRect(lx - 11, groundY - 70, 26, 16);
      ctx.fillStyle = lit ? '#fde047' : '#bae6fd'; ctx.fillRect(lx - 7, groundY - 66, 18, 8);
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.moveTo(lx - 15, groundY - 70); ctx.lineTo(lx + 2, groundY - 82); ctx.lineTo(lx + 19, groundY - 70); ctx.closePath(); ctx.fill();
      break;
    }
    case 'cable_car': {
      ctx.fillStyle = '#475569'; ctx.fillRect(lx, groundY - 68, 5, 68);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lx - 40, groundY - 56); ctx.lineTo(lx + 58, groundY - 76); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(lx + 12, groundY - 66, 16, 12);
      break;
    }
    case 'volcano_crater': {
      ctx.fillStyle = '#57534e';
      ctx.beginPath(); ctx.moveTo(lx - 26, groundY); ctx.lineTo(lx + 2, groundY - 68); ctx.lineTo(lx + 18, groundY - 68); ctx.lineTo(lx + 46, groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(lx + 3, groundY - 70, 14, 4);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.beginPath(); ctx.arc(lx + 10, groundY - 84, 10, 0, Math.PI * 2); ctx.arc(lx + 18, groundY - 96, 13, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'desert_obelisk':
    case 'mountain_monument': {
      ctx.fillStyle = lm === 'desert_obelisk' ? '#eab308' : '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(lx - 8, groundY); ctx.lineTo(lx - 4, groundY - 76); ctx.lineTo(lx + 2, groundY - 92); ctx.lineTo(lx + 8, groundY - 76); ctx.lineTo(lx + 12, groundY); ctx.closePath(); ctx.fill();
      break;
    }
    case 'sail_spires': {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(lx, groundY); ctx.quadraticCurveTo(lx + 30, groundY - 46, lx + 4, groundY - 88); ctx.lineTo(lx - 2, groundY); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(lx + 22, groundY); ctx.quadraticCurveTo(lx + 44, groundY - 34, lx + 24, groundY - 66); ctx.lineTo(lx + 18, groundY); ctx.fill();
      break;
    }
    case 'canyon_bridge': {
      ctx.fillStyle = '#9a3412'; ctx.fillRect(lx - 20, groundY - 48, 8, 48); ctx.fillRect(lx + 36, groundY - 48, 8, 48);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(lx + 12, groundY - 10, 26, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#475569'; ctx.fillRect(lx - 26, groundY - 36, 76, 5);
      break;
    }
    case 'lake_pavilion': {
      ctx.fillStyle = '#0284c7'; ctx.fillRect(lx - 18, groundY - 6, 62, 6);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(lx - 4, groundY - 32, 34, 26);
      ctx.fillStyle = '#0f766e';
      ctx.beginPath(); ctx.moveTo(lx - 12, groundY - 32); ctx.lineTo(lx + 13, groundY - 52); ctx.lineTo(lx + 38, groundY - 32); ctx.closePath(); ctx.fill();
      break;
    }
    case 'blast_furnace': {
      ctx.fillStyle = '#334155'; ctx.fillRect(lx - 8, groundY - 72, 18, 72); ctx.fillRect(lx + 16, groundY - 54, 14, 54);
      ctx.fillStyle = '#f97316'; ctx.fillRect(lx - 4, groundY - 75, 10, 4);
      break;
    }
    case 'ski_jump': {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(lx + 38, groundY - 72); ctx.quadraticCurveTo(lx + 14, groundY - 18, lx - 14, groundY - 24); ctx.stroke();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx + 36, groundY); ctx.lineTo(lx + 36, groundY - 72); ctx.stroke();
      break;
    }
    case 'oasis_dome': {
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(lx - 10, groundY - 36, 48, 36);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(lx + 14, groundY - 36, 20, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(lx + 13, groundY - 64, 2, 10);
      break;
    }
    case 'metro_tv_tower': {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(lx - 6, groundY); ctx.lineTo(lx - 2, groundY - 125); ctx.lineTo(lx + 6, groundY - 125); ctx.lineTo(lx + 10, groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6366f1'; ctx.beginPath(); ctx.arc(lx + 2, groundY - 82, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lit ? '#fde047' : '#38bdf8'; ctx.fillRect(lx - 6, groundY - 85, 16, 6);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(lx + 1, groundY - 142, 2, 18);
      break;
    }
    case 'aurora_observatory':
    case 'radar_dish': {
      ctx.fillStyle = '#334155'; ctx.fillRect(lx - 10, groundY - 22, 28, 22);
      ctx.fillStyle = lm === 'aurora_observatory' ? '#e2e8f0' : '#f8fafc';
      ctx.beginPath(); ctx.arc(lx + 4, groundY - 24, 18, Math.PI, 0); ctx.fill();
      if (lm === 'radar_dish') {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(lx + 4, groundY - 52, 15, 0.3, Math.PI - 0.3); ctx.stroke();
      }
      break;
    }
    case 'dune_arch': {
      ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(lx + 14, groundY, 24, Math.PI, 0); ctx.stroke();
      break;
    }
    case 'iceberg_spire': {
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath(); ctx.moveTo(lx - 12, groundY); ctx.lineTo(lx + 4, groundY - 86); ctx.lineTo(lx + 20, groundY - 46); ctx.lineTo(lx + 32, groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(lx - 12, groundY); ctx.lineTo(lx + 4, groundY - 86); ctx.lineTo(lx + 4, groundY); ctx.closePath(); ctx.fill();
      break;
    }
    default: {
      // Beacon lighthouse (far_bay / fjord_lighthouse)
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(lx - 8, groundY); ctx.lineTo(lx - 4, groundY - 62); ctx.lineTo(lx + 4, groundY - 62); ctx.lineTo(lx + 8, groundY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(lx - 6, groundY - 40, 12, 12);
      ctx.fillStyle = '#fde047'; ctx.fillRect(lx - 4, groundY - 68, 8, 6);
    }
  }
  ctx.restore();
}

function drawAirportComplex(ctx, anchorX, groundY, lit, theme, cityObj = {}) {
  const cityName = typeof cityObj === 'string' ? cityObj : (cityObj.name || '');
  const biome = cityObj.biome || '海岸';
  const elevFt = cityObj.elevationFt || 0;
  const tier = cityObj.tier || 'regional';
  const rwKm = cityObj.runwayKm || 10;
  const accent = cityObj.accentColor || '#38bdf8';

  ctx.save();
  const isSnow = biome === '雪山';
  const isDesert = biome === '沙漠' || biome === '峡谷';
  const isUrban = biome === '都市';
  const isCoast = biome === '海岸' || biome === '岛屿';
  const isIntl = tier === 'intl';
  const isLocal = tier === 'local';

  // 1. Maintenance Hangar(s) scaled by tier (Double arch for Intl, single compact Nissen for Local)
  const hangarCount = isIntl ? 2 : 1;
  const hangarW = isIntl ? 114 : isLocal ? 74 : 104;
  const hangarH = isIntl ? 62 : isLocal ? 38 : 54;
  const hangarStart = isIntl ? anchorX - 420 : isLocal ? anchorX - 245 : anchorX - 350;

  for (let hi = 0; hi < hangarCount; hi++) {
    const hx = hangarStart + hi * (hangarW + 10);
    ctx.fillStyle = isDesert ? '#c99b72' : isSnow ? '#475569' : '#64748b';
    ctx.fillRect(hx, groundY - hangarH, hangarW, hangarH);
    ctx.fillStyle = isDesert ? '#9a6b47' : '#334155';
    ctx.beginPath();
    if (isSnow) {
      ctx.moveTo(hx - 6, groundY - hangarH);
      ctx.lineTo(hx + hangarW * 0.5, groundY - hangarH - (isLocal ? 16 : 26));
      ctx.lineTo(hx + hangarW + 6, groundY - hangarH);
    } else {
      ctx.moveTo(hx - 5, groundY - hangarH);
      ctx.quadraticCurveTo(hx + hangarW * 0.5, groundY - hangarH - (isLocal ? 14 : 22), hx + hangarW + 5, groundY - hangarH);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(hx + 12, groundY - hangarH * 0.72, hangarW - 24, hangarH * 0.72);
    if (lit) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.fillRect(hx + 14, groundY - hangarH * 0.7, hangarW - 28, hangarH * 0.7);
    }
    ctx.fillStyle = accent;
    ctx.fillRect(hx + 10, groundY - hangarH * 0.75, hangarW - 20, 3);
  }

  // 2. Fuel Tanks + Windsock
  const fuelX = anchorX - (isLocal ? 158 : 220);
  if (!isLocal) {
    [0, 1].forEach(idx => {
      const ty = groundY - 12 - idx * 14;
      ctx.fillStyle = '#f1f5f9'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(fuelX, ty, 38, 11, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent; ctx.fillRect(fuelX + 15, ty + 1, 6, 9);
    });
  }
  const wsX = fuelX + (isLocal ? 8 : 44);
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(wsX, groundY); ctx.lineTo(wsX, groundY - 44); ctx.stroke();
  const wave = Math.sin(performance.now() * 0.008) * 3;
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.moveTo(wsX, groundY - 43); ctx.lineTo(wsX + 20, groundY - 40 + wave); ctx.lineTo(wsX + 20, groundY - 35 + wave); ctx.lineTo(wsX, groundY - 36); ctx.closePath(); ctx.fill();

  // 3. Terminal Complex dramatically differentiated by Airport Tier!
  const termX = isIntl ? anchorX - 165 : isLocal ? anchorX - 115 : anchorX - 155;
  const termW = isIntl ? 290 : isLocal ? 128 : 210;
  const termH = isIntl ? 74 : isLocal ? 42 : 60;

  ctx.fillStyle = isDesert ? '#f3d5b5' : isSnow ? '#e2e8f0' : isUrban ? '#cbd5e1' : isLocal ? '#fde68a' : '#f1f5f9';
  ctx.fillRect(termX, groundY - termH, termW, termH);
  ctx.fillStyle = isDesert ? '#b47a4c' : isSnow ? '#64748b' : '#94a3b8';
  ctx.fillRect(termX, groundY - 14, termW, 14);

  if (isLocal) {
    // Cozy boutique sloped timber / coral gable roof
    ctx.fillStyle = isDesert ? '#9a3412' : '#78350f';
    ctx.beginPath();
    ctx.moveTo(termX - 10, groundY - termH);
    ctx.lineTo(termX + termW * 0.5, groundY - termH - 20);
    ctx.lineTo(termX + termW + 10, groundY - termH);
    ctx.closePath();
    ctx.fill();
  } else if (isSnow) {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(termX - 16, groundY - termH); ctx.lineTo(termX + termW * 0.5, groundY - termH - 30); ctx.lineTo(termX + termW + 16, groundY - termH); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(termX - 10, groundY - termH - 3, termW + 20, 5);
  } else if (isIntl || isUrban) {
    // International dual-wing glass rooftop crown + signature colored trim
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(termX + 10, groundY - termH - 28, 72, 28);
    ctx.fillRect(termX + termW - 82, groundY - termH - 28, 72, 28);
    ctx.fillStyle = lit ? '#fde047' : accent;
    ctx.fillRect(termX + 18, groundY - termH - 21, 56, 16);
    ctx.fillRect(termX + termW - 74, groundY - termH - 21, 56, 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(termX - 14, groundY - termH - 5, termW + 28, 6);
  } else {
    // Sweeping regional cantilevered canopy roof
    ctx.fillStyle = isCoast ? '#0f766e' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(termX - 16, groundY - termH);
    ctx.quadraticCurveTo(termX + termW * 0.5, groundY - termH - 22, termX + termW + 18, groundY - termH - 4);
    ctx.lineTo(termX + termW + 10, groundY - termH + 5);
    ctx.quadraticCurveTo(termX + termW * 0.5, groundY - termH - 9, termX - 10, groundY - termH + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(termX + 24, groundY - termH - 7, termW - 48, 3.5);
  }

  // Airport Signboard showing genuine Tier & Runway km!
  if (cityName) {
    const signW = Math.max(114, termW * 0.72);
    const signX = termX + (termW - signW) * 0.5;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(signX, groundY - termH + 2, signW, 13);
    ctx.fillStyle = isIntl ? '#fde047' : isLocal ? '#86efac' : '#e0f2fe';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    const badgeTxt = isIntl ? `${cityName}国际枢纽 · ${rwKm}km` : isLocal ? `${cityName}地方机场 · ${rwKm}km` : `${cityName}干线机场 · ${rwKm}km`;
    ctx.fillText(badgeTxt, termX + termW * 0.5, groundY - termH + 11);
    ctx.textAlign = 'left';
  }

  // Glass Curtain Wall Windows
  const glassGrad = ctx.createLinearGradient(0, groundY - termH + 16, 0, groundY - 14);
  if (lit || isSnow) { glassGrad.addColorStop(0, '#fde68a'); glassGrad.addColorStop(1, '#f59e0b'); }
  else { glassGrad.addColorStop(0, '#7dd3fc'); glassGrad.addColorStop(1, '#0284c7'); }
  ctx.fillStyle = glassGrad;
  ctx.fillRect(termX + 8, groundY - termH + 17, termW - 16, termH - 31);

  // Jetbridges (3-4 on Intl, 2 on Regional, Mobile Stair Truck only on Local)
  if (!isLocal) {
    const jOffsets = isIntl ? [termX + termW - 4, termX + termW - 58, termX + termW - 112] : [termX + termW - 4, termX + termW - 60];
    jOffsets.forEach((jx, idx) => {
      const jw = idx === 0 ? 44 : 34;
      const jy = idx === 0 ? groundY - 32 : groundY - 26;
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(jx, jy, jw, 9);
      ctx.fillStyle = lit ? '#fef08a' : accent; ctx.fillRect(jx + 6, jy + 2, jw - 14, 4);
      ctx.fillStyle = '#475569'; ctx.fillRect(jx + jw - 8, jy + 9, 4, groundY - (jy + 9));
    });
  } else {
    drawBoardingTruck(ctx, termX + termW + 18, groundY);
  }

  // 4. Sculpted Air Traffic Control Tower (Height scales cleanly with Tier!)
  const twX = isIntl ? anchorX + 148 : isLocal ? anchorX + 36 : anchorX + 92;
  const twH = isIntl ? 168 : isLocal ? 88 : 134;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(twX - 16, groundY - 16, 40, 16);
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(twX - 10, groundY - 16);
  ctx.lineTo(twX - 6, groundY - twH);
  ctx.lineTo(twX + 14, groundY - twH);
  ctx.lineTo(twX + 18, groundY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(twX - 18, groundY - twH - 5, 44, 6);
  ctx.fillStyle = lit ? '#7dd3fc' : '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(twX - 16, groundY - twH - 5);
  ctx.lineTo(twX - 23, groundY - twH - 24);
  ctx.lineTo(twX + 31, groundY - twH - 24);
  ctx.lineTo(twX + 24, groundY - twH - 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(twX - 25, groundY - twH - 30, 58, 6);

  // Rotating Radar + Beacon
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(twX + 4, groundY - twH - 30); ctx.lineTo(twX + 4, groundY - twH - 44); ctx.stroke();
  const spinW = Math.max(3.5, Math.abs(Math.cos(performance.now() * 0.004)) * 20);
  ctx.fillStyle = accent;
  ctx.fillRect(twX + 4 - spinW / 2, groundY - twH - 47, spinW, 4);
  if (Math.floor(performance.now() / 650) % 2 === 0) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(twX - 12, groundY - twH - 36, 3, 0, Math.PI * 2); ctx.fill();
  }

  // 5. Unique Bespoke City Landmark beside Airport!
  drawAirportLandmark(ctx, isIntl ? anchorX + 32 : anchorX - 6, groundY, cityObj, lit);

  ctx.restore();
}

function drawWeatherEffects(ctx, w, h, sim, biome, hasSnow, hasRain) {
  const t = performance.now() * 0.015;
  if (hasSnow) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 113 - t * 14 + Math.sin(t * 0.08 + i) * 18) % w + w) % w;
      const sy = ((i * 71 + t * 18) % h + h) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (hasRain) {
    ctx.strokeStyle = 'rgba(205, 232, 255, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 80; i++) {
      const rx = ((i * 93 - t * 34) % w + w) % w;
      const ry = ((i * 61 + t * 56) % h + h) % h;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 22);
    }
    ctx.stroke();
  }
}

// Detailed Aircraft Renderer (used in Flight & Workshop)
function drawAircraftGeometry(ctx, model, { gearAnim = 1, flapsOn = false, spoilers = 0, thrust = 0, lightsOn = false, phase = 'flight', theme = 'coast' }) {
  const isFalcon = model.id === 'falcon8';
  const isProp = model.id === 'seagull24';
  const isB737 = model.id === 'b737';
  const isA320 = model.id === 'a320';
  const isPegasus = model.id === 'pegasus320';
  const isConcorde = model.id === 'concorde';
  const isDc10 = model.id === 'dc10';
  const isB747 = model.id === 'b747';
  const isA350 = model.id === 'a350';
  const isDouble = model.decks === 2;
  const isWide = isPegasus || isDc10 || isA350;
  const fuseH = isDouble ? 17 : isFalcon || isConcorde ? 9.5 : isWide ? 14 : 12.5;

  const liveryPalette = {
    seagull24: ['#0f766e', '#14b8a6'],
    lark120: ['#1e3a5f', '#2563eb'],
    b737: ['#0369a1', '#0ea5e9'],
    a320: ['#3730a3', '#6366f1'],
    pegasus320: ['#6d28d9', '#8b5cf6'],
    dc10: ['#991b1b', '#dc2626'],
    a350: ['#0f172a', '#334155'],
    b747: ['#1e40af', '#2563eb'],
    concorde: ['#0f172a', '#1d4ed8']
  };
  const [tailDark, tailLight] = liveryPalette[model.id] || ['#163052', '#254e82'];

  // Landing light cone
  if (lightsOn) {
    const noseOrigin = isConcorde ? 102 : 88;
    const beam = ctx.createLinearGradient(noseOrigin, 6, 380, 26);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.62)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(noseOrigin - 2, 6);
    ctx.lineTo(390, -34);
    ctx.lineTo(390, 66);
    ctx.closePath();
    ctx.fill();
  }

  // Articulated Landing Gear
  if (gearAnim > 0.05) {
    const g = gearAnim;
    const noseX = isConcorde ? 68 : 62;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(noseX, fuseH - 2);
    ctx.lineTo(noseX + 2, fuseH - 2 + 12 * g);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(noseX + 2, fuseH - 1 + 12 * g, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(noseX + 2, fuseH - 1 + 12 * g, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Main gear bogie
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-4, fuseH - 2);
    ctx.lineTo(-4, fuseH - 2 + 12 * g);
    ctx.stroke();

    const wheels = isDouble || isDc10 ? [-13, -5, 3] : [-8, 0];
    ctx.fillStyle = '#334155';
    ctx.fillRect(wheels[0], fuseH + 8 * g, wheels[wheels.length - 1] - wheels[0], 3);
    for (const wx of wheels) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, fuseH + 11 * g, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(wx, fuseH + 11 * g, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Horizontal tailplane (Concorde has tailless delta wing!)
  if (!isConcorde) {
    ctx.fillStyle = '#64748b';
    if (isFalcon) {
      ctx.fillRect(-88, -28, 34, 4);
    } else {
      ctx.beginPath();
      ctx.moveTo(-64, -2);
      ctx.lineTo(-82, -5);
      ctx.lineTo(-74, 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Vertical Tail Fin with Rudder Accent & Emblem
  const tailGrad = ctx.createLinearGradient(-84, -30, -48, 2);
  tailGrad.addColorStop(0, tailDark);
  tailGrad.addColorStop(1, tailLight);
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-42, -fuseH + 4);
  ctx.lineTo(-68, -fuseH - 22);
  ctx.lineTo(-85, -fuseH - 22);
  ctx.lineTo(-68, -fuseH + 6);
  ctx.closePath();
  ctx.fill();

  if (isConcorde) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-75, -fuseH - 14, 16, 3);
  } else {
    ctx.fillStyle = '#f5b922';
    ctx.beginPath();
    ctx.arc(-67, -fuseH - 11, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // DC-10 Signature #2 Tail-Mounted Engine Pod integrated into vertical fin base
  if (isDc10) {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-78, -fuseH - 13, 32, 10.5, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-48, -fuseH - 12, 3, 8.5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-82, -fuseH - 10.5, 4, 5.5);
  }

  // Sculpted Aerodynamic Fuselage
  const bodyGrad = ctx.createLinearGradient(0, -fuseH, 0, fuseH);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.55, '#f1f5f9');
  bodyGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  if (isConcorde) {
    // Needle supersonic fuselage & droop snoot
    ctx.moveTo(-78, -1);
    ctx.quadraticCurveTo(-56, -fuseH, -28, -fuseH);
    ctx.lineTo(54, -fuseH);
    ctx.lineTo(106, 3);
    ctx.lineTo(66, fuseH);
    ctx.lineTo(-42, fuseH);
    ctx.quadraticCurveTo(-66, fuseH, -78, -1);
  } else if (isB747) {
    // Boeing 747 Queen of the Skies: iconic forward upper-deck goose hump
    ctx.moveTo(-74, -2);
    ctx.quadraticCurveTo(-56, -12.5, -28, -12.5);
    ctx.lineTo(18, -12.5);
    ctx.quadraticCurveTo(28, -fuseH, 42, -fuseH);
    ctx.lineTo(60, -fuseH);
    ctx.quadraticCurveTo(78, -fuseH, 86, 1);
    ctx.quadraticCurveTo(86, fuseH, 56, fuseH);
    ctx.lineTo(-42, fuseH);
    ctx.quadraticCurveTo(-64, fuseH, -74, -2);
  } else {
    ctx.moveTo(-74, -2);
    ctx.quadraticCurveTo(-56, -fuseH, -30, -fuseH);
    if (isDouble) {
      ctx.lineTo(48, -fuseH);
      ctx.quadraticCurveTo(72, -fuseH, 82, -2);
    } else {
      ctx.lineTo(54, -fuseH);
      ctx.quadraticCurveTo(76, -fuseH + 2, 85, 2);
    }
    ctx.quadraticCurveTo(86, fuseH, 56, fuseH);
    ctx.lineTo(-42, fuseH);
    ctx.quadraticCurveTo(-64, fuseH, -74, -2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Livery Cheatline
  ctx.fillStyle = tailDark;
  ctx.fillRect(-52, fuseH - 6.5, isConcorde ? 124 : 118, 2.8);
  ctx.fillStyle = isDc10 ? '#dc2626' : '#f5b922';
  ctx.fillRect(-50, fuseH - 3.6, isConcorde ? 118 : 114, 1.5);

  // Cabin Doors
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1;
  ctx.strokeRect(46, -2, 6, 11);
  ctx.strokeRect(-42, -2, 6, 11);

  // Cockpit Windshield (with A350 black mask / Concorde sleek visor)
  if (isA350) {
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(57, -fuseH + 3.5);
    ctx.lineTo(78, -fuseH + 10.5);
    ctx.lineTo(60, -fuseH + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.beginPath();
    ctx.moveTo(60, -fuseH + 5);
    ctx.lineTo(72, -fuseH + 9.5);
    ctx.lineTo(61, -fuseH + 10);
    ctx.closePath();
    ctx.fill();
  } else {
    const wsX = isConcorde ? 62 : 60;
    const wsW = isConcorde ? 22 : 15;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(wsX, -fuseH + 4);
    ctx.lineTo(wsX + wsW, -fuseH + 9.5);
    ctx.lineTo(wsX, -fuseH + 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.beginPath();
    ctx.moveTo(wsX + 2, -fuseH + 5);
    ctx.lineTo(wsX + wsW - 5, -fuseH + 8.5);
    ctx.lineTo(wsX + 2, -fuseH + 8.5);
    ctx.closePath();
    ctx.fill();
  }

  // Passenger Windows (warmly lit at night!)
  const winColor = theme === 'night' ? '#fde68a' : '#1e293b';
  ctx.fillStyle = winColor;
  if (isFalcon) {
    for (let wx = -28; wx <= 38; wx += 11) {
      ctx.beginPath();
      ctx.ellipse(wx, -1, 2.3, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let wx = -33; wx <= 41; wx += 7.5) {
      ctx.beginPath();
      ctx.roundRect(wx, isB747 ? 1 : -1.5, 3.8, 4.4, 1.2);
      ctx.fill();
      if (isDouble && (!isB747 || wx >= 28)) {
        ctx.beginPath();
        ctx.roundRect(wx, -9.5, 3.8, 4.4, 1.2);
        ctx.fill();
      }
    }
  }

  // Main Wing (Unique silhouette per model: Concorde Ogival Delta, Seagull High-Wing, B737 Split Scimitar, A320 Sharklet, A350 Scimitar, etc.)
  const wingGrad = ctx.createLinearGradient(-25, 2, 16, 16);
  wingGrad.addColorStop(0, '#cbd5e1');
  wingGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = wingGrad;
  if (isConcorde) {
    ctx.beginPath();
    ctx.moveTo(-46, 4);
    ctx.quadraticCurveTo(-8, 3.5, 28, 5.5);
    ctx.lineTo(-10, 15.5);
    ctx.lineTo(-56, 13.5);
    ctx.closePath();
    ctx.fill();
  } else if (isProp) {
    // High shoulder-mounted commuter wing + diagonal support strut
    ctx.beginPath();
    ctx.moveTo(-18, -fuseH - 1);
    ctx.lineTo(22, -fuseH - 1);
    ctx.lineTo(14, -fuseH + 5);
    ctx.lineTo(-22, -fuseH + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -fuseH + 5);
    ctx.lineTo(-3, fuseH - 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(24, 4);
    ctx.lineTo(8, 13.5);
    ctx.lineTo(-28, 13.5);
    ctx.closePath();
    ctx.fill();

    // Distinct Wingtip / Winglet Signature!
    if (isB737) {
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-27, 13); ctx.lineTo(-33, 5);
      ctx.moveTo(-27, 13); ctx.lineTo(-31, 19);
      ctx.stroke();
    } else if (isA320) {
      ctx.strokeStyle = '#4f46e5';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-27, 13); ctx.lineTo(-33, 2);
      ctx.stroke();
    } else if (isA350) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-27, 13); ctx.quadraticCurveTo(-34, 9, -32, 2);
      ctx.stroke();
    } else if (isPegasus) {
      ctx.strokeStyle = '#6d28d9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-27, 13); ctx.lineTo(-35, 9);
      ctx.stroke();
    }
  }

  if (flapsOn) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(isConcorde ? -50 : -27, isProp ? -fuseH + 5 : 13);
    ctx.lineTo(-7, isProp ? -fuseH + 5 : 13);
    ctx.lineTo(-14, isProp ? -fuseH + 10 : 19);
    ctx.lineTo(isConcorde ? -54 : -33, isProp ? -fuseH + 9 : 17);
    ctx.closePath();
    ctx.fill();
  }

  if (spoilers > 5) {
    ctx.fillStyle = '#38bdf8';
    ctx.save();
    ctx.translate(-10, isProp ? -fuseH : 4);
    ctx.rotate((-spoilers / 100) * 0.85);
    ctx.fillRect(-16, -3.5, 17, 3);
    ctx.restore();
  }

  // Propulsion Pod(s)
  if (isFalcon) {
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-60, -fuseH - 4, 24, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-38, -fuseH - 3, 3, 6);
  } else if (isConcorde) {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-36, 12, 34, 7.5, 2);
    ctx.fill();
    ctx.stroke();
    if (thrust > 65 && phase === 'flight') {
      const flicker = 0.85 + Math.sin(performance.now() * 0.04) * 0.18;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-49 * flicker, 15.8, 16 * flicker, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-44, 15.8, 9, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isProp) {
    // High-wing turboprop pod & twin-blade propeller blur disc
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-4, -fuseH - 3, 24, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(18, -fuseH - 2, 3, 7);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(22, -fuseH - 12);
    ctx.lineTo(22, -fuseH + 14);
    ctx.stroke();
  } else {
    const drawPod = (px, py, scalePod = 1) => {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(px + 2, py - 3, 10 * scalePod, 6);
      const engGrad = ctx.createLinearGradient(0, py, 0, py + 11 * scalePod);
      engGrad.addColorStop(0, '#f8fafc');
      engGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = engGrad;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.1;
      const wPod = (isA320 ? 29 : 26) * scalePod;
      const hPod = (isA320 ? 12 : isB737 ? 9.5 : 10.5) * scalePod;
      ctx.beginPath();
      ctx.roundRect(px - 6, py, wPod, hPod, isB737 ? 2.2 : 4.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isA320 ? '#4f46e5' : '#e2e8f0';
      ctx.fillRect(px + wPod - 9, py + 0.6, 2.8, hPod - 1.2);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(px - 6, py + 2);
      ctx.lineTo(px - 11, py + hPod * 0.5);
      ctx.lineTo(px - 6, py + hPod - 2);
      ctx.closePath();
      ctx.fill();
      if (thrust > 65 && phase === 'flight') {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.32)';
        ctx.beginPath();
        ctx.ellipse(px - 17, py + hPod * 0.5, 8, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawPod(-2, 10, isA350 ? 1.12 : 1);
    if (isB747 || isDouble) {
      drawPod(-18, 9, 0.85);
    }
  }

  // Blinking navigation beacon & strobe
  const blink = Math.floor(performance.now() / 650) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -fuseH - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(isConcorde ? -78 : -74, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlightPlane(ctx, x, y, sim, theme) {
  ctx.save();
  ctx.translate(x, y);
  const scale = sim.model.lengthScale * 1.06;
  const faceCos = Math.cos(sim.turnAngle || 0);
  const turnScaleX = Math.abs(faceCos) < 0.08 ? (faceCos >= 0 ? 0.08 : -0.08) : faceCos;
  ctx.scale(turnScaleX * scale, scale);
  ctx.rotate((-sim.pitch * Math.PI) / 180);
  drawAircraftGeometry(ctx, sim.model, {
    gearAnim: sim.gearAnim,
    flapsOn: sim.flapsOn,
    spoilers: sim.spoilers,
    thrust: sim.thrust,
    lightsOn: sim.lightsOn,
    phase: sim.phase,
    theme
  });
  ctx.restore();
}

function drawCrashFire(ctx, x, y, sim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-55, -12, 110, 14);
  for (const p of sim.fireParticles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.life > 0.4 ? `rgba(255, 135, 20, ${a * 0.75})` : `rgba(239, 68, 68, ${a * 0.65})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderAirspeedDial(sim, canvas) {
  const w = 110, h = 110;
  const ctx = ensureHiDPI(canvas, w, h);
  const cx = w / 2, cy = h / 2, r = w * 0.44;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();

  const isSupersonic = (sim.model?.maxSpeed || 500) > 520;
  const maxDial = isSupersonic ? 1000 : 500;
  const startA = Math.PI * 0.75;
  const totalSpan = Math.PI * 1.5;
  const valToAngle = (kt) => startA + Math.min(1, Math.max(0, kt) / maxDial) * totalSpan;

  ctx.lineWidth = 6;
  const warnStart = isSupersonic ? 860 : 380;
  const redStart = isSupersonic ? 930 : 440;
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, valToAngle(80), valToAngle(warnStart)); ctx.stroke();
  ctx.strokeStyle = '#f59e0b';
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, valToAngle(warnStart), valToAngle(redStart)); ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, valToAngle(redStart), valToAngle(maxDial)); ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ticks = isSupersonic ? [200, 400, 600, 800] : [100, 200, 300, 400];
  ticks.forEach(kt => {
    const a = valToAngle(kt);
    ctx.fillText(String(kt), cx + Math.cos(a) * (r - 17), cy + Math.sin(a) * (r - 17));
  });

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`${Math.round(sim.airspeed)} 节`, cx, cy + 15);
  if (isSupersonic) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 8.5px sans-serif';
    ctx.fillText(`M ${(sim.airspeed / 450).toFixed(2)}`, cx, cy + 26);
  }

  const na = valToAngle(sim.airspeed);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

function renderAttitudeDial(sim, canvas) {
  const w = 110, h = 110;
  const ctx = ensureHiDPI(canvas, w, h);
  const cx = w / 2, cy = h / 2, r = w * 0.44;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();

  const pitchPx = sim.pitch * 1.4;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, w, cy + pitchPx);
  ctx.fillStyle = '#7c4d2b';
  ctx.fillRect(0, cy + pitchPx, w, h);

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, cy + pitchPx); ctx.lineTo(w, cy + pitchPx); ctx.stroke();

  [-20, -10, 10, 20].forEach(deg => {
    const y = cy + pitchPx - deg * 1.4;
    ctx.beginPath(); ctx.moveTo(cx - 12, y); ctx.lineTo(cx + 12, y); ctx.stroke();
  });
  ctx.restore();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 7, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx + 20, cy);
  ctx.stroke();
}

function renderRadar(sim, canvas) {
  const w = 210, h = 58;
  const ctx = ensureHiDPI(canvas, w, h);
  ctx.fillStyle = '#0c2334';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 35; x < w; x += 35) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

  const signedRem = getSignedRemainingKm(sim);
  const depEndKm = (sim.origin?.runwayKm || 10) - 0.8;
  const arrSpanKm = (sim.dest?.runwayKm || 10) - 1.0;
  if (!sim.hasTakenOff && sim.traveledKm < depEndKm + 1) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    const barW = Math.max(20, (depEndKm - sim.traveledKm) * 14);
    ctx.fillRect(18, h - 16, Math.min(w - 30, barW), 14);
  } else if (signedRem > -2 && signedRem < 28) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
    const barLeft = Math.max(8, 24 + ((signedRem - arrSpanKm) / 30) * (w - 36));
    const barRight = Math.min(w - 8, 24 + ((signedRem + 1.0) / 30) * (w - 36));
    if (barRight > barLeft) {
      ctx.fillRect(barLeft, h - 16, Math.max(16, barRight - barLeft), 14);
    }
  }

  const posFromOrigin = sim.traveledKm;
  for (const st of sim.storms) {
    const ahead = sim.headingReversed ? posFromOrigin - st.atDistFromOrigin : st.atDistFromOrigin - posFromOrigin;
    if (ahead > -10 && ahead < 90) {
      const sx = 24 + (ahead / 90) * (w - 36);
      ctx.fillStyle = st.severity === 'thunderstorm' ? 'rgba(239, 68, 68, 0.85)' : 'rgba(245, 158, 11, 0.75)';
      ctx.beginPath();
      ctx.ellipse(sx, h * 0.45, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(sim.headingReversed ? '◀✈' : '✈', 6, h * 0.56);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('雷达', w - 28, 12);

  ctx.fillStyle = signedRem < 0 ? '#fbbf24' : '#e2e8f0';
  ctx.font = '10px sans-serif';
  const dirTag = sim.headingReversed ? ' (反向)' : '';
  const radarLabel = !sim.hasTakenOff
    ? `跑道 ${Math.max(0, depEndKm - sim.traveledKm).toFixed(1)} 公里`
    : signedRem < 0
    ? `已飞越 +${Math.abs(signedRem).toFixed(1)} 公里${dirTag}`
    : `距终点 ${Math.round(signedRem)} 公里${dirTag}`;
  ctx.fillText(radarLabel, 28, 12);
}

// Sharp Retina HiDPI Cabin Cross-Section View
function renderCabin(sim, canvas) {
  const w = 420, h = 84;
  const ctx = ensureHiDPI(canvas, w, h);
  ctx.clearRect(0, 0, w, h);

  // Cabin ceiling & bulkhead background
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, '#f8fafc');
  wallGrad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  const decks = sim.model.decks;
  const cols = decks === 2 ? 22 : 10;
  const seatStartX = 48;
  const seatSpan = 285;
  const step = seatSpan / cols;
  const fillRatio = sim.passengers / sim.model.seats;
  const occupiedCount = Math.round(cols * decks * fillRatio);

  // Overhead luggage bins with handles & latches
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(42, 3, seatSpan + 10, 14);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(42, 16, seatSpan + 10, 1.5);
  const bagColors = ['#ef4444', '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];
  for (let i = 0; i < 16; i++) {
    const bx = 46 + i * 18;
    ctx.fillStyle = bagColors[i % bagColors.length];
    ctx.beginPath();
    ctx.roundRect(bx, 5.5, 13, 8.5, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(bx + 3, 4.5, 7, 1.5);
  }

  // Lavatory on left
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.roundRect(4, 18, 35, h - 22, 4);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1;
  ctx.strokeRect(7, 21, 29, h - 28);
  ctx.fillStyle = sim.seatbeltOn ? '#ef4444' : '#16a34a';
  ctx.beginPath();
  ctx.roundRect(9, 23, 25, 10, 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('卫生间', 21.5, 30.5);
  ctx.textAlign = 'left';

  // Cabin windows along fuselage
  const winSky =
    sim.timeOfDay === 'night'
      ? '#0f172a'
      : sim.timeOfDay === 'dawn' || sim.timeOfDay === 'dusk'
      ? '#f59e0b'
      : '#38bdf8';
  for (let d = 0; d < decks; d++) {
    const wy = decks === 2 ? (d === 0 ? 24 : 54) : 42;
    for (let wx = 50; wx < 330; wx += 18) {
      ctx.fillStyle = winSky;
      ctx.beginPath();
      ctx.roundRect(wx, wy, 7, 10, 3);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Seats & Passengers
  let drawnPax = 0;
  for (let d = 0; d < decks; d++) {
    const baseY = decks === 2 ? (d === 0 ? 44 : 74) : 64;
    // Deck floor & aisle stripe
    ctx.fillStyle = '#475569';
    ctx.fillRect(42, baseY + 4, seatSpan + 16, 3);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(42, baseY + 4, seatSpan + 16, 0.8);

    for (let c = 0; c < cols; c++) {
      const sx = seatStartX + c * step;
      // Plush seat + white headrest
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.roundRect(sx, baseY - 11, 7, 15, [2, 2, 0, 0]);
      ctx.fill();
      ctx.fillRect(sx, baseY - 2, 10.5, 5.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx + 1, baseY - 10.5, 5, 2.5);

      if (drawnPax < occupiedCount) {
        drawnPax++;
        const bounce = !sim.seatbeltOn && sim.inTurbulence ? Math.sin(performance.now() * 0.02 + c) * 2.6 : 0;
        const shirt = ['#3b82f6', '#ec4899', '#f97316', '#6366f1'][c % 4];
        // Torso
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.roundRect(sx + 3.5, baseY - 8.5 + bounce, 6, 8.5, 2);
        ctx.fill();
        // Seatbelt indicator strap
        if (sim.seatbeltOn) {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(sx + 3.5, baseY - 3.5 + bounce, 6, 1.3);
        }
        // Head + hair
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.arc(sx + 6.5, baseY - 11.5 + bounce, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c % 2 === 0 ? '#1e293b' : '#78350f';
        ctx.beginPath();
        ctx.arc(sx + 6.5, baseY - 12.6 + bounce, 2.8, Math.PI, 0);
        ctx.fill();

        if (sim.mealState === 'done') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 8.5, baseY - 4, 4.5, 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sx + 11, baseY - 5.5, 1.5, 1.5);
        }
      }
    }
  }

  // Flight attendant (and meal cart when serving)
  const attX = 46 + sim.attendantX * seatSpan;
  const attY = decks === 2 ? 74 : 64;
  if (sim.mealState === 'serving') {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(attX + 8, attY - 11, 12, 13);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(attX + 10, attY + 3, 1.8, 0, Math.PI * 2);
    ctx.arc(attX + 18, attY + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.roundRect(attX, attY - 18, 6.5, 20, 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(attX + 1, attY - 16, 4.5, 1.5);
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(attX + 3.2, attY - 21, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Detailed Cockpit on right
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(344, 14, 72, h - 18, [4, 8, 8, 4]);
  ctx.fill();
  // Cockpit window
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(376, 20);
  ctx.lineTo(410, 41);
  ctx.lineTo(376, 41);
  ctx.closePath();
  ctx.fill();
  // Glowing PFD avionics panel
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(382, 46, 26, 18);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(385, 49, 8, 7);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(396, 49, 8, 7);
  // Pilots
  [356, 370].forEach(px => {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(px, 47, 7.5, 13, 2);
    ctx.fill();
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(px + 3.7, 43, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(px + 1, 39.5, 5.5, 2);
  });
}

export function renderWorkshopCanvas(plane, model, repairAnim, canvas) {
  const dpr = Math.max(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 900;
  const h = canvas.clientHeight || 500;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Hangar backdrop gradient + overhead wall ribs
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#162230');
  bg.addColorStop(0.72, '#223347');
  bg.addColorStop(1, '#121b26');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const floorY = h * 0.72;
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 2;
  for (let gx = 40; gx < w; gx += 90) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, floorY);
    ctx.stroke();
  }

  ctx.fillStyle = '#141e29';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, floorY - 3, w, 4);

  // Soft shadow under aircraft
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, floorY + 2, 165, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Draw detailed aircraft in center
  ctx.save();
  ctx.translate(w * 0.5, floorY - (model.decks === 2 ? 58 : 44));
  const s = model.decks === 2 ? 2.05 : 1.75;
  ctx.scale(s, s);
  drawAircraftGeometry(ctx, model, {
    gearAnim: 1,
    flapsOn: false,
    spoilers: 0,
    thrust: 0,
    lightsOn: false,
    phase: 'ready',
    theme: 'coast'
  });
  ctx.restore();

  // Fault wrench markers
  if (plane.faults.length > 0) {
    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;
    plane.faults.forEach((f, idx) => {
      const fx = w * 0.5 + (idx === 0 ? -20 : 60);
      const fy = floorY - 56;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔧', 0, 1);
      ctx.restore();
    });
  }

  // Mechanic character
  if (repairAnim.active) {
    const mx = repairAnim.x * w;
    const my = floorY - 2;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(mx - 8, my - 46, 16, 30);
    ctx.fillStyle = '#334155';
    ctx.fillRect(mx - 7, my - 16, 6, 16);
    ctx.fillRect(mx + 1, my - 16, 6, 16);
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath(); ctx.arc(mx, my - 54, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(mx - 9, my - 62, 18, 5);

    if (repairAnim.working) {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(mx + 12 + (Math.random() - 0.5) * 26, my - 38 + (Math.random() - 0.5) * 26, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
