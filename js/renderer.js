// Canvas Renderers: World Scene, Aircraft, Instruments, Radar, Cabin, and Workshop

import { getRemainingKm } from './physics.js';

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

  // Sky gradient shifts with altitude and time of day
  const altNorm = Math.min(1, sim.altitude / 7500);
  const isNight = sim.timeOfDay === 'night';
  const isDusk = sim.timeOfDay === 'dusk';

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isNight) {
    grad.addColorStop(0, '#071124');
    grad.addColorStop(1, '#18365c');
  } else if (isDusk) {
    grad.addColorStop(0, altNorm > 0.5 ? '#102447' : '#254a80');
    grad.addColorStop(1, '#e68c5e');
  } else {
    const topR = Math.round(35 - altNorm * 22);
    const topG = Math.round(130 - altNorm * 65);
    const topB = Math.round(218 - altNorm * 58);
    const botR = Math.round(115 - altNorm * 45);
    const botG = Math.round(192 - altNorm * 50);
    const botB = Math.round(244 - altNorm * 34);
    grad.addColorStop(0, `rgb(${topR},${topG},${topB})`);
    grad.addColorStop(1, `rgb(${botR},${botG},${botB})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars at higher altitude or night
  if (altNorm > 0.28 || isNight) {
    const starAlpha = isNight ? 0.85 : Math.min(0.85, (altNorm - 0.28) * 1.25);
    ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 173 + sim.xWorldPx * 0.02) % w + w) % w;
      const sy = (i * 97) % (h * 0.72);
      const r = (i % 3 === 0) ? 1.7 : 1.0;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Camera ground Y offset based on altitude (ground is visible below ~2600 ft)
  const groundScreenY = h * 0.74 + sim.altitude * 0.22;

  // Cloud deck layer (around 1,500 - 4,000 ft, below plane at cruise)
  drawCloudLayers(ctx, w, h, sim, groundScreenY);

  // Distant hills / biome terrain when near ground
  if (groundScreenY < h + 260) {
    const activeCity = getRemainingKm(sim) < sim.totalDistKm * 0.5 ? (sim.headingReversed ? sim.origin : sim.dest) : (sim.headingReversed ? sim.dest : sim.origin);
    drawTerrainAndRunway(ctx, w, h, groundScreenY, sim, activeCity);
  }

  // Storm dark clouds + rain
  if (sim.inStorm || sim.wetRunway && getRemainingKm(sim) < 35) {
    drawWeatherEffects(ctx, w, h, sim);
  }

  // Plane position on screen
  const planeX = w * 0.42;
  const planeY = sim.altitude <= 2 ? groundScreenY - 18 : h * 0.50;

  // Contrails when cruising fast at altitude
  if (sim.altitude > 1800 && sim.airspeed > 190 && sim.phase === 'flight') {
    ctx.save();
    const trailGrad = ctx.createLinearGradient(planeX - 280, planeY, planeX - 20, planeY);
    trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
    trailGrad.addColorStop(1, 'rgba(255,255,255,0.55)');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = sim.model.decks === 2 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(planeX - 280, planeY + Math.sin((sim.pitch * Math.PI) / 180) * 60);
    ctx.lineTo(planeX - 30, planeY + 4);
    ctx.stroke();
    ctx.restore();
  }

  // Boarding stairs truck if boarding
  if (sim.phase === 'boarding') {
    ctx.save();
    ctx.translate(planeX + 58, groundScreenY - 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, -14, 34, 12);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.lineTo(26, -34);
    ctx.lineTo(34, -34);
    ctx.lineTo(8, -14);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7, -1, 4, 0, Math.PI * 2);
    ctx.arc(26, -1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw Aircraft
  if (sim.phase === 'crashed') {
    drawCrashFire(ctx, planeX, groundScreenY - 8, sim);
  } else {
    drawFlightPlane(ctx, planeX, planeY, sim);
  }

  // Lightning flash
  if (sim.lightningAlpha > 0) {
    ctx.fillStyle = `rgba(255,255,255,${sim.lightningAlpha * 0.45})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawCloudLayers(ctx, w, h, sim, groundScreenY) {
  const cloudBaseY = groundScreenY - 680; // around 3000 ft
  if (cloudBaseY < -180 || cloudBaseY > h + 220) {
    // Still draw puffy cruise horizon cloud bank when high
    if (sim.altitude >= 2800) {
      const puffY = h * 0.72 + Math.min(140, (sim.altitude - 3500) * 0.03);
      ctx.fillStyle = sim.inStorm ? 'rgba(71, 85, 105, 0.85)' : 'rgba(235, 244, 255, 0.92)';
      const offset = (sim.xWorldPx * 0.25) % 160;
      for (let x = -160; x < w + 180; x += 110) {
        const px = x - offset;
        ctx.beginPath();
        ctx.arc(px, puffY + 35, 76, 0, Math.PI * 2);
        ctx.arc(px + 55, puffY + 18, 62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillRect(0, puffY + 35, w, h - puffY);
    }
  }

  // Scattered passing clouds
  ctx.fillStyle = sim.inStorm ? 'rgba(51, 65, 85, 0.85)' : 'rgba(255, 255, 255, 0.88)';
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 260 - sim.xWorldPx * (0.28 + (i % 3) * 0.08)) % (w + 300) + w + 300) % (w + 300) - 150;
    const cy = h * 0.22 + ((i * 89) % (h * 0.45)) + (sim.altitude - 3000) * 0.05;
    if (cy > -80 && cy < h + 80) {
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 10, 38, 0, Math.PI * 2);
      ctx.arc(cx + 60, cy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTerrainAndRunway(ctx, w, h, groundY, sim, city) {
  const biome = city.biome;
  // Distant mountain / hill silhouettes
  const hillColor = biome === '沙漠' ? '#d4a76a' : biome === '雪山' ? '#708fa8' : '#73bf88';
  const hillColor2 = biome === '沙漠' ? '#b88649' : biome === '雪山' ? '#4a6a85' : '#4a9660';

  const scrollSlow = (sim.xWorldPx * 0.18) % 520;
  ctx.fillStyle = hillColor;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = -520; x <= w + 520; x += 260) {
    ctx.quadraticCurveTo(x - scrollSlow + 130, groundY - 150, x - scrollSlow + 260, groundY);
  }
  ctx.lineTo(w, groundY + 40);
  ctx.lineTo(0, groundY + 40);
  ctx.fill();

  const scrollMed = (sim.xWorldPx * 0.35) % 420;
  ctx.fillStyle = hillColor2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = -420; x <= w + 420; x += 210) {
    ctx.quadraticCurveTo(x - scrollMed + 105, groundY - 90, x - scrollMed + 210, groundY);
  }
  ctx.lineTo(w, groundY + 40);
  ctx.lineTo(0, groundY + 40);
  ctx.fill();

  // Palm / Pine trees near runway
  const treeScroll = (sim.xWorldPx * 0.65) % 280;
  for (let x = -280; x < w + 280; x += 280) {
    const tx = x - treeScroll + 90;
    if (biome === '海岸' || biome === '岛屿') {
      ctx.fillStyle = '#785028';
      ctx.fillRect(tx - 4, groundY - 58, 8, 58);
      ctx.fillStyle = '#38a14c';
      ctx.beginPath();
      ctx.arc(tx, groundY - 62, 20, Math.PI, 0);
      ctx.fill();
    } else if (biome === '森林' || biome === '雪山') {
      ctx.fillStyle = biome === '雪山' ? '#2c5e4f' : '#2d7a47';
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 64);
      ctx.lineTo(tx - 18, groundY);
      ctx.lineTo(tx + 18, groundY);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Airport terminal & control tower near departure or arrival
  const remKm = getRemainingKm(sim);
  const nearOrigin = sim.traveledKm < 3.5;
  const nearDest = remKm < 4.5;
  if (nearOrigin || nearDest) {
    const towerOffset = nearOrigin
      ? w * 0.62 - sim.traveledKm * 320
      : w * 0.42 + (remKm - 0.5) * 320;

    // Control tower
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(towerOffset, groundY - 120, 14, 120);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(towerOffset - 12, groundY - 134, 38, 16);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(towerOffset - 16, groundY - 140, 46, 7);

    // Terminal building
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(towerOffset - 120, groundY - 46, 100, 46);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(towerOffset - 110, groundY - 36, 80, 22);
  }

  // Runway surface & ground apron
  ctx.fillStyle = '#2d333b';
  ctx.fillRect(0, groundY - 2, w, 36);

  // Runway centerline dashes
  ctx.fillStyle = '#ffffff';
  const dashScroll = (sim.xWorldPx * 1.1) % 72;
  for (let x = -72; x < w + 72; x += 72) {
    ctx.fillRect(x - dashScroll, groundY + 13, 38, 5);
  }

  // Runway lights
  ctx.fillStyle = sim.wetRunway ? '#bae6fd' : '#fef08a';
  for (let x = -72; x < w + 72; x += 144) {
    ctx.beginPath();
    ctx.arc(x - dashScroll, groundY + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sub-ground earth / sand
  ctx.fillStyle = biome === '沙漠' ? '#c9a672' : biome === '雪山' ? '#e2e8f0' : '#bfa67a';
  ctx.fillRect(0, groundY + 34, w, h - groundY);
}

function drawWeatherEffects(ctx, w, h, sim) {
  // Rain streaks
  ctx.strokeStyle = 'rgba(200, 230, 255, 0.5)';
  ctx.lineWidth = 1.5;
  const t = performance.now() * 0.015;
  ctx.beginPath();
  for (let i = 0; i < 65; i++) {
    const rx = ((i * 93 - t * 28) % w + w) % w;
    const ry = ((i * 61 + t * 48) % h + h) % h;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 18);
  }
  ctx.stroke();
}

function drawFlightPlane(ctx, x, y, sim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-sim.pitch * Math.PI) / 180);
  const scale = sim.model.lengthScale;
  ctx.scale(scale, scale);

  // Landing lights beam
  if (sim.lightsOn) {
    const beam = ctx.createLinearGradient(88, 4, 340, 25);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(85, 6);
    ctx.lineTo(350, -30);
    ctx.lineTo(350, 58);
    ctx.closePath();
    ctx.fill();
  }

  // Landing Gear
  if (sim.gearAnim > 0.05) {
    const g = sim.gearAnim;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(58, 12);
    ctx.lineTo(58, 12 + 11 * g);
    ctx.moveTo(-6, 12);
    ctx.lineTo(-6, 12 + 11 * g);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(58, 13 + 11 * g, 4, 0, Math.PI * 2);
    ctx.arc(-6, 13 + 11 * g, 4.5, 0, Math.PI * 2);
    if (sim.model.decks === 2) {
      ctx.arc(-16, 13 + 11 * g, 4.5, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  const isFalcon = sim.model.id === 'falcon8';
  const isDouble = sim.model.decks === 2;
  const fuseH = isDouble ? 17 : isFalcon ? 9 : 12;

  // Tail fin
  ctx.fillStyle = '#1e3a5f';
  if (isFalcon) {
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(-82, -26);
    ctx.lineTo(-56, -26);
    ctx.lineTo(-40, 0);
    ctx.closePath();
    ctx.fill();
    // T-tail stabilizer
    ctx.fillStyle = '#334155';
    ctx.fillRect(-88, -28, 34, 4);
  } else {
    ctx.beginPath();
    ctx.moveTo(-68, 0);
    ctx.lineTo(-86, -26);
    ctx.lineTo(-62, -26);
    ctx.lineTo(-42, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f5b922';
  ctx.beginPath();
  ctx.arc(-66, -16, 4, 0, Math.PI * 2);
  ctx.fill();

  // Fuselage
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-72, -fuseH, 152, fuseH * 2, [10, 22, 16, 8]);
  ctx.fill();
  ctx.stroke();

  // Livery stripe
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(-68, fuseH - 6, 140, 3);
  ctx.fillStyle = '#f5b922';
  ctx.fillRect(-68, fuseH - 3, 134, 1.5);

  // Cockpit windshield
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(60, -fuseH + 3);
  ctx.lineTo(76, -fuseH + 9);
  ctx.lineTo(60, -fuseH + 9);
  ctx.closePath();
  ctx.fill();

  // Windows
  ctx.fillStyle = '#1e293b';
  if (isFalcon) {
    for (let wx = -28; wx <= 44; wx += 14) {
      ctx.beginPath();
      ctx.arc(wx, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let wx = -44; wx <= 48; wx += 9) {
      ctx.fillRect(wx, -3, 4, 4);
      if (isDouble) ctx.fillRect(wx, -11, 4, 4);
    }
  }

  // Wing + Flaps + Spoilers
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(-18, 4);
  ctx.lineTo(22, 4);
  ctx.lineTo(6, 13);
  ctx.lineTo(-28, 13);
  ctx.closePath();
  ctx.fill();

  if (sim.flapsOn) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.lineTo(-8, 12);
    ctx.lineTo(-16, 18);
    ctx.lineTo(-32, 16);
    ctx.closePath();
    ctx.fill();
  }

  if (sim.spoilers > 5) {
    ctx.fillStyle = '#38bdf8';
    ctx.save();
    ctx.translate(-12, 4);
    ctx.rotate((-sim.spoilers / 100) * 0.8);
    ctx.fillRect(-14, -4, 16, 3);
    ctx.restore();
  }

  // Engine pod (rear-mounted on Falcon 8, under-wing on airliners)
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (isFalcon) {
    ctx.ellipse(-48, -6, 12, 4.5, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(6, 14, 13, 5, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCrashFire(ctx, x, y, sim) {
  // Wreckage silhouette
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
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.44;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();

  // Arcs (green safe, yellow caution, red overspeed)
  const startA = Math.PI * 0.75;
  const totalSpan = Math.PI * 1.5;
  const valToAngle = (kt) => startA + Math.min(1, kt / 500) * totalSpan;

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, valToAngle(80), valToAngle(380));
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, valToAngle(380), valToAngle(440));
  ctx.stroke();

  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 3, valToAngle(440), valToAngle(500));
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [100, 200, 300, 400].forEach(kt => {
    const a = valToAngle(kt);
    ctx.fillText(String(kt), cx + Math.cos(a) * (r - 17), cy + Math.sin(a) * (r - 17));
  });

  // Digital text
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`${Math.round(sim.airspeed)} 节`, cx, cy + 16);

  // Needle
  const na = valToAngle(sim.airspeed);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
}

function renderAttitudeDial(sim, canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.44;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const pitchPx = sim.pitch * 1.4;
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, w, cy + pitchPx);
  ctx.fillStyle = '#7c4d2b';
  ctx.fillRect(0, cy + pitchPx, w, h);

  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, cy + pitchPx);
  ctx.lineTo(w, cy + pitchPx);
  ctx.stroke();

  [-20, -10, 10, 20].forEach(deg => {
    const y = cy + pitchPx - deg * 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 12, y);
    ctx.lineTo(cx + 12, y);
    ctx.stroke();
  });

  ctx.restore();

  // Outer bezel
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Fixed yellow aircraft reticle
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy);
  ctx.lineTo(cx - 7, cy);
  ctx.lineTo(cx, cy + 6);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx + 20, cy);
  ctx.stroke();
}

function renderRadar(sim, canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0c2334';
  ctx.fillRect(0, 0, w, h);

  // Grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 35; x < w; x += 35) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

  // Runway red zone bar when near takeoff or arrival
  const remKm = getRemainingKm(sim);
  if (!sim.hasTakenOff || remKm < 25) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    const barW = !sim.hasTakenOff ? Math.max(20, (2.4 - sim.traveledKm) * 50) : 70;
    const barX = !sim.hasTakenOff ? 18 : Math.max(18, 18 + remKm * 6);
    ctx.fillRect(barX, h - 16, barW, 14);
  }

  // Storm cells ahead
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

  // Plane icon at left
  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('✈', 8, h * 0.56);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('雷达', w - 28, 12);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '10px sans-serif';
  ctx.fillText(
    !sim.hasTakenOff ? '跑道 2 公里' : `距跑道 ${Math.round(remKm)} 公里`,
    28,
    12
  );
}

