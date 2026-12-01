// High-DPI Canvas Renderers: Dynamic Sky/Terrain/Weather Progression, Biome-Specific Airports, Detailed Aircraft & HiDPI HUD

import { getRemainingKm, getRouteEnvironment, getSignedRemainingKm } from './physics.js?v=20261201a';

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

  if (setting !== 'auto') {
    const fixedBiomeMap = {
      dawn: activeCity.biome,
      coast: '海岸',
      sunset: activeCity.biome,
      night: activeCity.biome,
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

  // Dynamic Auto Mode: blends both time-of-day (dawn->day->dusk->night) AND en-route terrain biomes!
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

  const bA = BIOME_PALETTES[env.biomeA] || BIOME_PALETTES['海岸'];
  const bB = BIOME_PALETTES[env.biomeB] || bA;
  const bt = env.biomeBlend || 0;
  const dominantBiome = bt >= 0.5 ? env.biomeB : env.biomeA;

  return {
    themeKey: nightWeight > 0.65 ? 'night' : env.currentTimeOfDay,
    dominantBiome,
    skyTop,
    skyBot,
    sunY,
    nightWeight,
    lit: nightWeight > 0.24,
    farHill: tintNight(lerpHex(bA.farHill, bB.farHill, bt).match(/\d+/g).map(Number), shade),
    nearHill: tintNight(lerpHex(bA.nearHill, bB.nearHill, bt).match(/\d+/g).map(Number), shade),
    ground: tintNight(lerpHex(bA.ground, bB.ground, bt).match(/\d+/g).map(Number), shade),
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
  const activeCity =
    remKm < sim.totalDistKm * 0.5
      ? sim.headingReversed ? sim.origin : sim.dest
      : sim.headingReversed ? sim.dest : sim.origin;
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

  // Stars at high altitude, dawn, dusk, or night
  if (altNorm > 0.26 || pal.nightWeight > 0.18) {
    const starAlpha = Math.min(0.92, Math.max(pal.nightWeight, (altNorm - 0.26) * 1.2));
    for (let i = 0; i < 75; i++) {
      const twinkle = 0.65 + 0.35 * Math.sin(performance.now() * 0.003 + i);
      ctx.fillStyle = `rgba(255,255,255,${starAlpha * twinkle})`;
      const sx = ((i * 173 + sim.xWorldPx * 0.015) % w + w) % w;
      const sy = (i * 97) % (h * 0.7);
      const r = i % 4 === 0 ? 1.8 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Smooth ground & camera Y tracking (relative to local terrain/airport elevation!)
  const isDouble = sim.model.decks === 2;
  const isFalcon = sim.model.id === 'falcon8';
  const isConcorde = sim.model.id === 'concorde';
  const fuseH = isDouble ? 17 : isFalcon || isConcorde ? 9.5 : 12.5;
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
  // High-altitude horizon cloud sea
  if (sim.altitude >= 2400) {
    const puffY = h * 0.72 + Math.min(140, (sim.altitude - 3200) * 0.03);
    const offset = (sim.xWorldPx * 0.22) % 180;
    ctx.fillStyle = sim.inStorm ? 'rgba(51, 65, 85, 0.9)' : pal.cloudBot;
    for (let x = -180; x < w + 200; x += 120) {
      const px = x - offset;
      ctx.beginPath();
      ctx.arc(px, puffY + 42, 82, 0, Math.PI * 2);
      ctx.arc(px + 60, puffY + 26, 68, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = sim.inStorm ? 'rgba(65, 80, 102, 0.92)' : pal.cloudTop;
    for (let x = -180; x < w + 200; x += 120) {
      const px = x - offset;
      ctx.beginPath();
      ctx.arc(px, puffY + 34, 72, 0, Math.PI * 2);
      ctx.arc(px + 58, puffY + 20, 58, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(0, puffY + 38, w, h - puffY);
  }

  // Mid-air volumetric clouds
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 270 - sim.xWorldPx * (0.26 + (i % 3) * 0.09)) % (w + 340) + w + 340) % (w + 340) - 170;
    const cy = h * 0.20 + ((i * 89) % (h * 0.44)) + (sim.altitude - 3000) * 0.045;
    if (cy > -90 && cy < h + 90) {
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
}

function drawTerrainAndRunway(ctx, w, h, groundY, sim, city, pal, env) {
  const biome = pal.dominantBiome || city.biome;
  const theme = pal.themeKey;
  const scrollFar = (sim.xWorldPx * 0.14) % 560;
  const scrollMed = (sim.xWorldPx * 0.34) % 440;

  if (biome === '海洋') {
    // Open ocean waves when flying across sea straits
    ctx.fillStyle = pal.farHill;
    ctx.fillRect(0, groundY - 6, w, 12);
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundY - 2, w, h - groundY + 4);
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 2;
    const waveScroll = (sim.xWorldPx * 0.65) % 90;
    for (let y = groundY + 6; y < groundY + 48; y += 14) {
      for (let x = -90; x < w + 90; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x - waveScroll, y);
        ctx.quadraticCurveTo(x - waveScroll + 22, y - 4, x - waveScroll + 45, y);
        ctx.stroke();
      }
    }
  } else {
    // Layer 1: Distant mountains, red sandstone canyons, or rolling hills
    ctx.fillStyle = pal.farHill;
    if (biome === '雪山' || theme === 'snow') {
      for (let x = -560; x <= w + 560; x += 180) {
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
      // Stepped flat-topped sandstone canyon mesas
      for (let x = -560; x <= w + 560; x += 240) {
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
      for (let x = -560; x <= w + 560; x += 280) {
        ctx.quadraticCurveTo(x - scrollFar + 140, groundY - 150, x - scrollFar + 280, groundY);
      }
      ctx.lineTo(w, groundY + 40);
      ctx.lineTo(0, groundY + 40);
      ctx.fill();
    }

    // Distant urban skyscrapers (always in 都市, or dusk/night cities)
    if (biome === '都市' || pal.lit) {
      const cityScroll = (sim.xWorldPx * 0.22) % 480;
      for (let x = -480; x < w + 480; x += 48) {
        const bx = x - cityScroll;
        const bh = (biome === '都市' ? 58 : 36) + ((Math.abs(x) * 37) % 72);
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

    // Layer 2: Closer rolling hills / sand dunes
    ctx.fillStyle = pal.nearHill;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = -440; x <= w + 440; x += 220) {
      ctx.quadraticCurveTo(x - scrollMed + 110, groundY - 92, x - scrollMed + 220, groundY);
    }
    ctx.lineTo(w, groundY + 40);
    ctx.lineTo(0, groundY + 40);
    ctx.fill();

    // Biome-specific trees
    const treeScroll = (sim.xWorldPx * 0.68) % 260;
    for (let x = -260; x < w + 260; x += 260) {
      const tx = x - treeScroll + 80;
      if (biome === '海岸' || biome === '岛屿' || (biome === '沙漠' && x % 520 === 0)) {
        drawPalmTree(ctx, tx, groundY);
      } else if (biome === '雪山' || biome === '森林') {
        drawPineTree(ctx, tx, groundY, biome === '雪山');
      }
    }

    // Natural open ground baseline (so runway does NOT extend infinitely across the world!)
    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, groundY - 2, w, h - groundY + 4);

    // Subtle natural terrain texture bands scrolling with ground speed
    const texScroll = (sim.xWorldPx * 1.0) % 140;
    ctx.fillStyle = biome === '雪山'
      ? 'rgba(203, 213, 225, 0.45)'
      : biome === '沙漠' || biome === '峡谷'
      ? 'rgba(180, 120, 56, 0.24)'
      : 'rgba(60, 110, 62, 0.16)';
    for (let x = -140; x < w + 140; x += 140) {
      ctx.fillRect(x - texScroll, groundY + 6, 56, 4);
      ctx.fillRect(x - texScroll + 75, groundY + 22, 34, 3);
    }
  }

  // Fixed 1D World Airports: origin sits at [-0.8 .. 9.2 km], dest sits at [totalDistKm - 9.0 .. totalDistKm + 1.0 km]
  const RW_PX_PER_KM = 220;
  const planeX = w * 0.42;
  const signedRem = getSignedRemainingKm(sim);
  const lit = pal.lit;

  const depStartX = planeX + (-0.8 - sim.traveledKm) * RW_PX_PER_KM;
  const depEndX = planeX + (9.2 - sim.traveledKm) * RW_PX_PER_KM;
  if (depEndX > -280 && depStartX < w + 280) {
    drawPlateauFoundation(ctx, depStartX, depEndX, groundY, sim.origin.elevationFt || 0, sim.origin.biome);
    drawAirportComplex(ctx, depStartX + 275, groundY, lit, theme, sim.origin.name, sim.origin.biome, sim.origin.elevationFt || 0);
    drawFiniteRunway(ctx, depStartX, depEndX, groundY, sim, theme, false);
  }

  const arrStartX = planeX + (signedRem - 9.0) * RW_PX_PER_KM;
  const arrEndX = planeX + (signedRem + 1.0) * RW_PX_PER_KM;
  if (arrEndX > -280 && arrStartX < w + 280) {
    drawPlateauFoundation(ctx, arrStartX, arrEndX, groundY, sim.dest.elevationFt || 0, sim.dest.biome);
    drawAirportComplex(ctx, arrStartX + 980, groundY, lit, theme, sim.dest.name, sim.dest.biome, sim.dest.elevationFt || 0);
    drawFiniteRunway(ctx, arrStartX, arrEndX, groundY, sim, theme, true);
  }
}

function drawPlateauFoundation(ctx, rwStartX, rwEndX, groundY, elevFt, biome) {
  const visLeft = Math.max(-40, rwStartX);
  const visRight = Math.min(ctx.canvas.width + 40, rwEndX);
  if (visRight <= visLeft) return;

  if (elevFt >= 250) {
    // High-altitude cliff / plateau terrace retaining wall under runway
    const wallH = Math.min(64, 18 + elevFt * 0.02);
    ctx.fillStyle = biome === '峡谷' ? '#7c2d12' : biome === '雪山' ? '#475569' : '#57534e';
    ctx.fillRect(visLeft - 14, groundY + 34, visRight - visLeft + 28, wallH);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    for (let px = Math.floor(visLeft / 85) * 85; px < visRight; px += 85) {
      ctx.fillRect(px, groundY + 38, 14, wallH - 4);
    }
  } else if (biome === '岛屿' || biome === '海岸') {
    // Coastal seawall breakwater rim
    ctx.fillStyle = '#64748b';
    ctx.fillRect(visLeft - 10, groundY + 38, visRight - visLeft + 20, 8);
  }
}

function drawFiniteRunway(ctx, rwStartX, rwEndX, groundY, sim, theme, isArrival) {
  const rwWidth = rwEndX - rwStartX;
  const visLeft = Math.max(-40, rwStartX);
  const visRight = Math.min(ctx.canvas.width + 40, rwEndX);
  if (visRight <= visLeft) return;

  // Approach Lighting System (ALS) strobing rabbit lights ahead of landing threshold
  if (isArrival && rwStartX > -280) {
    const pulse = Math.floor(performance.now() / 130) % 6;
    for (let i = 0; i < 6; i++) {
      const ax = rwStartX - 24 - i * 32;
      ctx.fillStyle = i === pulse ? '#ffffff' : 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.arc(ax, groundY + 14, i === pulse ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Concrete apron shoulders & finite asphalt deck
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(visLeft, groundY - 4, visRight - visLeft, 44);
  ctx.fillStyle = theme === 'snow' ? '#475569' : '#262b33';
  ctx.fillRect(visLeft, groundY - 1, visRight - visLeft, 36);

  // Edge yellow shoulder stripes (bounded cleanly inside runway)
  ctx.fillStyle = '#eab308';
  ctx.fillRect(visLeft, groundY + 1, visRight - visLeft, 2);
  ctx.fillRect(visLeft, groundY + 31, visRight - visLeft, 2);

  // Blast-pad yellow chevrons at start & end of 10 km runway
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.4;
  [rwStartX + 8, rwEndX - 46].forEach((bx, endIdx) => {
    if (bx + 44 < visLeft || bx > visRight) return;
    for (let cx = 0; cx < 34; cx += 11) {
      ctx.beginPath();
      if (endIdx === 0) {
        ctx.moveTo(bx + cx + 10, groundY + 5);
        ctx.lineTo(bx + cx, groundY + 16);
        ctx.lineTo(bx + cx + 10, groundY + 27);
      } else {
        ctx.moveTo(bx + cx, groundY + 5);
        ctx.lineTo(bx + cx + 10, groundY + 16);
        ctx.lineTo(bx + cx, groundY + 27);
      }
      ctx.stroke();
    }
  });

  // Runway threshold piano keys (at both ends)
  ctx.fillStyle = '#f8fafc';
  [rwStartX + 54, rwEndX - 84].forEach(px => {
    if (px + 32 < visLeft || px > visRight) return;
    for (let bar = 0; bar < 4; bar++) {
      ctx.fillRect(px, groundY + 5 + bar * 6.5, 28, 3.6);
    }
  });

  // Runway designation numbers ("09" / "27")
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  if (rwStartX + 104 >= visLeft && rwStartX + 104 <= visRight) {
    ctx.fillText('09', rwStartX + 104, groundY + 20);
  }
  if (rwEndX - 104 >= visLeft && rwEndX - 104 <= visRight) {
    ctx.fillText('27', rwEndX - 104, groundY + 20);
  }
  ctx.textAlign = 'left';

  // Touchdown zone aiming blocks
  [rwStartX + 210, rwEndX - 246].forEach(tx => {
    if (tx + 36 < visLeft || tx > visRight) return;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(tx, groundY + 6, 36, 4.5);
    ctx.fillRect(tx, groundY + 22, 36, 4.5);
  });

  // Centerline dashes anchored strictly inside [rwStartX + 125 .. rwEndX - 125]
  const dashStart = Math.max(rwStartX + 125, Math.floor((visLeft - rwStartX) / 72) * 72 + rwStartX);
  const dashEnd = Math.min(rwEndX - 125, visRight);
  ctx.fillStyle = '#f8fafc';
  for (let x = dashStart; x < dashEnd; x += 72) {
    ctx.fillRect(x, groundY + 14.5, 38, 4);
  }

  // Edge lights bounded strictly to runway length
  const lightStart = Math.max(rwStartX + 50, Math.floor((visLeft - rwStartX) / 110) * 110 + rwStartX);
  for (let lx = lightStart; lx <= Math.min(rwEndX - 50, visRight); lx += 110) {
    ctx.fillStyle = sim.wetRunway ? '#7dd3fc' : '#fef08a';
    ctx.beginPath();
    ctx.arc(lx, groundY + 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (theme === 'night') {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.beginPath();
      ctx.arc(lx, groundY + 2, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Green threshold lights (start) & Red end-of-runway stop lights (end)
  if (rwStartX + 48 >= visLeft && rwStartX + 48 <= visRight) {
    ctx.fillStyle = '#22c55e';
    for (let ly = groundY + 4; ly <= groundY + 28; ly += 8) {
      ctx.beginPath(); ctx.arc(rwStartX + 48, ly, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (rwEndX - 48 >= visLeft && rwEndX - 48 <= visRight) {
    ctx.fillStyle = '#ef4444';
    for (let ly = groundY + 4; ly <= groundY + 28; ly += 8) {
      ctx.beginPath(); ctx.arc(rwEndX - 48, ly, 2.8, 0, Math.PI * 2); ctx.fill();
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

function drawAirportComplex(ctx, anchorX, groundY, lit, theme, cityName = '', biome = '海岸', elevFt = 0) {
  ctx.save();
  const isSnow = biome === '雪山';
  const isDesert = biome === '沙漠' || biome === '峡谷';
  const isUrban = biome === '都市';
  const isCoast = biome === '海岸' || biome === '岛屿';

  // 1. Maintenance Hangar (left of terminal, snow-covered or desert-tinted by biome)
  const hangarX = anchorX - 370;
  ctx.fillStyle = isDesert ? '#c99b72' : isSnow ? '#475569' : '#64748b';
  ctx.fillRect(hangarX, groundY - 56, 118, 56);
  // Arched hangar roof (steep A-frame in snow/forest, arched in coast/urban, flat dome in desert)
  ctx.fillStyle = isDesert ? '#9a6b47' : '#334155';
  ctx.beginPath();
  if (isSnow) {
    ctx.moveTo(hangarX - 8, groundY - 56);
    ctx.lineTo(hangarX + 59, groundY - 84);
    ctx.lineTo(hangarX + 126, groundY - 56);
  } else {
    ctx.moveTo(hangarX - 6, groundY - 56);
    ctx.quadraticCurveTo(hangarX + 59, groundY - 78, hangarX + 124, groundY - 56);
  }
  ctx.closePath();
  ctx.fill();
  if (isSnow) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(hangarX - 8, groundY - 56);
    ctx.lineTo(hangarX + 59, groundY - 84);
    ctx.lineTo(hangarX + 126, groundY - 56);
    ctx.lineTo(hangarX + 114, groundY - 56);
    ctx.lineTo(hangarX + 59, groundY - 78);
    ctx.lineTo(hangarX + 4, groundY - 56);
    ctx.closePath();
    ctx.fill();
  }
  // Steel ribs
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  for (let rx = hangarX + 16; rx < hangarX + 110; rx += 22) {
    ctx.beginPath(); ctx.moveTo(rx, groundY - 56); ctx.lineTo(rx, groundY); ctx.stroke();
  }
  // Open dark hangar bay & warm interior work lights
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(hangarX + 20, groundY - 40, 78, 40);
  if (lit) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.fillRect(hangarX + 22, groundY - 38, 74, 38);
  }
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(hangarX + 18, groundY - 43, 82, 3);

  // 2. Aviation Fuel Farm + Animated Windsock
  const fuelX = anchorX - 242;
  [0, 1].forEach(idx => {
    const ty = groundY - 12 - idx * 14;
    ctx.fillStyle = '#f1f5f9';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(fuelX, ty, 38, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(fuelX + 15, ty + 1, 6, 9);
  });
  // Windsock pole & fluttering sock
  const wsX = fuelX + 46;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(wsX, groundY); ctx.lineTo(wsX, groundY - 46); ctx.stroke();
  const wave = Math.sin(performance.now() * 0.008) * 3;
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(wsX, groundY - 45);
  ctx.lineTo(wsX + 22, groundY - 42 + wave);
  ctx.lineTo(wsX + 22, groundY - 36 + wave);
  ctx.lineTo(wsX, groundY - 37);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(wsX + 7, groundY - 43 + wave * 0.3, 6, 5.5);

  // 3. Grand Biome-Differentiated International Terminal
  const termX = anchorX - 180;
  const termW = isUrban ? 248 : 228;
  // Base concrete / sandstone / timber concourse
  ctx.fillStyle = isDesert ? '#f3d5b5' : isSnow ? '#e2e8f0' : isUrban ? '#cbd5e1' : '#f1f5f9';
  ctx.fillRect(termX, groundY - 64, termW, 64);
  // Lower stone fascia
  ctx.fillStyle = isDesert ? '#b47a4c' : isSnow ? '#64748b' : '#94a3b8';
  ctx.fillRect(termX, groundY - 16, termW, 16);

  if (isSnow) {
    // Steep alpine timber chalet roof with snow drift
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.moveTo(termX - 18, groundY - 64);
    ctx.lineTo(termX + termW * 0.5, groundY - 96);
    ctx.lineTo(termX + termW + 18, groundY - 64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(termX - 18, groundY - 64);
    ctx.lineTo(termX + termW * 0.5, groundY - 96);
    ctx.lineTo(termX + termW + 18, groundY - 64);
    ctx.lineTo(termX + termW + 6, groundY - 62);
    ctx.lineTo(termX + termW * 0.5, groundY - 88);
    ctx.lineTo(termX - 6, groundY - 62);
    ctx.closePath();
    ctx.fill();
  } else if (isDesert) {
    // Sandstone flat roof with cooling domes
    ctx.fillStyle = '#9a6b47';
    ctx.fillRect(termX - 8, groundY - 68, termW + 16, 7);
    ctx.fillStyle = '#e7c6a5';
    [termX + 44, termX + termW - 44].forEach(dx => {
      ctx.beginPath(); ctx.arc(dx, groundY - 68, 18, Math.PI, 0); ctx.fill();
    });
  } else if (isUrban) {
    // Megacity sleek high-rise twin wings + skybridge
    ctx.fillStyle = '#334155';
    ctx.fillRect(termX + 8, groundY - 94, 62, 32);
    ctx.fillRect(termX + termW - 70, groundY - 94, 62, 32);
    ctx.fillStyle = lit ? '#fde047' : '#38bdf8';
    ctx.fillRect(termX + 16, groundY - 86, 46, 18);
    ctx.fillRect(termX + termW - 62, groundY - 86, 46, 18);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(termX + 70, groundY - 82, termW - 140, 10);
  } else {
    // Sweeping coastal / forest cantilevered canopy roof
    ctx.fillStyle = isCoast ? '#0f766e' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(termX - 18, groundY - 64);
    ctx.quadraticCurveTo(termX + termW * 0.5, groundY - 86, termX + termW + 22, groundY - 68);
    ctx.lineTo(termX + termW + 14, groundY - 58);
    ctx.quadraticCurveTo(termX + termW * 0.5, groundY - 72, termX - 12, groundY - 56);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lit ? '#bae6fd' : '#38bdf8';
    ctx.fillRect(termX + 28, groundY - 72, 64, 4);
    ctx.fillRect(termX + 124, groundY - 72, 64, 4);
  }

  // Illuminated Terminal Airport Signboard (with real terrain elevation!)
  if (cityName) {
    const signW = 148;
    const signX = termX + (termW - signW) * 0.5;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(signX, groundY - 62, signW, 13);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${cityName}国际机场 · ${elevFt}ft`, termX + termW * 0.5, groundY - 52.5);
    ctx.textAlign = 'left';
  }

  // Two-story glass curtain wall with steel mullions
  const glassGrad = ctx.createLinearGradient(0, groundY - 48, 0, groundY - 16);
  if (lit || isSnow) {
    glassGrad.addColorStop(0, '#fde68a');
    glassGrad.addColorStop(1, '#f59e0b');
  } else {
    glassGrad.addColorStop(0, '#7dd3fc');
    glassGrad.addColorStop(1, '#0284c7');
  }
  ctx.fillStyle = glassGrad;
  ctx.fillRect(termX + 10, groundY - 48, termW - 20, 32);
  ctx.fillStyle = '#334155';
  ctx.fillRect(termX + 10, groundY - 33, termW - 20, 2.2); // Mezzanine deck bar
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  for (let mx = termX + 28; mx < termX + termW - 14; mx += 20) {
    ctx.beginPath(); ctx.moveTo(mx, groundY - 48); ctx.lineTo(mx, groundY - 16); ctx.stroke();
  }

  // Articulated Glass Jetbridges (3 for Megacity hubs, 2 for standard)
  const jOffsets = isUrban ? [termX + termW - 4, termX + termW - 58, termX + termW - 112] : [termX + termW - 4, termX + termW - 64];
  jOffsets.forEach((jx, idx) => {
    const jw = idx === 0 ? 44 : 34;
    const jy = idx === 0 ? groundY - 32 : groundY - 26;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(jx, jy, jw, 9);
    ctx.fillStyle = lit ? '#fef08a' : '#38bdf8';
    ctx.fillRect(jx + 6, jy + 2, jw - 14, 4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(jx + jw - 8, jy + 9, 4, groundY - (jy + 9));
  });

  // Biome-specific ground support vehicle (Snowblower in Snow, Shuttle/Bowser elsewhere)
  const vehX = termX + termW + 8;
  ctx.fillStyle = isSnow ? '#f97316' : '#f8fafc';
  ctx.fillRect(vehX, groundY - 12, 26, 9);
  ctx.fillStyle = isSnow ? '#facc15' : '#0284c7';
  ctx.fillRect(vehX + 16, groundY - 12, 10, 5);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(vehX + 6, groundY - 2, 3, 0, Math.PI * 2);
  ctx.arc(vehX + 21, groundY - 2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Coastal Lighthouse or Alpine Radar Dome beside tower
  if (isCoast) {
    const lhX = anchorX + 154;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(lhX - 7, groundY); ctx.lineTo(lhX - 4, groundY - 58); ctx.lineTo(lhX + 4, groundY - 58); ctx.lineTo(lhX + 7, groundY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(lhX - 5.5, groundY - 38, 11, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(lhX - 4, groundY - 64, 8, 6);
  } else if (isSnow) {
    const rdX = anchorX + 154;
    ctx.fillStyle = '#475569';
    ctx.fillRect(rdX - 10, groundY - 16, 20, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(rdX, groundY - 22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // 4. Sculpted Air Traffic Control Tower (right of terminal)
  const twX = anchorX + 94;
  // Podium base
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(twX - 18, groundY - 18, 46, 18);
  // Tapered concrete shaft + vertical ribs
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(twX - 12, groundY - 18);
  ctx.lineTo(twX - 7, groundY - 142);
  ctx.lineTo(twX + 17, groundY - 142);
  ctx.lineTo(twX + 22, groundY - 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(twX + 5, groundY - 18); ctx.lineTo(twX + 5, groundY - 142); ctx.stroke();

  // Intermediate equipment balcony
  ctx.fillStyle = '#475569';
  ctx.fillRect(twX - 14, groundY - 96, 38, 6);

  // Observation gallery & cantilevered deck
  ctx.fillStyle = '#334155';
  ctx.fillRect(twX - 20, groundY - 146, 50, 7);
  // Angled multi-pane glass control cab
  ctx.fillStyle = lit ? '#7dd3fc' : '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(twX - 18, groundY - 146);
  ctx.lineTo(twX - 26, groundY - 168);
  ctx.lineTo(twX + 36, groundY - 168);
  ctx.lineTo(twX + 28, groundY - 146);
  ctx.closePath();
  ctx.fill();
  // Cab mullions & interior radar glow
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  for (let cx = twX - 10; cx <= twX + 20; cx += 10) {
    ctx.beginPath(); ctx.moveTo(cx, groundY - 168); ctx.lineTo(cx, groundY - 146); ctx.stroke();
  }
  if (lit) {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.75)';
    ctx.fillRect(twX - 8, groundY - 157, 8, 5);
    ctx.fillRect(twX + 6, groundY - 157, 8, 5);
  }

  // Cab roof, dual antennas, rotating primary radar & blinking red beacon
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(twX - 28, groundY - 174, 66, 6.5);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(twX + 5, groundY - 174);
  ctx.lineTo(twX + 5, groundY - 190);
  ctx.moveTo(twX - 14, groundY - 174);
  ctx.lineTo(twX - 14, groundY - 186);
  ctx.stroke();
  const spinW = Math.max(3.5, Math.abs(Math.cos(performance.now() * 0.004)) * 20);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(twX + 5 - spinW / 2, groundY - 193, spinW, 4.5);
  // Red obstruction beacon
  if (Math.floor(performance.now() / 650) % 2 === 0) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(twX - 14, groundY - 187, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Tall Apron Floodlight Masts (glowing in dusk / night)
  [hangarX - 18, twX + 54].forEach(lx => {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, groundY); ctx.lineTo(lx, groundY - 76); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(lx - 6, groundY - 78, 12, 4);
    if (lit) {
      const cone = ctx.createRadialGradient(lx, groundY - 74, 2, lx, groundY - 22, 58);
      cone.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      cone.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx - 4, groundY - 74);
      ctx.lineTo(lx - 42, groundY);
      ctx.lineTo(lx + 42, groundY);
      ctx.lineTo(lx + 4, groundY - 74);
      ctx.closePath();
      ctx.fill();
    }
  });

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
  const isConcorde = model.id === 'concorde';
  const isDc10 = model.id === 'dc10';
  const isB747 = model.id === 'b747';
  const isA350 = model.id === 'a350';
  const isDouble = model.decks === 2;
  const fuseH = isDouble ? 17 : isFalcon || isConcorde ? 9.5 : 12.5;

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

  // Main Wing (Ogival Delta for Concorde vs Swept Wing)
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
  } else {
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.lineTo(24, 4);
    ctx.lineTo(8, 13.5);
    ctx.lineTo(-28, 13.5);
    ctx.closePath();
    ctx.fill();
  }

  if (flapsOn) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(isConcorde ? -50 : -27, 13);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-14, 19);
    ctx.lineTo(isConcorde ? -54 : -33, 17);
    ctx.closePath();
    ctx.fill();
  }

  if (spoilers > 5) {
    ctx.fillStyle = '#38bdf8';
    ctx.save();
    ctx.translate(-10, 4);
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
    // Under-wing twin-pack Olympus turbojets + Blue-Orange Afterburner!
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
      ctx.beginPath();
      ctx.roundRect(px - 6, py, 26 * scalePod, 10.5 * scalePod, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(px + 20 * scalePod - 8, py + 0.6, 2.8, 9.2 * scalePod);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(px - 6, py + 2);
      ctx.lineTo(px - 11, py + 5.2 * scalePod);
      ctx.lineTo(px - 6, py + 8.5 * scalePod);
      ctx.closePath();
      ctx.fill();
      if (thrust > 65 && phase === 'flight') {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.32)';
        ctx.beginPath();
        ctx.ellipse(px - 17, py + 5.2 * scalePod, 8, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawPod(-2, 10, 1);
    if (isB747 || isDouble) {
      drawPod(-18, 9, 0.85);
    }
    if (isProp) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(22, 3);
      ctx.lineTo(22, 27);
      ctx.stroke();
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
  if (!sim.hasTakenOff && sim.traveledKm < 10) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    const barW = Math.max(20, (9.2 - sim.traveledKm) * 14);
    ctx.fillRect(18, h - 16, Math.min(w - 30, barW), 14);
  } else if (signedRem > -2 && signedRem < 28) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
    const barLeft = Math.max(8, 24 + ((signedRem - 9.0) / 30) * (w - 36));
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
    ? `跑道 ${Math.max(0, 9.2 - sim.traveledKm).toFixed(1)} 公里`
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
