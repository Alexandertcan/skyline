// UI Builders for Operations Center, Map Modal, Shop, Crew, Hubs, Bank, Settlement, and Menus

import {
  AIRCRAFT_MODELS,
  CITIES,
  CREW_MEMBERS,
  REGIONS,
  UPGRADE_DEFS,
  getCityById,
  getRouteDistanceKm,
  renderPlaneSVG
} from './data.js?v=20261207b';
import { GOALS, formatMoney } from './state.js?v=20261207b';

export function renderOpsCenter(state, callbacks) {
  const hub = getCityById(state.hubCityId);
  document.getElementById('ops-hub-name').textContent = hub.name;
  document.getElementById('ops-cash').textContent = formatMoney(state.cash);
  document.getElementById('ops-rep').textContent = state.reputation;
  document.getElementById('bonus-count').textContent = `${state.bonusClaims}/3`;

  // Goal bar
  const goal = GOALS[Math.min(state.goalIndex, GOALS.length - 1)];
  const pct = Math.min(100, Math.round((state.reputation / goal.targetRep) * 100));
  document.getElementById('goal-title').textContent = goal.title;
  document.getElementById('goal-bar-fill').style.width = `${pct}%`;
  document.getElementById('goal-progress').textContent = `${state.reputation} / ${goal.targetRep}`;
  document.getElementById('goal-reward').textContent = `奖励: ${formatMoney(goal.reward)}`;

  // Welfare dot
  const dot = document.getElementById('welfare-dot');
  const canClaimGoal = state.reputation >= goal.targetRep;
  dot.style.display = canClaimGoal || state.bonusClaims < 3 ? 'block' : 'none';

  // Bank loan & overdue status badge
  const bankBadge = document.getElementById('bank-nav-badge');
  if (bankBadge) {
    if (state.loans && state.loans.length > 0) {
      const hasOverdue = state.loans.some(l => (l.flightsElapsed || 0) > (l.graceFlights || 5));
      const mostUrgent = [...state.loans].sort(
        (a, b) => (b.flightsElapsed || 0) / (b.graceFlights || 5) - (a.flightsElapsed || 0) / (a.graceFlights || 5)
      )[0];
      const el = mostUrgent.flightsElapsed || 0;
      const gr = mostUrgent.graceFlights || 5;
      bankBadge.classList.remove('hidden');
      bankBadge.classList.toggle('overdue', hasOverdue);
      bankBadge.textContent = hasOverdue ? `逾期 ${el}趟!` : `${el}/${gr}趟`;
    } else {
      bankBadge.classList.add('hidden');
    }
  }

  // Hangar grid (6 per page)
  const perPage = 6;
  const totalPages = Math.max(1, Math.ceil(state.fleet.length / perPage));
  if (state.hangarPage >= totalPages) state.hangarPage = totalPages - 1;
  document.getElementById('hangar-page-label').textContent = `第 ${state.hangarPage + 1} / ${totalPages} 页`;

  const grid = document.getElementById('hangar-grid');
  grid.innerHTML = '';
  const slice = state.fleet.slice(state.hangarPage * perPage, (state.hangarPage + 1) * perPage);

  for (let i = 0; i < perPage; i++) {
    const plane = slice[i];
    if (!plane) {
      const empty = document.createElement('div');
      empty.className = 'hangar-empty';
      empty.innerHTML = `<span style="font-size:24px">+</span><span>购买新飞机</span>`;
      empty.onclick = callbacks.onOpenBuy;
      grid.appendChild(empty);
      continue;
    }

    const model = AIRCRAFT_MODELS[plane.modelId];
    const loc = getCityById(plane.locationId);
    const hasFault = plane.faults.length > 0 || plane.condition < 85;
    const slot = document.createElement('div');
    slot.className = `hangar-slot ${plane.uid === state.selectedPlaneUid ? 'selected' : ''}`;
    slot.innerHTML = `
      <div class="hangar-arch">
        <div class="hangar-ribs"></div>
        ${hasFault ? `<div class="hangar-wrench-badge" title="需要维修">🔧</div>` : ''}
        <div class="hangar-door">
          ${renderPlaneSVG(plane.modelId, 138)}
        </div>
      </div>
      <div class="hangar-label">
        <div class="name">${model.name} ${plane.tail}</div>
        <div class="loc">位于${loc.id === state.hubCityId ? '基地' : loc.name}${plane.autoRoute ? ' · 自动航线中' : ''}</div>
      </div>
    `;
    slot.onclick = () => callbacks.onSelectPlane(plane.uid);
    grid.appendChild(slot);
  }

  // Right detail card
  const selected = state.fleet.find(p => p.uid === state.selectedPlaneUid) || state.fleet[0];
  const card = document.getElementById('plane-detail-card');
  if (!selected) {
    card.innerHTML = `<p style="text-align:center;color:#64748b;margin:auto;">暂无飞机，请点击下方「购买」购入第一架飞机。</p>`;
    return;
  }

  const model = AIRCRAFT_MODELS[selected.modelId];
  const loc = getCityById(selected.locationId);
  const condClass = selected.condition >= 85 ? 'meter-green' : selected.condition >= 40 ? 'meter-orange' : 'meter-red';
  const isCriticalCond = selected.condition < 40;
  const hasFault = selected.faults.length > 0;

  card.innerHTML = `
    <div>
      <div class="detail-header">
        <div class="detail-title">${model.name} ${selected.tail}</div>
        <div class="detail-svg-wrap">${renderPlaneSVG(selected.modelId, 185)}</div>
        <div class="detail-pills">
          <span class="info-pill loc-pill">📍 ${loc.name}</span>
          <span class="info-pill">👥 ${model.seats} 座</span>
          <span class="info-pill">↗ ${model.rangeKm} 公里</span>
        </div>
      </div>

      ${model.skillName ? `<div class="detail-skill-pill" title="${model.skillDesc || ''}">${model.skillName}</div>` : ''}

      <div class="detail-bars">
        <div class="bar-row">
          <span>🛡 状态</span>
          <div class="meter-track"><div class="meter-fill ${condClass}" style="width:${selected.condition}%"></div></div>
          <span>${selected.condition}%</span>
        </div>
        <div class="bar-row">
          <span>💧 油箱</span>
          <div class="meter-track"><div class="meter-fill meter-blue" style="width:${Math.round(selected.fuel)}%"></div></div>
          <span>${Math.round(selected.fuel)}%</span>
        </div>
      </div>

      <div class="fault-status-pill ${isCriticalCond ? 'fault-danger' : hasFault ? 'fault-bad' : 'fault-ok'}">
        ${
          isCriticalCond
            ? `🚨 状态 ${selected.condition}% (<40%) 高危易坠毁! 请立即维修`
            : hasFault
            ? `⚠ ${selected.faults.length} 项故障待修`
            : '★ 无故障'
        }
      </div>

      <div class="detail-meta-pills">
        <button class="meta-btn meta-ins ${selected.insured ? 'insured' : ''}" id="btn-toggle-ins" type="button">
          🛡 ${selected.insured ? '已投保' : `保险 ${formatMoney(model.insuranceCost)}`}
        </button>
        <span class="meta-btn meta-stats">✈飞${selected.flights} 乘${selected.passengersCarried}</span>
        <button class="meta-btn meta-sell" id="btn-sell-plane" type="button">出售</button>
      </div>
    </div>

    <div class="detail-actions">
      <button class="btn-fly-main" id="btn-fly-manual" type="button">✈ 亲自飞行</button>
      <div class="detail-sub-actions">
        <button class="btn-sub btn-auto-route ${selected.autoRoute ? 'active' : ''}" id="btn-auto-route" type="button">
          ${selected.autoRoute ? '⏹ 停止自动' : '🏳 自动航线'}
        </button>
        <button class="btn-sub btn-repair" id="btn-open-workshop" type="button">
          🔧 维修 ${hasFault ? '<span class="red-dot"></span>' : ''}
        </button>
      </div>
    </div>
  `;

  card.querySelector('#btn-fly-manual').onclick = () => callbacks.onFlyManual(selected.uid);
  card.querySelector('#btn-auto-route').onclick = () => callbacks.onToggleAutoRoute(selected.uid);
  card.querySelector('#btn-open-workshop').onclick = () => callbacks.onOpenWorkshop(selected.uid);
  card.querySelector('#btn-toggle-ins').onclick = () => callbacks.onToggleInsurance(selected.uid);
  card.querySelector('#btn-sell-plane').onclick = () => callbacks.onSellPlane(selected.uid);
}

export function showModal(html) {
  const overlay = document.getElementById('modal-overlay');
  const container = document.getElementById('modal-container');
  container.innerHTML = html;
  overlay.classList.remove('hidden');
  return container;
}