function renderCabin(sim, canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Cabin wall & floor
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, w, h);

  const decks = sim.model.decks;
  const cols = decks === 2 ? 22 : 10;
  const seatStartX = 48;
  const seatSpan = 285;
  const step = seatSpan / cols;
  const fillRatio = sim.passengers / sim.model.seats;
  const occupiedCount = Math.round(cols * decks * fillRatio);

  // Overhead luggage bins
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(42, 4, seatSpan + 10, 12);
  const bagColors = ['#ef4444', '#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = bagColors[i % bagColors.length];
    ctx.fillRect(46 + i * 18, 6, 12, 8);
  }

  // Lavatory on left
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(4, 18, 34, h - 22);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(8, 22, 26, 10);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 7px sans-serif';
  ctx.fillText('卫生间', 10, 29);

  // Seats & Passengers
  let drawnPax = 0;
  for (let d = 0; d < decks; d++) {
    const baseY = decks === 2 ? (d === 0 ? 44 : 74) : 64;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(42, baseY + 4, seatSpan + 16, 3);

    for (let c = 0; c < cols; c++) {
      const sx = seatStartX + c * step;
      // Seat back
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(sx, baseY - 11, 7, 15);
      ctx.fillRect(sx, baseY - 2, 10, 5);

      if (drawnPax < occupiedCount) {
        drawnPax++;
        const bounce = !sim.seatbeltOn && sim.inTurbulence ? Math.sin(performance.now() * 0.02 + c) * 3 : 0;
        // Passenger torso & head
        ctx.fillStyle = ['#3b82f6', '#ec4899', '#f97316', '#6366f1'][c % 4];
        ctx.fillRect(sx + 3, baseY - 9 + bounce, 6, 9);
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath();
        ctx.arc(sx + 6, baseY - 12 + bounce, 3, 0, Math.PI * 2);
        ctx.fill();

        if (sim.mealState === 'done') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(sx + 8, baseY - 4, 4, 2);
        }
      }
    }
  }

  // Flight attendant in aisle
  const attX = 46 + sim.attendantX * seatSpan;
  const attY = decks === 2 ? 74 : 64;
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(attX, attY - 18, 6, 20);
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(attX + 3, attY - 21, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Cockpit on right
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(344, 16, 70, h - 20);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(378, 22);
  ctx.lineTo(408, 42);
  ctx.lineTo(378, 42);
  ctx.closePath();
  ctx.fill();
  // Pilot figures
  ctx.fillStyle = '#fff';
  ctx.fillRect(356, 48, 7, 12);
  ctx.fillRect(370, 48, 7, 12);
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(359.5, 44, 3, 0, Math.PI * 2);
  ctx.arc(373.5, 44, 3, 0, Math.PI * 2);
  ctx.fill();
}

