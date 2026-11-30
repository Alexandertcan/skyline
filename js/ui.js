// UI Builders for Operations Center, Map Modal, Shop, Crew, Hubs, Bank, Settlement, and Menus

import {
  AIRCRAFT_MODELS,
  CITIES,
  CREW_MEMBERS,
  UPGRADE_DEFS,
  getCityById,
  getRouteDistanceKm,
  renderPlaneSVG
} from './data.js?v=20261130e';
import { GOALS, formatMoney } from './state.js?v=20261130e';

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
  const condClass = selected.condition >= 85 ? 'meter-green' : selected.condition >= 50 ? 'meter-orange' : 'meter-red';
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

      <div class="fault-status-pill ${hasFault ? 'fault-bad' : 'fault-ok'}">
        ${hasFault ? `⚠ ${selected.faults.length} 项故障待修` : '★ 无故障'}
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

export function openDestinationMapModal({ state, plane, readOnly = false, onSelectDest, onRefreshMissions }) {
  const model = AIRCRAFT_MODELS[plane.modelId];
  const origin = getCityById(plane.locationId);
  let activeRegion = origin.region;
  let pickedCityId = null;

  function render() {
    const citiesInRegion = CITIES.filter(c => c.region === activeRegion);
    const missionCityIds = new Set(state.missions.map(m => m.cityId));

    // Build SVG map
    const mapSvg = buildMapSVG({
      region: activeRegion,
      cities: citiesInRegion,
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

    const container = showModal(`
      <div class="modal-header blue">
        <span>🗺 ${readOnly ? '航线网络地图' : '选择目的地'}</span>
        <div class="map-tabs">
          <button class="map-tab ${activeRegion === 'archipelago' ? 'active' : ''}" data-reg="archipelago">群岛</button>
          <button class="map-tab ${activeRegion === 'mainland' ? 'active' : ''}" data-reg="mainland">大陆</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:13px;font-weight:700;color:#dbeafe;">${model.name} ${plane.tail} · 出发地 ${origin.name}</span>
          <button class="btn-pill btn-slate-pill" id="btn-map-close" type="button">关闭</button>
        </div>
      </div>
      <div class="modal-body">
        <div class="map-layout">
          <div class="map-svg-box">
            ${mapSvg}
            <div class="map-legend">
              <span>🟡 你的基地</span>
              <span>🔵 机场城市</span>
              <span>🕒 金色加急任务</span>
              <span>✈ 你的飞机</span>
            </div>
          </div>
          <div class="map-side-panel">
            ${
              pickedCity
                ? `
              <div>
                <h3 style="font-size:22px;font-weight:900;color:#0f172a;">${pickedCity.name}</h3>
                <p style="font-size:12px;color:#64748b;margin:4px 0 12px;">${pickedCity.desc}</p>
                <div style="display:flex;flex-direction:column;gap:8px;font-size:14px;font-weight:700;">
                  <div style="display:flex;justify-content:space-between;"><span>航程距离</span><span>${dist} 公里</span></div>
                  <div style="display:flex;justify-content:space-between;"><span>预计飞行</span><span>${estMin} 分钟</span></div>
                  <div style="display:flex;justify-content:space-between;"><span>地貌气候</span><span>${pickedCity.biome}</span></div>
                  <div style="display:flex;justify-content:space-between;"><span>参考票价</span><span>${formatMoney(Math.round(model.baseTicketPrice * (0.7 + dist / 800)))}</span></div>
                  ${
                    mission
                      ? `<div style="background:#fef3c7;color:#b45309;padding:8px;border-radius:8px;font-size:12px;">🕒 ${mission.title}<br/>额外奖励: +${formatMoney(mission.bonus)}</div>`
                      : ''
                  }
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${
                  readOnly
                    ? `<button class="btn-action btn-gray" id="btn-map-ok" type="button">了解</button>`
                    : inRange
                    ? `<button class="btn-action btn-green" id="btn-fly-here" type="button">✈ 飞往此地</button>`
                    : `<button class="btn-action btn-gray" disabled type="button">${
                        pickedCity.id === origin.id ? '当前所在机场' : `超出航程 (最大 ${model.rangeKm}km)`
                      }</button>`
                }
              </div>
            `
                : `
              <div style="margin:auto;text-align:center;color:#64748b;">
                <div style="font-size:42px;margin-bottom:8px;">📍</div>
                <div style="font-size:16px;font-weight:800;color:#1e293b;">点击一座城市</div>
                <div style="font-size:12px;margin-top:4px;">或金色任务图标查看航线</div>
              </div>
              <button class="btn-action btn-gold" id="btn-refresh-missions" type="button">🔄 刷新任务</button>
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
        pickedCityId = null;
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

function buildMapSVG({ region, cities, origin, planeModel, fleet, missionCityIds, pickedCityId, hubId }) {
  const isArch = region === 'archipelago';
  const landPath = isArch
    ? `<path d="M58 265 Q70 120 205 95 Q340 72 455 110 Q525 140 500 220 Q610 215 635 280 Q615 360 475 375 Q310 385 165 340 Q85 320 58 265 Z" fill="#82c96e" stroke="#5aa147" stroke-width="4"/>
       <path d="M540 122 Q580 75 645 96 Q670 135 620 165 Q560 170 540 122 Z" fill="#82c96e" stroke="#5aa147" stroke-width="3"/>
       <path d="M390 365 Q485 315 565 340 Q535 385 430 382 Z" fill="#e6c48a"/>
       <polygon points="240,210 268,165 296,210" fill="#8c7a6b"/>
       <polygon points="282,212 312,160 342,212" fill="#7a6859"/>
       <polygon points="326,212 355,168 384,212" fill="#8c7a6b"/>`
    : `<path d="M50 180 Q95 75 260 65 Q450 55 645 95 Q675 235 615 350 Q420 390 190 365 Q65 325 50 180 Z" fill="#7ec276" stroke="#53944b" stroke-width="4"/>
       <path d="M270 72 Q390 65 460 140 Q360 165 280 145 Z" fill="#eef6fb"/>
       <polygon points="335,130 365,82 395,130" fill="#cbd5e1"/>
       <polygon points="380,132 410,88 440,132" fill="#94a3b8"/>`;

  // Route lines from origin to reachable cities
  const routes = cities
    .filter(c => c.id !== origin.id && origin.region === region)
    .map(c => {
      const dist = getRouteDistanceKm(origin.id, c.id);
      const ok = dist <= planeModel.rangeKm;
      return `<line x1="${origin.x}" y1="${origin.y}" x2="${c.x}" y2="${c.y}" stroke="${ok ? 'rgba(255,255,255,0.65)' : 'rgba(239,68,68,0.35)'}" stroke-width="2" stroke-dasharray="6 5"/>`;
    })
    .join('');

  const nodes = cities
    .map(c => {
      const isHub = c.id === hubId;
      const isSelected = c.id === pickedCityId;
      const hasMission = missionCityIds.has(c.id);
      const planesHere = fleet.filter(p => p.locationId === c.id).length;
      const fill = isHub ? '#f5b922' : '#1d4ed8';
      return `
        <g data-city-id="${c.id}" style="cursor:pointer;">
          ${isSelected ? `<circle cx="${c.x}" cy="${c.y}" r="22" fill="none" stroke="#ffffff" stroke-width="3"/>` : ''}
          <circle cx="${c.x}" cy="${c.y}" r="14" fill="${fill}" stroke="#ffffff" stroke-width="2.5"/>
          <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">✈</text>
          ${hasMission ? `<circle cx="${c.x + 13}" cy="${c.y - 13}" r="8" fill="#fbbf24" stroke="#fff" stroke-width="1.5"/><text x="${c.x + 13}" y="${c.y - 9.5}" text-anchor="middle" fill="#78350f" font-size="9" font-weight="bold">🕒</text>` : ''}
          ${planesHere > 0 ? `<circle cx="${c.x - 13}" cy="${c.y - 12}" r="8" fill="#ef4444"/><text x="${c.x - 13}" y="${c.y - 8.5}" text-anchor="middle" fill="#fff" font-size="9" font-weight="bold">${planesHere}</text>` : ''}
          <rect x="${c.x - 28}" y="${c.y + 17}" width="56" height="17" rx="5" fill="rgba(15,23,42,0.78)"/>
          <text x="${c.x}" y="${c.y + 29}" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="bold">${c.name}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 700 410" width="100%" height="100%" style="display:block;background:#59aee8;">
      ${landPath}
      ${routes}
      ${nodes}
      <g transform="translate(650,340)">
        <circle r="16" fill="rgba(15,23,42,0.5)"/>
        <text y="-20" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">N</text>
        <polygon points="0,-12 4,0 0,-3 -4,0" fill="#ef4444"/>
        <polygon points="0,12 4,0 0,3 -4,0" fill="#fff"/>
      </g>
      <text x="580" y="380" fill="#0f172a" font-size="11" font-weight="bold">100 公里</text>
      <line x1="570" y1="386" x2="640" y2="386" stroke="#0f172a" stroke-width="3"/>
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
      return `
        <div class="catalog-card">
          <div>
            <h4>${m.name} <small style="color:#64748b;font-weight:700;">${m.category}</small></h4>
            <div style="margin:8px 0;text-align:center;">${renderPlaneSVG(m.id, 180)}</div>
            <p class="catalog-meta">${m.description}</p>
            <div style="margin-top:8px;font-size:12px;font-weight:700;color:#334155;">
              载客: ${m.seats} 座 · 航程: ${m.rangeKm} 公里 · 巡航: ${m.cruiseSpeed} 节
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
      <span>✈ 机队采购中心</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body">
      <div style="margin-bottom:12px;font-weight:800;">可用资金：<span class="text-green">${formatMoney(state.cash)}</span></div>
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
          <h4>${city.name} <small style="color:#64748b;">(${city.region === 'archipelago' ? '群岛' : '大陆'} · ${city.biome})</small></h4>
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

export function openBankModal(state, onTakeLoan, onRepayLoan) {
  const totalDebt = state.loans.reduce((s, l) => s + l.amount, 0);
  const c = showModal(`
    <div class="modal-header teal">
      <span>💳 航空商业银行</span>
      <button class="btn-pill btn-slate-pill" id="btn-close-modal" type="button">关闭</button>
    </div>
    <div class="modal-body">
      <div style="display:flex;justify-content:space-between;margin-bottom:16px;font-weight:800;">
        <span>公司资金：<strong class="text-green">${formatMoney(state.cash)}</strong></span>
        <span>当前总负债：<strong class="text-red">${formatMoney(totalDebt)}</strong></span>
      </div>
      <div class="catalog-grid">
        <div class="catalog-card">
          <h4>短期周转贷</h4>
          <p class="catalog-meta">贷款 $50,000（用于燃油、维修或购置小型机）</p>
          <button class="btn-action btn-green" id="loan-50k" type="button">申请 +$50,000</button>
        </div>
        <div class="catalog-card">
          <h4>机队扩充贷</h4>
          <p class="catalog-meta">贷款 $250,000（快速扩张大型宽体机队）</p>
          <button class="btn-action btn-green" id="loan-250k" type="button">申请 +$250,000</button>
        </div>
        <div class="catalog-card">
          <h4>偿还贷款</h4>
          <p class="catalog-meta">一次清偿全部未结清贷款，恢复良好信用。</p>
          <button class="btn-action ${totalDebt > 0 && state.cash >= totalDebt ? 'btn-gold' : 'btn-gray'}" id="loan-repay" ${totalDebt > 0 && state.cash >= totalDebt ? '' : 'disabled'} type="button">
            偿还 ${formatMoney(totalDebt)}
          </button>
        </div>
      </div>
    </div>
  `);
  c.querySelector('#btn-close-modal').onclick = closeModal;
  c.querySelector('#loan-50k').onclick = () => {
    onTakeLoan(50000);
    openBankModal(state, onTakeLoan, onRepayLoan);
  };
  c.querySelector('#loan-250k').onclick = () => {
    onTakeLoan(250000);
    openBankModal(state, onTakeLoan, onRepayLoan);
  };
  c.querySelector('#loan-repay').onclick = () => {
    onRepayLoan();
    openBankModal(state, onTakeLoan, onRepayLoan);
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
    { id: 'auto', icon: '🌐', name: '自动匹配', desc: '根据航线城市地貌与昼夜自动切换' },
    { id: 'coast', icon: '🌴', name: '阳光海岛', desc: '碧蓝晴空、热带棕榈与暖阳海岸' },
    { id: 'sunset', icon: '🌇', name: '金色日落', desc: '暮色晚霞、金色余晖与剪影天际线' },
    { id: 'night', icon: '🌃', name: '璀璨夜景', desc: '满天繁星、弯月、亮灯城市与跑道夜灯' },
    { id: 'snow', icon: '🏔', name: '雪域高原', desc: '雪顶山峰、雾凇松林与飘雪气候' },
    { id: 'desert', icon: '🏜', name: '黄金大漠', desc: '金色沙丘、暖色荒漠与绿洲棕榈' }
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