export function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

const BIOME_BADGE = {
  海岸: { icon: '🏖', color: '#0284c7', bg: '#e0f2fe' },
  岛屿: { icon: '🏝', color: '#0d9488', bg: '#ccfbf1' },
  森林: { icon: '🌲', color: '#15803d', bg: '#dcfce7' },
  沙漠: { icon: '🏜', color: '#b45309', bg: '#fef3c7' },
  峡谷: { icon: '🪨', color: '#9a3412', bg: '#ffedd5' },
  雪山: { icon: '🏔', color: '#1e40af', bg: '#dbeafe' },
  都市: { icon: '🏙', color: '#4338ca', bg: '#e0e7ff' }
};

export function openDestinationMapModal({ state, plane, readOnly = false, onSelectDest, onRefreshMissions }) {
  const model = AIRCRAFT_MODELS[plane.modelId];
  const origin = getCityById(plane.locationId);
  let activeRegion = origin.region;
  let biomeFilter = 'all';
  let pickedCityId = null;

  function render() {
    const regionCities = CITIES.filter(c => c.region === activeRegion);
    const filteredCities = biomeFilter === 'all'
      ? regionCities
      : regionCities.filter(c => {
          if (biomeFilter === 'coast') return c.biome === '海岸' || c.biome === '岛屿';
          if (biomeFilter === 'desert') return c.biome === '沙漠' || c.biome === '峡谷';
          return c.biome === biomeFilter;
        });
    const missionCityIds = new Set(state.missions.map(m => m.cityId));

    const mapSvg = buildMapSVG({
      region: activeRegion,
      cities: regionCities,
      dimmedIds: new Set(regionCities.filter(c => !filteredCities.includes(c)).map(c => c.id)),
      origin,
      planeModel: model,
      fleet: state.fleet,
      missionCityIds,
      pickedCityId,
      hubId: state.hubCityId
    });

    const pickedCity = pickedCityId ? getCityById(pickedCityId) : null;
    const dist = pickedCity ? getRouteDistanceKm(origin.id, pickedCity.id) : 0;
    const inRange = pickedCity ? dist <= model.rangeKm && pickedCity.id !== origin.id : false;
    const estMin = pickedCity ? (dist / 160).toFixed(1) : '0';
    const mission = pickedCity ? state.missions.find(m => m.cityId === pickedCity.id) : null;
    const biomeStyle = pickedCity ? (BIOME_BADGE[pickedCity.biome] || BIOME_BADGE['海岸']) : null;
    const elevDiff = pickedCity ? pickedCity.elevationFt - (origin.elevationFt || 0) : 0;

    const filterBtns = [
      { id: 'all', label: `全部 (${regionCities.length})` },
      { id: 'coast', label: '🏖 海湾/海岛' },
      { id: '森林', label: '🌲 森林' },
      { id: 'desert', label: '🏜 沙漠/峡谷' },
      { id: '雪山', label: '🏔 雪山高原' },
      { id: '都市', label: '🏙 都市' }
    ];

    const container = showModal(`
      <div class="modal-header blue" style="gap:10px;flex-wrap:nowrap;">
        <span style="white-space:nowrap;">🗺 ${readOnly ? '航线地图' : '选择目的地'}</span>
        <div class="map-tabs" style="display:flex;gap:6px;flex-shrink:0;">
          ${REGIONS.map(r => `<button class="map-tab ${activeRegion === r.id ? 'active' : ''}" data-reg="${r.id}" style="white-space:nowrap;">${r.icon} ${r.name}</button>`).join('')}
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;">
          <span style="font-size:12.5px;font-weight:700;color:#dbeafe;white-space:nowrap;">${model.name} ${plane.tail} · ${origin.name}</span>
          <button class="btn-pill btn-slate-pill" id="btn-map-close" type="button" style="white-space:nowrap;">关闭</button>
        </div>
      </div>
      <div class="modal-body" style="padding:12px 16px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;flex-wrap:wrap;">
          <span style="font-size:12px;font-weight:800;color:#475569;margin-right:4px;">地形筛选:</span>
          ${filterBtns.map(f => `
            <button type="button" data-biome-filter="${f.id}" style="border:none;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:800;cursor:pointer;background:${biomeFilter === f.id ? '#1d4ed8' : '#e2e8f0'};color:${biomeFilter === f.id ? '#fff' : '#334155'};">${f.label}</button>
          `).join('')}
        </div>
        <div class="map-layout">
          <div class="map-svg-box">
            ${mapSvg}
            <div class="map-legend">
              <span>🟡 基地枢纽</span>
              <span>🔵 可飞机场</span>
              <span>⭕ 灰色虚线: 飞机最大航程 (${model.rangeKm}km)</span>
              <span>🕒 金色加急任务</span>
              <span>✈ 机队停场</span>
            </div>
          </div>
          <div class="map-side-panel">
            ${
              pickedCity
                ? `
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <h3 style="font-size:21px;font-weight:900;color:#0f172a;margin:0;">${pickedCity.name}</h3>
                  <span style="font-size:11.5px;font-weight:800;padding:3px 9px;border-radius:999px;background:${biomeStyle.bg};color:${biomeStyle.color};">${biomeStyle.icon} ${pickedCity.biome}</span>
                </div>
                <div style="margin-top:4px;">
                  <span style="font-size:11px;font-weight:800;padding:2px 8px;border-radius:6px;background:${pickedCity.tier === 'intl' ? '#dbeafe' : pickedCity.tier === 'local' ? '#fef3c7' : '#f1f5f9'};color:${pickedCity.tier === 'intl' ? '#1d4ed8' : pickedCity.tier === 'local' ? '#b45309' : '#334155'};">
                    ${pickedCity.tier === 'intl' ? '🏛' : pickedCity.tier === 'local' ? '🛫' : '✈'} ${pickedCity.tierLabel || '地区机场'}
                  </span>
                </div>
                <p style="font-size:12px;color:#64748b;margin:6px 0 10px;line-height:1.45;">${pickedCity.desc}</p>
                <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:700;background:#f8fafc;padding:10px 12px;border-radius:10px;border:1px solid #e2e8f0;">
                  <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">航程距离</span><span>${dist} 公里</span></div>
                  <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">预计飞行</span><span>${estMin} 分钟</span></div>
                  <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">机场海拔</span><span style="color:#0369a1;">${pickedCity.elevationFt} 英尺 ${elevDiff !== 0 ? `(${elevDiff > 0 ? `+${elevDiff}` : elevDiff} ft)` : ''}</span></div>
                  <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">跑道规格</span><span>${pickedCity.runwayKm || 10} 公里 · ${({ concrete: '重型水泥道', coral: '珊瑚碎石道', sandstone: '砂岩硬质道', snow_grooved: '防滑刻槽雪道', timber_pad: '林间木石道', asphalt: '标准沥青道' })[pickedCity.runwayStyle] || '标准跑道'}</span></div>
                  <div style="display:flex;justify-content:space-between;"><span style="color:#64748b;">参考票价</span><span style="color:#15803d;">${formatMoney(Math.round(model.baseTicketPrice * (0.7 + dist / 800)))}</span></div>
                </div>
                ${
                  mission
                    ? `<div style="margin-top:10px;background:#fef3c7;color:#b45309;padding:8px 10px;border-radius:8px;font-size:12px;font-weight:800;">🕒 ${mission.title} · 奖励 +${formatMoney(mission.bonus)}</div>`
                    : ''
                }
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${
                  readOnly
                    ? `<button class="btn-action btn-gray" id="btn-map-ok" type="button">了解</button>`
                    : inRange
                    ? `<button class="btn-action btn-green" id="btn-fly-here" type="button">✈ 飞往此地</button>`
                    : `<button class="btn-action btn-gray" disabled type="button">${
                        pickedCity.id === origin.id ? '当前所在机场' : `超出航程 (需 ${dist}km / 最大 ${model.rangeKm}km)`
                      }</button>`
                }
              </div>
            `
                : `
              <div style="margin:auto;text-align:center;color:#64748b;">
                <div style="font-size:40px;margin-bottom:8px;">🧭</div>
                <div style="font-size:15px;font-weight:800;color:#1e293b;">点击地图机场节点</div>
                <div style="font-size:12px;margin-top:4px;line-height:1.5;">不同大区与地形拥有独特海拔高度、跑道建筑与沿途昼夜气候</div>
              </div>
              <button class="btn-action btn-gold" id="btn-refresh-missions" type="button">🔄 刷新加急任务</button>
            `
            }
          </div>
        </div>
      </div>
    `);

    container.querySelector('#btn-map-close').onclick = closeModal;
    container.querySelectorAll('.map-tab').forEach(tab => {
      tab.onclick = () => {
        activeRegion = tab.dataset.reg;
        biomeFilter = 'all';
        pickedCityId = null;
        render();
      };
    });
    container.querySelectorAll('[data-biome-filter]').forEach(btn => {
      btn.onclick = () => {
        biomeFilter = btn.dataset.biomeFilter;
        render();
      };
    });
    container.querySelectorAll('[data-city-id]').forEach(el => {
      el.onclick = () => {
        pickedCityId = el.getAttribute('data-city-id');
        render();
      };
    });
    const refreshBtn = container.querySelector('#btn-refresh-missions');
    if (refreshBtn) {
      refreshBtn.onclick = () => {
        onRefreshMissions();
        render();
      };
    }
    const flyHere = container.querySelector('#btn-fly-here');
    if (flyHere) {
      flyHere.onclick = () => {
        closeModal();
        onSelectDest(pickedCity);
      };
    }
    const okBtn = container.querySelector('#btn-map-ok');
    if (okBtn) okBtn.onclick = closeModal;
  }

  render();
}