export function renderWorkshopCanvas(plane, model, repairAnim, canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 900;
  const h = canvas.clientHeight || 500;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = '#1d2b3a';
  ctx.fillRect(0, 0, w, h);

  const floorY = h * 0.72;
  ctx.fillStyle = '#141e29';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, floorY - 3, w, 4);

  // Draw airplane in center
  ctx.save();
  ctx.translate(w * 0.5, floorY - 56);
  const s = model.decks === 2 ? 2.1 : 1.7;
  ctx.scale(s, s);

  // Landing gear
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54, 10); ctx.lineTo(54, 28);
  ctx.moveTo(-10, 10); ctx.lineTo(-10, 28);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(54, 29, 4.5, 0, Math.PI * 2);
  ctx.arc(-10, 29, 5, 0, Math.PI * 2);
  ctx.fill();

  const isFalcon = model.id === 'falcon8';
  const fuseH = model.decks === 2 ? 17 : isFalcon ? 9 : 12;

  // Tail
  ctx.fillStyle = '#1e3a5f';
  if (isFalcon) {
    ctx.beginPath();
    ctx.moveTo(-64, 0); ctx.lineTo(-82, -28); ctx.lineTo(-56, -28); ctx.lineTo(-40, 0); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(-88, -30, 34, 4);
  } else {
    ctx.beginPath();
    ctx.moveTo(-68, 0); ctx.lineTo(-86, -28); ctx.lineTo(-62, -28); ctx.lineTo(-42, 0); ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#f5b922';
  ctx.beginPath(); ctx.arc(-66, -17, 4, 0, Math.PI * 2); ctx.fill();

  // Body
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-72, -fuseH, 152, fuseH * 2, [10, 22, 16, 8]);
  ctx.fill();
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(-68, fuseH - 6, 140, 3);
  ctx.fillStyle = '#f5b922';
  ctx.fillRect(-68, fuseH - 3, 134, 1.5);
  ctx.fillStyle = '#1e293b';
  if (isFalcon) {
    for (let wx = -28; wx <= 44; wx += 14) {
      ctx.beginPath(); ctx.arc(wx, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.ellipse(-48, -6, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    for (let wx = -44; wx <= 48; wx += 9) {
      ctx.fillRect(wx, -3, 4, 4);
      if (model.decks === 2) ctx.fillRect(wx, -11, 4, 4);
    }
  }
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