function buildMapSVG({ region, cities, dimmedIds, origin, planeModel, fleet, missionCityIds, pickedCityId, hubId }) {
  const defs = `
    <defs>
      <linearGradient id="oceanGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${region === 'highland' ? '#1e4e79' : '#1d75b8'}"/>
        <stop offset="55%" stop-color="${region === 'highland' ? '#2c699a' : '#2f96d6'}"/>
        <stop offset="100%" stop-color="${region === 'highland' ? '#1b4965' : '#1b72a8'}"/>
      </linearGradient>
      <linearGradient id="landArch" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#8cd674"/><stop offset="100%" stop-color="#5da84e"/>
      </linearGradient>
      <linearGradient id="landMain" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#84c96d"/><stop offset="60%" stop-color="#6eb55f"/><stop offset="100%" stop-color="#5a9c50"/>
      </linearGradient>
      <linearGradient id="landHigh" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#dbeafe"/><stop offset="45%" stop-color="#93b4c8"/><stop offset="100%" stop-color="#64887c"/>
      </linearGradient>
      <filter id="landShadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#082f49" flood-opacity="0.35"/>
      </filter>
    </defs>
  `;

  // Subtle nautical coordinate grid
  let grid = '<g stroke="rgba(255,255,255,0.10)" stroke-width="1">';
  for (let gx = 70; gx < 700; gx += 70) grid += `<line x1="${gx}" y1="0" x2="${gx}" y2="410"/>`;
  for (let gy = 68; gy < 410; gy += 68) grid += `<line x1="0" y1="${gy}" x2="700" y2="${gy}"/>`;
  grid += '</g>';

  let terrainArtwork = '';
  if (region === 'archipelago') {
    terrainArtwork = `
      <!-- Shallow turquoise coral reefs -->
      <path d="M52 268 Q65 112 208 86 Q345 64 468 102 Q535 142 505 215 Q628 212 648 286 Q622 368 475 384 Q305 394 155 344 Q72 322 52 268 Z" fill="rgba(103,232,249,0.28)"/>
      <path d="M438 92 Q545 55 654 88 Q682 142 618 175 Q525 182 438 92 Z" fill="rgba(103,232,249,0.28)"/>
      <!-- Main Archipelago Landmass -->
      <path filter="url(#landShadow)" d="M62 266 Q76 122 208 98 Q340 76 452 114 Q518 148 492 218 Q615 218 638 282 Q615 358 474 374 Q312 384 166 338 Q84 316 62 266 Z" fill="url(#landArch)" stroke="#ecfccb" stroke-opacity="0.45" stroke-width="3"/>
      <!-- Reef & Breeze Outer Islands -->
      <path filter="url(#landShadow)" d="M452 104 Q492 78 525 102 Q514 134 468 130 Z" fill="url(#landArch)" stroke="#ecfccb" stroke-opacity="0.4" stroke-width="2"/>
      <path filter="url(#landShadow)" d="M555 112 Q595 76 645 96 Q666 136 616 164 Q562 162 555 112 Z" fill="url(#landArch)" stroke="#ecfccb" stroke-opacity="0.4" stroke-width="2"/>
      <!-- Sandy southern desert cape -->
      <path d="M392 362 Q480 314 562 338 Q536 378 430 378 Z" fill="#eab676"/>
      <path d="M420 356 Q465 342 515 358" fill="none" stroke="#c28b4e" stroke-width="2"/>
      <!-- Central Forested Hills & Volcanic Ridge -->
      <path d="M210 295 Q290 250 385 280 Q410 315 320 330 Q240 330 210 295 Z" fill="#4d9b42" opacity="0.55"/>
      <polygon points="485,222 514,172 544,222" fill="#7c2d12"/>
      <polygon points="514,172 528,195 502,195" fill="#ea580c" opacity="0.85"/>
      <polygon points="240,214 268,168 296,214" fill="#6b7280"/>
      <polygon points="282,216 312,158 344,216" fill="#57534e"/>
      <polygon points="326,215 356,170 386,215" fill="#78716c"/>
      <!-- Winding River -->
      <path d="M295 215 Q325 255 270 298 Q230 318 168 320" fill="none" stroke="#38bdf8" stroke-width="3" opacity="0.75"/>
    `;
  } else if (region === 'mainland') {
    terrainArtwork = `
      <!-- Coastal Shelf -->
      <path d="M42 182 Q92 68 265 56 Q465 46 655 92 Q688 238 622 358 Q420 398 182 372 Q54 330 42 182 Z" fill="rgba(125,211,252,0.22)"/>
      <!-- Continental Mass -->
      <path filter="url(#landShadow)" d="M52 182 Q100 76 264 66 Q458 56 646 98 Q676 236 614 350 Q420 388 188 364 Q64 322 52 182 Z" fill="url(#landMain)" stroke="#dcfce7" stroke-opacity="0.4" stroke-width="3"/>
      <!-- Northern Alpine Snow Belt -->
      <path d="M278 72 Q445 60 638 104 Q648 168 555 178 Q420 175 295 148 Z" fill="#eef6fc" opacity="0.9"/>
      <polygon points="338,132 372,76 406,132" fill="#cbd5e1"/><polygon points="372,76 389,104 358,104" fill="#fff"/>
      <polygon points="392,135 426,82 460,135" fill="#94a3b8"/><polygon points="426,82 442,106 410,106" fill="#fff"/>
      <polygon points="574,142 608,88 642,142" fill="#cbd5e1"/><polygon points="608,88 624,114 592,114" fill="#fff"/>
      <!-- Red Canyon & Arid Dunes -->
      <path d="M168 128 Q232 108 282 146 Q262 194 185 186 Z" fill="#c2633f" opacity="0.82"/>
      <path d="M430 320 Q525 275 612 315 Q585 368 455 368 Z" fill="#e9bd78"/>
      <!-- Emerald Lake & River -->
      <ellipse cx="255" cy="318" rx="34" ry="18" fill="#0ea5e9" opacity="0.72"/>
      <path d="M350 138 Q330 225 268 308" fill="none" stroke="#38bdf8" stroke-width="3.2" opacity="0.7"/>
    `;
  } else {
    terrainArtwork = `
      <!-- Northern Icy Fjords & Highland Plateau -->
      <path filter="url(#landShadow)" d="M62 162 Q125 68 295 58 Q485 52 642 96 Q664 218 618 344 Q455 384 228 358 Q105 326 62 162 Z" fill="url(#landHigh)" stroke="#f1f5f9" stroke-opacity="0.55" stroke-width="3"/>
      <!-- Deep Fjord Water Inlets -->
      <path d="M68 190 Q126 178 158 198 Q128 214 72 212 Z" fill="#1e4e79"/>
      <!-- Glacier Snow Massif -->
      <path d="M235 84 Q425 58 632 108 Q640 222 525 234 Q365 236 250 165 Z" fill="#f8fafc" opacity="0.92"/>
      <polygon points="285,148 318,88 352,148" fill="#94a3b8"/><polygon points="318,88 334,118 302,118" fill="#fff"/>
      <polygon points="418,202 456,132 494,202" fill="#cbd5e1"/><polygon points="456,132 475,165 438,165" fill="#fff"/>
      <polygon points="566,158 606,86 646,158" fill="#94a3b8"/><polygon points="606,86 626,120 586,120" fill="#fff"/>
      <!-- High-Altitude Gobi Basin -->
      <path d="M405 316 Q495 276 588 312 Q565 362 425 362 Z" fill="#d4a373"/>
      <!-- Aurora Shimmer Banner -->
      <path d="M210 62 Q320 34 420 58" fill="none" stroke="#34d399" stroke-width="5" opacity="0.45" stroke-linecap="round"/>
      <path d="M235 72 Q335 46 430 68" fill="none" stroke="#a78bfa" stroke-width="3.5" opacity="0.4" stroke-linecap="round"/>
    `;
  }

  // Range ring around origin if inside current map view
  const rangePx = planeModel.rangeKm / 1.118;
  const rangeCircle = origin.region === region
    ? `<circle cx="${origin.x}" cy="${origin.y}" r="${rangePx}" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.62)" stroke-width="1.6" stroke-dasharray="7 5"/>`
    : '';

  // Curved great-circle arcs from origin to cities in view
  const routes = cities
    .filter(c => c.id !== origin.id && origin.region === region && !dimmedIds.has(c.id))
    .map(c => {
      const dist = getRouteDistanceKm(origin.id, c.id);
      const ok = dist <= planeModel.rangeKm;
      const mx = (origin.x + c.x) * 0.5;
      const my = (origin.y + c.y) * 0.5 - Math.min(48, Math.hypot(c.x - origin.x, c.y - origin.y) * 0.16);
      const isSelected = c.id === pickedCityId;
      return `<path d="M${origin.x} ${origin.y} Q${mx} ${my} ${c.x} ${c.y}" fill="none" stroke="${
        isSelected ? '#fde047' : ok ? 'rgba(255,255,255,0.72)' : 'rgba(239,68,68,0.34)'
      }" stroke-width="${isSelected ? 2.8 : 1.7}" stroke-dasharray="${isSelected ? 'none' : '5 4'}"/>`;
    })
    .join('');

  const nodes = cities
    .map(c => {
      const dimmed = dimmedIds.has(c.id);
      const isHub = c.id === hubId;
      const isOrigin = c.id === origin.id;
      const isSelected = c.id === pickedCityId;
      const hasMission = missionCityIds.has(c.id);
      const planesHere = fleet.filter(p => p.locationId === c.id).length;
      const b = BIOME_BADGE[c.biome] || BIOME_BADGE['海岸'];
      const fill = isHub ? '#f59e0b' : b.color;
      return `
        <g data-city-id="${c.id}" style="cursor:pointer;opacity:${dimmed ? 0.24 : 1};">
          ${isSelected ? `<circle cx="${c.x}" cy="${c.y}" r="21" fill="none" stroke="#fde047" stroke-width="3"/>` : ''}
          ${isOrigin ? `<circle cx="${c.x}" cy="${c.y}" r="18" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="3 2"/>` : ''}
          <circle cx="${c.x}" cy="${c.y}" r="13" fill="${fill}" stroke="#ffffff" stroke-width="2.2"/>
          <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" fill="#fff" font-size="11">${b.icon}</text>
          ${hasMission ? `<circle cx="${c.x + 12}" cy="${c.y - 12}" r="7.5" fill="#fbbf24" stroke="#fff" stroke-width="1.4"/><text x="${c.x + 12}" y="${c.y - 8.5}" text-anchor="middle" fill="#78350f" font-size="8.5" font-weight="bold">🕒</text>` : ''}
          ${planesHere > 0 ? `<circle cx="${c.x - 12}" cy="${c.y - 11}" r="7.5" fill="#ef4444" stroke="#fff" stroke-width="1.2"/><text x="${c.x - 12}" y="${c.y - 8}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="bold">${planesHere}</text>` : ''}
          <rect x="${c.x - 32}" y="${c.y + 15}" width="64" height="16" rx="5" fill="rgba(15,23,42,0.82)"/>
          <text x="${c.x}" y="${c.y + 26}" text-anchor="middle" fill="#fff" font-size="10" font-weight="bold">${c.name}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 700 410" width="100%" height="100%" style="display:block;background:#1e6ea6;">
      ${defs}
      <rect width="700" height="410" fill="url(#oceanGrad)"/>
      ${grid}
      ${terrainArtwork}
      ${rangeCircle}
      ${routes}
      ${nodes}
      <g transform="translate(652,350)">
        <circle r="15" fill="rgba(15,23,42,0.58)"/>
        <text y="-19" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="bold">N</text>
        <polygon points="0,-11 3.8,0 0,-2.8 -3.8,0" fill="#ef4444"/>
        <polygon points="0,11 3.8,0 0,2.8 -3.8,0" fill="#fff"/>
      </g>
      <rect x="558" y="370" width="90" height="22" rx="6" fill="rgba(15,23,42,0.65)"/>
      <text x="603" y="384" text-anchor="middle" fill="#f8fafc" font-size="10" font-weight="bold">100 公里</text>
      <line x1="570" y1="388" x2="636" y2="388" stroke="#38bdf8" stroke-width="2.5"/>
    </svg>
  `;
}

export function openSettlementModal(settlement, state, onReturnOps, onSalvageAd) {
  if (settlement.crashed) {
    const c = showModal(`
      <div class="modal-header red">坠机</div>
      <div class="modal-body">
        <div class="settlement-grid">
          <div>
            <div class="settle-section-title text-red">${settlement.reason}</div>
            <div class="settle-row"><span>接地速度</span><strong>${settlement.touchdownSpeed} 节</strong></div>
            <div class="settle-row"><span>接地下降率</span><strong>${settlement.touchdownSinkRate} 英尺/分</strong></div>
            <div class="settle-row"><span>满意乘客</span><strong class="text-red">0%</strong></div>
            <ul class="settle-notes">
              <li>• ${settlement.mealServed ? '已供应餐食' : '未供应餐食'}</li>
              ${settlement.injuredPax > 0 ? `<li>• ${settlement.injuredPax} 名乘客受伤 因未系安全带</li>` : ''}
              <li>• ${settlement.insured ? `已投保，保险赔付 +${formatMoney(settlement.insurancePayout)}` : '飞机未投保，已损毁'}</li>
            </ul>
          </div>
          <div>
            <div class="settle-section-title" style="color:#0284c7;">账目</div>
            <div class="settle-row"><span>机票（未支付）</span><span class="text-green">$0</span></div>
            <div class="settle-row"><span>已加油</span><span class="text-red">-${formatMoney(settlement.fuelCost)}</span></div>
            <div class="settle-row"><span>机组工资</span><span class="text-red">-${formatMoney(settlement.crewCost)}</span></div>
            ${settlement.mealExpense > 0 ? `<div class="settle-row"><span>餐食</span><span class="text-red">-${formatMoney(settlement.mealExpense)}</span></div>` : ''}
            ${settlement.injuryCost > 0 ? `<div class="settle-row"><span>受伤乘客赔付</span><span class="text-red">-${formatMoney(settlement.injuryCost)}</span></div>` : ''}
            <div class="settle-row total"><span>航班结算</span><strong class="text-red">${formatMoney(settlement.netProfit)}</strong></div>
            <div class="settle-row"><span>航空公司资金</span><strong>${formatMoney(state.cash)}</strong></div>
            <div class="settle-row"><span>声望</span><strong>${state.reputation}/100</strong></div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-action btn-green" id="btn-settle-ops" type="button">返回运营中心</button>
        <button class="btn-action btn-gold" id="btn-settle-salvage" type="button">📦 收回 ${formatMoney(settlement.salvageValue)}</button>
      </div>
    `);
    c.querySelector('#btn-settle-ops').onclick = () => {
      closeModal();
      onReturnOps();
    };
    c.querySelector('#btn-settle-salvage').onclick = () => {
      onSalvageAd();
      closeModal();
      onReturnOps();
    };
    return;
  }

  const c = showModal(`
    <div class="modal-header green">着陆成功 · ${settlement.landedCity.name}</div>
    <div class="modal-body">
      <div class="settlement-grid">
        <div>
          <div class="settle-section-title text-green">${settlement.smoothness}${settlement.isDivert ? '（备降无惩罚）' : ''}</div>
          <div class="settle-row"><span>接地速度</span><strong>${settlement.touchdownSpeed} 节</strong></div>
          <div class="settle-row"><span>接地下降率</span><strong>${settlement.touchdownSinkRate} 英尺/分</strong></div>
          <div class="settle-row"><span>满意乘客</span><strong class="text-green">${settlement.satisfaction}%</strong></div>
          <ul class="settle-notes">
            <li>• ${settlement.mealServed ? '已供应餐食，乘客满意' : '未供应餐食'}</li>
            <li>• 声望变化：<strong class="text-green">+${settlement.repChange}</strong>（当前 ${state.reputation}/100）</li>
            <li>• 机身损耗：-${settlement.wear}%</li>
          </ul>
        </div>
        <div>
          <div class="settle-section-title" style="color:#0284c7;">账目</div>
          <div class="settle-row"><span>机票收入</span><span class="text-green">+${formatMoney(settlement.ticketRevenue)}</span></div>
          ${settlement.missionBonus > 0 ? `<div class="settle-row"><span>加急任务奖励</span><span class="text-green">+${formatMoney(settlement.missionBonus)}</span></div>` : ''}
          ${settlement.challengeBonus > 0 ? `<div class="settle-row"><span>随机挑战奖励 (${settlement.challengeTitle})</span><span class="text-green">+${formatMoney(settlement.challengeBonus)}</span></div>` : ''}
          <div class="settle-row"><span>燃油费用</span><span class="text-red">-${formatMoney(settlement.fuelCost)}</span></div>
          <div class="settle-row"><span>机组工资</span><span class="text-red">-${formatMoney(settlement.crewCost)}</span></div>
          <div class="settle-row"><span>着陆机场费</span><span class="text-red">-${formatMoney(settlement.landingFee)}</span></div>
          ${settlement.mealExpense > 0 ? `<div class="settle-row"><span>餐食成本</span><span class="text-red">-${formatMoney(settlement.mealExpense)}</span></div>` : ''}
          ${settlement.injuryCost > 0 ? `<div class="settle-row"><span>乘客受伤赔付</span><span class="text-red">-${formatMoney(settlement.injuryCost)}</span></div>` : ''}
          <div class="settle-row total"><span>航班净利润</span><strong class="${settlement.netProfit >= 0 ? 'text-green' : 'text-red'}">${settlement.netProfit >= 0 ? '+' : ''}${formatMoney(settlement.netProfit)}</strong></div>
          <div class="settle-row"><span>航空公司资金</span><strong>${formatMoney(state.cash)}</strong></div>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-action btn-green" id="btn-settle-ops" type="button">返回运营中心</button>
    </div>
  `);
  c.querySelector('#btn-settle-ops').onclick = () => {
    closeModal();
    onReturnOps();
  };
}

export function openBuyAircraftModal(state, onBuy) {
  const cards = Object.values(AIRCRAFT_MODELS)
    .map(m => {
      const afford = state.cash >= m.price;
      const speedBadge = m.cruiseSpeed >= 600 ? `🚀 巡航 ${m.cruiseSpeed} / 极速 ${m.maxSpeed} 节` : `巡航 ${m.cruiseSpeed} / 极速 ${m.maxSpeed} 节`;
      return `
        <div class="catalog-card">
          <div>
            <h4>${m.name} <small style="color:#64748b;font-weight:700;">${m.category}</small></h4>
            <div style="margin:8px 0;text-align:center;">${renderPlaneSVG(m.id, 185)}</div>
            <p class="catalog-meta">${m.description}</p>
            ${
              m.skillName
                ? `<div class="catalog-skill-box"><strong>特殊技能 · ${m.skillName}</strong>${m.skillDesc}</div>`
                : ''
            }
            <div style="margin-top:8px;font-size:11.5px;font-weight:800;color:#334155;">
              👥 ${m.seats} 座${m.decks === 2 ? ' (双层)' : ''} · 📏 航程 ${m.rangeKm} km · ⚡ ${speedBadge}
            </div>
          </div>
          <button class="btn-action ${afford ? 'btn-green' : 'btn-gray'}" data-buy-id="${m.id}" ${afford ? '' : 'disabled'} type="button">
            购买 ${formatMoney(m.price)}
          </button>
        </div>
      `;
    })
    .join('');

  const c = showModal(`
    <div class="modal-header blue">
      <span>✈ 机队采购中心 (${Object.keys(AIRCRAFT_MODELS).length} 款机型)</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body">
      <div style="margin-bottom:12px;font-weight:800;">可用资金：<span class="text-green">${formatMoney(state.cash)}</span> · 提示：维修度低于 40% 将面临高空机械故障坠毁风险！</div>
      <div class="catalog-grid">${cards}</div>
    </div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelectorAll('[data-buy-id]').forEach(btn => {
    btn.onclick = () => {
      onBuy(btn.dataset.buyId);
      closeModal();
    };
  });
}

export function openCrewModal(state, onHire) {
  const cards = CREW_MEMBERS.map(m => {
    const hired = state.hiredCrew.includes(m.id);
    const afford = state.cash >= m.cost;
    return `
      <div class="catalog-card">
        <div>
          <h4>${m.name} · <span style="color:#2563eb;">${m.role}</span></h4>
          <p class="catalog-meta" style="margin-top:6px;">${m.bonus}</p>
        </div>
        <button class="btn-action ${hired ? 'btn-gray' : afford ? 'btn-green' : 'btn-gray'}" data-hire="${m.id}" ${hired || !afford ? 'disabled' : ''} type="button">
          ${hired ? '✓ 已签约在职' : `签约 ${formatMoney(m.cost)}`}
        </button>
      </div>
    `;
  }).join('');

  const c = showModal(`
    <div class="modal-header blue">
      <span>👤 机组招募与管理</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body"><div class="catalog-grid">${cards}</div></div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelectorAll('[data-hire]').forEach(b => {
    b.onclick = () => {
      onHire(b.dataset.hire);
      openCrewModal(state, onHire);
    };
  });
}

export function openHubsModal(state, onSelectHub) {
  const cards = CITIES.map(city => {
    const unlocked = state.unlockedHubs.includes(city.id);
    const isCurrent = state.hubCityId === city.id;
    const afford = state.cash >= city.hubPrice;
    return `
      <div class="catalog-card">
        <div>
          <h4>${city.name} <small style="color:#64748b;">(${(REGIONS.find(r => r.id === city.region) || { name: '大陆' }).name} · ${city.biome} · ${city.elevationFt || 0}ft)</small></h4>
          <p class="catalog-meta" style="margin-top:6px;">${city.desc}</p>
        </div>
        <button class="btn-action ${isCurrent ? 'btn-gold' : unlocked ? 'btn-green' : afford ? 'btn-green' : 'btn-gray'}" data-hub="${city.id}" ${isCurrent || (!unlocked && !afford) ? 'disabled' : ''} type="button">
          ${isCurrent ? '★ 当前运营基地' : unlocked ? '设为运营基地' : `建立基地 ${formatMoney(city.hubPrice)}`}
        </button>
      </div>
    `;
  }).join('');

  const c = showModal(`
    <div class="modal-header blue">
      <span>🏢 航空基地管理</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body"><div class="catalog-grid">${cards}</div></div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelectorAll('[data-hub]').forEach(b => {
    b.onclick = () => {
      onSelectHub(b.dataset.hub);
      openHubsModal(state, onSelectHub);
    };
  });
}

export function openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne = null) {
  const loans = state.loans || [];
  const totalDebt = loans.reduce((s, l) => s + l.amount, 0);

  const loanRowsHtml = loans.length
    ? loans
        .map((l, idx) => {
          const el = l.flightsElapsed || 0;
          const grace = l.graceFlights || 5;
          const forceLimit = l.forceSellFlights || (grace + 10);
          const loanName = l.label || (l.principal >= 500000 ? '旗舰宽体贷' : l.principal >= 200000 ? '机队扩充贷' : '短期周转贷');
          const stageClass = el > forceLimit ? 'stage-2' : el > grace ? 'stage-1' : '';
          const statusBadge =
            el > forceLimit
              ? `<span class="loan-pill crit">🔨 严重违约 (>${forceLimit}趟)</span>`
              : el > grace
              ? `<span class="loan-pill warn">⚠ 已逾期 (>${grace}趟 · +20% 费用并扣机)</span>`
              : `<span class="loan-pill ok">🟢 正常期内 (剩余 ${grace - el} / ${grace} 趟)</span>`;
          const canPayOne = state.cash >= l.amount;
          return `
            <div class="bank-loan-item ${stageClass}">
              <div>
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                  <strong style="font-size:14px;color:#0f172a;">贷款 #${idx + 1} · ${loanName} · 需还 ${formatMoney(l.amount)}</strong>
                  ${statusBadge}
                </div>
                <div style="font-size:12px;color:#475569;font-weight:700;">
                  本金 ${formatMoney(l.principal || l.amount)}${l.overdueFee ? ` + 逾期费 <span style="color:#dc2626;">${formatMoney(l.overdueFee)}</span>` : ''} · 已执飞 <strong style="color:#0f172a;">${el} / ${grace} 趟</strong>（含自动飞行）
                  ${el <= grace ? `· 超过 ${grace} 趟将扣 1 机并加收 20%` : el <= forceLimit ? `· 再飞 <strong>${forceLimit + 1 - el}</strong> 趟（超 ${forceLimit} 趟）将按售价卖机` : ''}
                </div>
              </div>
              <button class="btn-action ${canPayOne ? 'btn-gold' : 'btn-gray'}" data-repay-id="${l.id}" ${canPayOne ? '' : 'disabled'} type="button" style="padding:7px 14px;font-size:12.5px;">
                偿还本笔 ${formatMoney(l.amount)}
              </button>
            </div>
          `;
        })
        .join('')
    : `<div style="text-align:center;color:#64748b;font-weight:700;padding:10px 0;">★ 当前无未结清贷款，信用评级良好</div>`;

  const historyHtml =
    state.bankHistory && state.bankHistory.length > 0
      ? `<div style="margin-top:14px;background:#f1f5f9;border-radius:10px;padding:10px 14px;border:1px solid #cbd5e1;">
          <div style="font-size:12px;font-weight:900;color:#334155;margin-bottom:6px;">📜 银行风控与扣款记录</div>
          <ul style="margin:0;padding-left:18px;font-size:11.5px;color:#475569;font-weight:700;line-height:1.5;">
            ${state.bankHistory.slice(-4).reverse().map(msg => `<li>${msg}</li>`).join('')}
          </ul>
        </div>`
      : '';

  const c = showModal(`
    <div class="modal-header teal">
      <span>💳 航空商业银行</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body">
      <div style="display:flex;justify-content:space-between;margin-bottom:12px;font-weight:800;font-size:15px;">
        <span>公司资金：<strong class="text-green">${formatMoney(state.cash)}</strong></span>
        <span>当前总负债：<strong class="text-red">${formatMoney(totalDebt)}</strong></span>
      </div>
      <div class="bank-rule-banner">
        <strong>⚖ 银行分档期限与风控规则（手动与自动飞行均计入趟数）：</strong><br/>
        ① 还款期限：<strong>短期周转贷 5 趟</strong> · <strong>机队扩充贷 10 趟</strong> · <strong>旗舰宽体贷 20 趟</strong>；<br/>
        ② 超过对应期限未还：立即加收 <strong>+20% 逾期费用</strong> 并 <strong>扣押 1 架飞机</strong>；再拖超 <strong>10 趟</strong>（即 15 / 20 / 30 趟，含自动飞行）未还，按飞机<strong>目录售价（原价）强制卖出</strong>抵债！
      </div>
      <div class="bank-loan-list">${loanRowsHtml}</div>
      <div class="catalog-grid">
        <div class="catalog-card">
          <h4>短期周转贷 <small style="color:#0f766e;">5 趟期</small></h4>
          <p class="catalog-meta">贷款 $50,000 · 5 趟内免逾期；超 5 趟 +20% 扣 1 机，超 15 趟按售价卖机。</p>
          <button class="btn-action btn-green" id="loan-50k" type="button">申请 +$50,000 (5趟)</button>
        </div>
        <div class="catalog-card">
          <h4>机队扩充贷 <small style="color:#0284c7;">10 趟期</small></h4>
          <p class="catalog-meta">贷款 $250,000 · 10 趟内免逾期；超 10 趟 +20% 扣 1 机，超 20 趟按售价卖机。</p>
          <button class="btn-action btn-green" id="loan-250k" type="button">申请 +$250,000 (10趟)</button>
        </div>
        <div class="catalog-card">
          <h4>旗舰宽体贷 <small style="color:#7c3aed;">20 趟期</small></h4>
          <p class="catalog-meta">贷款 $600,000 · 20 趟内免逾期；超 20 趟 +20% 扣 1 机，超 30 趟按售价卖机。</p>
          <button class="btn-action btn-green" id="loan-600k" type="button">申请 +$600,000 (20趟)</button>
        </div>
        <div class="catalog-card">
          <h4>一次全部清偿</h4>
          <p class="catalog-meta">一次结清全部 ${loans.length} 笔未还贷款及逾期费，解除扣机风险。</p>
          <button class="btn-action ${totalDebt > 0 && state.cash >= totalDebt ? 'btn-gold' : 'btn-gray'}" id="loan-repay" ${totalDebt > 0 && state.cash >= totalDebt ? '' : 'disabled'} type="button">
            清偿全部 ${formatMoney(totalDebt)}
          </button>
        </div>
      </div>
      ${historyHtml}
    </div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelector('#loan-50k').onclick = () => {
    onTakeLoan(50000, { label: '短期周转贷', graceFlights: 5, forceSellFlights: 15 });
    openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne);
  };
  c.querySelector('#loan-250k').onclick = () => {
    onTakeLoan(250000, { label: '机队扩充贷', graceFlights: 10, forceSellFlights: 20 });
    openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne);
  };
  c.querySelector('#loan-600k').onclick = () => {
    onTakeLoan(600000, { label: '旗舰宽体贷', graceFlights: 20, forceSellFlights: 30 });
    openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne);
  };
  c.querySelector('#loan-repay').onclick = () => {
    onRepayLoan();
    openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne);
  };
  c.querySelectorAll('[data-repay-id]').forEach(btn => {
    btn.onclick = () => {
      if (onRepayOne) onRepayOne(btn.dataset.repayId);
      else onRepayLoan();
      openBankModal(state, onTakeLoan, onRepayLoan, onRepayOne);
    };
  });
}

export function openBankNoticeModal(notices, onClose) {
  const c = showModal(`
    <div class="modal-header red">
      <span>🚨 银行信贷逾期处置通知</span>
    </div>
    <div class="modal-body">
      <p style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:12px;">
        由于贷款超出约定飞行趟数未结清，航空商业银行已执行资产处置：
      </p>
      <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:13.5px;font-weight:700;color:#b91c1c;background:#fef2f2;padding:14px 16px 14px 30px;border-radius:12px;border:1px solid #fecaca;">
        ${notices.map(n => `<li>${n}</li>`).join('')}
      </ul>
    </div>
    <div class="modal-footer">
      <button class="btn-action btn-green" id="btn-bank-notice-ok" type="button">知悉并继续运营</button>
    </div>
  `);
  c.querySelector('#btn-bank-notice-ok').onclick = () => {
    closeModal();
    if (onClose) onClose();
  };
}

export function openWelfareModal(state, onClaimGoal, onClaimBonus) {
  const goal = GOALS[Math.min(state.goalIndex, GOALS.length - 1)];
  const goalReady = state.reputation >= goal.targetRep;
  const c = showModal(`
    <div class="modal-header blue">
      <span>🎁 游戏福利与航线补贴</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body">
      <div class="catalog-grid">
        <div class="catalog-card">
          <h4>里程碑目标：${goal.title}</h4>
          <p class="catalog-meta">当前声望：${state.reputation} / ${goal.targetRep}<br/>达成奖励：${formatMoney(goal.reward)}</p>
          <button class="btn-action ${goalReady ? 'btn-green' : 'btn-gray'}" id="btn-claim-goal" ${goalReady ? '' : 'disabled'} type="button">
            ${goalReady ? '立即领取奖励' : '尚未达成'}
          </button>
        </div>
        <div class="catalog-card">
          <h4>政府航线运营补贴 (${state.bonusClaims}/3)</h4>
          <p class="catalog-meta">支持新航线开通，每次领取 +$30,000 现金补贴。</p>
          <button class="btn-action ${state.bonusClaims < 3 ? 'btn-gold' : 'btn-gray'}" id="btn-claim-sub" ${state.bonusClaims < 3 ? '' : 'disabled'} type="button">
            ${state.bonusClaims < 3 ? '领取 +$30,000' : '已全部领完'}
          </button>
        </div>
      </div>
    </div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelector('#btn-claim-goal').onclick = () => {
    onClaimGoal();
    openWelfareModal(state, onClaimGoal, onClaimBonus);
  };
  c.querySelector('#btn-claim-sub').onclick = () => {
    onClaimBonus();
    openWelfareModal(state, onClaimGoal, onClaimBonus);
  };
}

export function openGameMenuModal({ inFlight = false, onOpenSettings, onResume, onAbortFlight, onResetSave }) {
  const c = showModal(`
    <div class="modal-header blue">
      <span>⚙ 游戏菜单</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
      ${inFlight ? `<button class="btn-action btn-green" id="btn-menu-resume" type="button">继续当前飞行</button>` : ''}
      <button class="btn-action btn-gold" id="btn-menu-settings" type="button">🎨 背景主题、随机天气与挑战设置</button>
      ${inFlight ? `<button class="btn-action btn-gray" id="btn-menu-abort" type="button">中止飞行并返回运营中心</button>` : ''}
      <button class="btn-action btn-gray" id="btn-menu-reset" type="button">重置存档（恢复初始机队与 $508,331）</button>
    </div>
  `);
  c.querySelector('#btn-close-modal').onclick = () => {
    closeModal();
    if (onResume) onResume();
  };
  c.querySelector('#btn-menu-settings').onclick = () => {
    if (onOpenSettings) onOpenSettings();
  };
  if (inFlight) {
    c.querySelector('#btn-menu-resume').onclick = () => {
      closeModal();
      onResume();
    };
    c.querySelector('#btn-menu-abort').onclick = () => {
      closeModal();
      onAbortFlight();
    };
  }
  c.querySelector('#btn-menu-reset').onclick = () => {
    closeModal();
    onResetSave();
  };
}

export function openSettingsModal(settings, onSave, onClose) {
  const themes = [
    { id: 'auto', icon: '🌐', name: '全程动态匹配', desc: '随沿途地形海拔、天气与黎明/白天/黄昏/夜晚动态渐变' },
    { id: 'dawn', icon: '🌅', name: '晨曦黎明', desc: '玫瑰金色朝霞、薄雾山谷与微光跑道' },
    { id: 'coast', icon: '🌴', name: '阳光海岛', desc: '碧蓝晴空、热带棕榈与暖阳海岸' },
    { id: 'sunset', icon: '🌇', name: '金色日落', desc: '暮色晚霞、金色余晖与剪影天际线' },
    { id: 'night', icon: '🌃', name: '璀璨夜景', desc: '满天繁星、弯月、亮灯城市与跑道夜灯' },
    { id: 'snow', icon: '🏔', name: '雪域高原', desc: '雪顶山峰、雾凇松林与飘雪气候' },
    { id: 'desert', icon: '🏜', name: '黄金大漠', desc: '金色沙丘、丹霞岩壁与绿洲棕榈' }
  ];

  function render() {
    const c = showModal(`
      <div class="modal-header blue">
        <span>🎨 背景主题、随机天气与随机挑战设置</span>
        <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">保存并返回</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:16px;">
        <div>
          <div style="font-size:14px;font-weight:900;color:#1e3a5f;margin-bottom:8px;">飞行场景背景主题（可随时切换）</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
            ${themes
              .map(t => {
                const active = settings.theme === t.id;
                return `
                  <button type="button" data-theme-id="${t.id}" style="text-align:left;padding:10px 12px;border-radius:12px;border:2px solid ${active ? '#2563eb' : '#cbd5e1'};background:${active ? '#dbeafe' : '#fff'};cursor:pointer;display:flex;flex-direction:column;gap:3px;">
                    <strong style="font-size:14px;color:#0f172a;">${t.icon} ${t.name} ${active ? '✓' : ''}</strong>
                    <span style="font-size:11.5px;color:#475569;font-weight:600;">${t.desc}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>

        <div>
          <div style="font-size:14px;font-weight:900;color:#1e3a5f;margin-bottom:8px;">飞行动态难度开关</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <label style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:12px;cursor:pointer;">
              <div>
                <div style="font-size:14px;font-weight:900;color:#0f172a;">⛈ 随机天气系统</div>
                <div style="font-size:12px;color:#64748b;font-weight:600;">开启后将随机遇到降雨湿滑跑道、暴雪、高空雷暴区与风切变；关闭后固定为晴朗微风</div>
              </div>
              <input id="chk-random-weather" type="checkbox" ${settings.randomWeather ? 'checked' : ''} style="width:20px;height:20px;accent-color:#2563eb;flex-shrink:0;margin-left:10px;" />
            </label>
            <label style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#fff;border:1px solid #cbd5e1;border-radius:12px;cursor:pointer;">
              <div>
                <div style="font-size:14px;font-weight:900;color:#0f172a;">🚨 随机飞行挑战</div>
                <div style="font-size:12px;color:#64748b;font-weight:600;">开启后途中可能触发单发失效、医疗急救或空管走廊任务（完成后有高额奖金）；关闭后专注平稳飞行</div>
              </div>
              <input id="chk-random-challenges" type="checkbox" ${settings.randomChallenges ? 'checked' : ''} style="width:20px;height:20px;accent-color:#2563eb;flex-shrink:0;margin-left:10px;" />
            </label>
          </div>
        </div>
      </div>
    `);

    c.querySelector('#btn-close-modal').onclick = () => {
      closeModal();
      if (onClose) onClose();
    };
    c.querySelectorAll('[data-theme-id]').forEach(btn => {
      btn.onclick = () => {
        settings.theme = btn.dataset.themeId;
        onSave();
        render();
      };
    });
    c.querySelector('#chk-random-weather').onchange = (e) => {
      settings.randomWeather = e.target.checked;
      onSave();
    };
    c.querySelector('#chk-random-challenges').onchange = (e) => {
      settings.randomChallenges = e.target.checked;
      onSave();
    };
  }

  render();
}

export function openSoundModal(sound, onChanged, onClose) {
  function render() {
    const modeCard = (id, icon, title, desc) => {
      const active = sound.mode === id;
      return `
        <button type="button" data-sound-mode="${id}" style="text-align:left;padding:12px 14px;border-radius:12px;border:2px solid ${active ? '#0f766e' : '#cbd5e1'};background:${active ? '#ccfbf1' : '#fff'};cursor:pointer;display:flex;flex-direction:column;gap:4px;">
          <strong style="font-size:15px;color:#0f172a;">${icon} ${title} ${active ? '✓' : ''}</strong>
          <span style="font-size:12px;color:#475569;font-weight:600;">${desc}</span>
        </button>
      `;
    };

    const layerRow = (key, label, desc) => `
      <label style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;cursor:pointer;">
        <div>
          <div style="font-size:13px;font-weight:800;color:#0f172a;">${label}</div>
          <div style="font-size:11px;color:#64748b;font-weight:600;">${desc}</div>
        </div>
        <input type="checkbox" data-sound-layer="${key}" ${sound.layers[key] ? 'checked' : ''} style="width:18px;height:18px;accent-color:#0f766e;" />
      </label>
    `;

    const c = showModal(`
      <div class="modal-header teal">
        <span>🎧 飞行音效包与声学设置</span>
        <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">完成</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          ${modeCard('realistic', '✈', '真实 1:1 航空原声', '采用现实空客 A320 / 波音 737 驾驶舱真实录音（GPWS 原声警报、CFM56 涡扇引擎、气流风噪、液压与胎鸣）')}
          ${modeCard('arcade', '🎵', '经典合成音效', '轻量电子提示音与基础引擎声，适合安静环境')}
          ${modeCard('muted', '🔇', '静音模式', '关闭所有游戏语音与环境音效')}
        </div>

        ${
          sound.mode === 'realistic'
            ? `
          <div>
            <div style="font-size:13px;font-weight:900;color:#1e3a5f;margin-bottom:8px;">独立音轨开关</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              ${layerRow('gpws', 'GPWS 原声警报与报高', '真实 Terrain Pull Up、Sink Rate、Stall、Overspeed 与 1000-5ft 报高')}
              ${layerRow('airflow', '真实气流风噪与气象环境', '驾驶舱高速气流、闪电雷鸣与挡风玻璃雨声')}
              ${layerRow('engine', 'CFM56 引擎与起落架/胎鸣', '真实启动盘车、怠速/爬升/锯齿嗡鸣、液压收放、接地胎鸣')}
              ${layerRow('cabin', '客舱提示与无线电', '真实客舱安全带叮咚与 ATC 无线电来信提示音')}
            </div>
          </div>
        `
            : ''
        }

        <div style="background:#f1f5f9;padding:12px;border-radius:12px;">
          <div style="font-size:13px;font-weight:900;color:#1e3a5f;margin-bottom:8px;">🔊 现实 1:1 原声试听（空客 / 波音真机录音）</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn-pill btn-blue-pill" id="btn-test-gpws" type="button">⚠ Terrain! Pull Up!</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-stall" type="button">🚨 失速 Stall</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-alt" type="button">📏 500ft / Retard 报高</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-engine" type="button">🔥 CFM56 引擎启动</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-thunder" type="button">⛈ 雷暴与气流</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-gear" type="button">🛞 起落架/接地胎鸣</button>
            <button class="btn-pill btn-blue-pill" id="btn-test-cabin" type="button">🔔 客舱叮咚 & ATC</button>
          </div>
        </div>
      </div>
    `);

    c.querySelector('#btn-close-modal').onclick = () => {
      closeModal();
      if (onClose) onClose();
    };

    c.querySelectorAll('[data-sound-mode]').forEach(btn => {
      btn.onclick = () => {
        sound.setMode(btn.dataset.soundMode);
        if (sound.enabled) sound.playClick();
        if (onChanged) onChanged();
        render();
      };
    });

    c.querySelectorAll('[data-sound-layer]').forEach(cb => {
      cb.onchange = () => {
        sound.setLayer(cb.dataset.soundLayer, cb.checked);
        sound.playClick();
        if (onChanged) onChanged();
      };
    });

    c.querySelector('#btn-test-gpws').onclick = () => sound.playTerrainPullUp();
    c.querySelector('#btn-test-stall').onclick = () => sound.playStallAlert();
    c.querySelector('#btn-test-alt').onclick = () => {
      sound.playAltitudeCallout(500);
      setTimeout(() => sound.playAltitudeCallout('retard'), 800);
    };
    c.querySelector('#btn-test-engine').onclick = () => sound.playEngineSpoolUp();
    c.querySelector('#btn-test-thunder').onclick = () => sound.playThunder();
    c.querySelector('#btn-test-gear').onclick = () => {
      sound.playGearHydraulic();
      setTimeout(() => sound.playTouchdownChirp(), 550);
    };
    c.querySelector('#btn-test-cabin').onclick = () => {
      sound.playRadioSquelch();
      setTimeout(() => sound.playChime(), 160);
    };
  }

  render();
}

function makeAirportCode(city) {
  const map = {
    sun_city: 'SUN', palm_bay: 'PLM', turtle_isle: 'TRT', coral_port: 'CRL', pearl_atoll: 'PRL',
    lighthouse_cape: 'LHC', emerald_lagoon: 'EML', breeze_isle: 'BRZ', far_harbor: 'FHB', volcano_cove: 'VLC',
    sand_city: 'SND', oasis_springs: 'OAS', red_canyon: 'RCN', wind_city: 'WND', metro_hub: 'MET',
    timber_ridge: 'TMB', river_ford: 'RVF', mirage_flats: 'MRG', steel_valley: 'STV',
    glacier_peak: 'GLC', snow_ridge: 'SNW', frost_basin: 'FRB', aurora_reach: 'AUR', tundra_port: 'TND'
  };
  return map[city.id] || city.id.slice(0, 3).toUpperCase();
}

function buildBarcodeSVG(width = 210, height = 30) {
  const bars = [3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 2, 3, 1, 1, 3, 2, 4, 1, 2, 3, 1, 2, 1, 3, 2];
  let x = 2;
  const rects = [];
  bars.forEach((w, idx) => {
    if (idx % 2 === 0) {
      rects.push(`<rect x="${x}" y="2" width="${w * 2.2}" height="${height - 4}" fill="#0f172a"/>`);
    }
    x += w * 2.4 + 1.5;
  });
  return `<svg viewBox="0 0 ${Math.max(120, Math.ceil(x + 2))} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${rects.join('')}</svg>`;
}

export function openBoardingPassCeremony(prep, sound, onComplete) {
  const origCode = makeAirportCode(prep.origin);
  const destCode = makeAirportCode(prep.dest);
  const flNum = `SL-${100 + ((prep.distanceKm + prep.passengers * 7) % 890)}`;
  const gateNum = `G-${1 + ((prep.origin.name.charCodeAt(0) + prep.dest.name.charCodeAt(0)) % 18)}`;
  const seatCls = prep.model.id === 'concorde' ? 'MACH 2.0 FIRST' : prep.model.id === 'falcon8' ? 'PRIVATE JET' : prep.ticketPrice > prep.baseTicketPrice ? 'BUSINESS' : 'ECONOMY';

  const c = showModal(`
    <div class="bp-ceremony-wrap">
      <div class="bp-printer-hood">
        <div class="bp-printer-top">
          <div class="bp-status-pill">
            <span class="bp-led" id="bp-led"></span>
            <span id="bp-status-text">🖨 正在热敏出票中... (${flNum})</span>
          </div>
          <span style="font-size:12px;font-weight:800;color:#94a3b8;">SKYLINE GATE TERMINAL · AUTO CHECK-IN</span>
        </div>
        <div class="bp-printer-slot"></div>
      </div>

      <div class="bp-ticket-stage">
        <div class="bp-ticket" id="bp-ticket">
          <div class="bp-main">
            <div class="bp-laser-beam"></div>
            <div class="bp-stamp" id="bp-stamp">✅ CHECKED · 已检票放行</div>
            <div class="bp-head-bar">
              <span>✈ 天际航空 SKYLINE AIRWAYS · 登机牌 BOARDING PASS</span>
              <span>${seatCls} · ${flNum}</span>
            </div>
            <div class="bp-body-pad">
              <div class="bp-route-hero">
                <div>
                  <div class="bp-port-code">${origCode}</div>
                  <div class="bp-port-city">${prep.origin.name} (${prep.origin.elevationFt || 0} ft)</div>
                </div>
                <div class="bp-route-arrow">
                  <span>${prep.distanceKm} km · ${(prep.distanceKm / (prep.model.id === 'concorde' ? 320 : 160)).toFixed(1)} min</span>
                  <div class="bp-dashed-track"></div>
                  <span>✈ ${prep.model.name} ${prep.plane.tail}</span>
                </div>
                <div style="text-align:right;">
                  <div class="bp-port-code">${destCode}</div>
                  <div class="bp-port-city">${prep.dest.name} (${prep.dest.elevationFt || 0} ft)</div>
                </div>
              </div>

              <div class="bp-meta-grid">
                <div class="bp-kv"><span>旅客人数 PAX</span><strong>${prep.passengers} / ${prep.model.seats} 人</strong></div>
                <div class="bp-kv"><span>机票单价 FARE</span><strong>$${prep.ticketPrice.toLocaleString()}</strong></div>
                <div class="bp-kv"><span>装载燃油 FUEL</span><strong>${prep.totalFuelPct}% (需 ${prep.reqFuelPct}%)</strong></div>
                <div class="bp-kv"><span>登机口 GATE</span><strong>${gateNum}</strong></div>
                <div class="bp-kv"><span>餐食服务 MEAL</span><strong>${prep.mealEnabled ? '热食供应' : '无餐食'}</strong></div>
                <div class="bp-kv"><span>特技属性 PERK</span><strong>${(prep.model.skillName || '标准航班').replace(/^[^\w\u4e00-\u9fa5]+\s*/, '')}</strong></div>
              </div>

              <div class="bp-barcode-row">
                ${buildBarcodeSVG(230, 32)}
                <div class="bp-hologram">★ SKYLINE SECURITY VERIFIED</div>
              </div>
            </div>
          </div>

          <div class="bp-stub">
            <div class="bp-head-bar stub">
              <span>登机存根 · STUB</span>
            </div>
            <div class="bp-stub-body">
              <div class="bp-kv"><span>航班 FLIGHT</span><strong>${flNum}</strong></div>
              <div class="bp-kv"><span>航段 ROUTE</span><strong>${origCode} → ${destCode}</strong></div>
              <div class="bp-kv"><span>油量 / 票价</span><strong>${prep.totalFuelPct}% · $${prep.ticketPrice}</strong></div>
              <div class="bp-kv"><span>登机口 GATE</span><strong>${gateNum} · PRIORITY</strong></div>
              <div style="margin-top:4px;">${buildBarcodeSVG(148, 22)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="bp-skip-row">
        <span style="font-size:12px;font-weight:700;color:#94a3b8;">机票核验完毕后将自动前往廊桥登机</span>
        <button class="btn-action btn-blue-pill" id="btn-skip-ticket" type="button" style="padding:8px 18px;border-radius:10px;border:none;color:#fff;font-weight:800;cursor:pointer;background:#2563eb;">
          直接登机起飞 ⏭
        </button>
      </div>
    </div>
  `);

  const ticketEl = c.querySelector('#bp-ticket');
  const ledEl = c.querySelector('#bp-led');
  const statusEl = c.querySelector('#bp-status-text');
  let finished = false;
  const timers = [];

  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(t => clearTimeout(t));
    closeModal();
    onComplete();
  };

  c.querySelector('#btn-skip-ticket').onclick = () => {
    sound.playClick();
    finish();
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      ticketEl.classList.add('ejected');
      sound.playClick();
    });
  });

  timers.push(setTimeout(() => {
    if (finished) return;
    ledEl.className = 'bp-led scan';
    statusEl.textContent = '📡 登机口激光核验条形码中...';
    ticketEl.classList.add('scanning');
  }, 700));

  timers.push(setTimeout(() => {
    if (finished) return;
    ticketEl.classList.remove('scanning');
    ticketEl.classList.add('verified');
    ledEl.className = 'bp-led done';
    statusEl.textContent = '✅ 检票通过! 正在撕下副券存根并放行...';
    sound.playChime();
  }, 1500));

  timers.push(setTimeout(() => {
    if (finished) return;
    ticketEl.classList.add('torn');
    sound.playClick();
  }, 1820));

  timers.push(setTimeout(finish, 2500));
}
