// Main Game Controller: Screens, Flight Loop, Prep, Workshop, Controls, and Save Sync

import {
  AIRCRAFT_MODELS,
  CITIES,
  CREW_MEMBERS,
  UPGRADE_DEFS,
  getCityById,
  getRouteDistanceKm,
  renderPlaneSVG
} from './data.js?v=20261207b';
import { sound } from './audio.js?v=20261207b';
import { GOALS, formatMoney, inferLoanTier, loadState, resetState, saveState } from './state.js?v=20261207b';
import {
  computeFlightSettlement,
  computeGlideSlopeDots,
  createFlightSession,
  finishBoarding,
  getRemainingKm,
  getSignedRemainingKm,
  showRadio,
  startEngines,
  stepFlight
} from './physics.js?v=20261207b';
import { renderFlightFrame, renderWorkshopCanvas } from './renderer.js?v=20261207b';
import {
  closeModal,
  openBankModal,
  openBankNoticeModal,
  openBoardingPassCeremony,
  openBuyAircraftModal,
  openCrewModal,
  openDestinationMapModal,
  openGameMenuModal,
  openHubsModal,
  openSettingsModal,
  openSettlementModal,
  openSoundModal,
  openWelfareModal,
  renderOpsCenter,
  showModal
} from './ui.js?v=20261207b';

let state = loadState();
let currentScreen = 'ops';
let activePrep = null;
let activeFlight = null;
let activeWorkshopPlaneUid = null;
let repairAnim = { active: false, working: false, x: 0.05 };
let lastTick = performance.now();

// Screen switcher
function switchScreen(name) {
  currentScreen = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(`screen-${name}`).classList.add('active');
}

function getPlane(uid) {
  return state.fleet.find(p => p.uid === uid);
}

function pickBankCollateralPlane(preferKeepUid = null, preferAutoRoute = false) {
  if (state.fleet.length <= 1) return null;
  let candidates = state.fleet.filter(p => p.uid !== preferKeepUid);
  if (candidates.length === 0) candidates = [...state.fleet];
  if (preferAutoRoute) {
    const autoPlanes = candidates.filter(p => Boolean(p.autoRoute));
    if (autoPlanes.length > 0) candidates = autoPlanes;
  }
  const unselected = candidates.filter(p => p.uid !== state.selectedPlaneUid);
  const pool = unselected.length > 0 ? unselected : candidates;
  return pool[0];
}

function removePlaneFromFleet(uid) {
  state.fleet = state.fleet.filter(p => p.uid !== uid);
  if (!state.fleet.some(p => p.uid === state.selectedPlaneUid) && state.fleet.length > 0) {
    state.selectedPlaneUid = state.fleet[0].uid;
  }
}

export function processBankLoanFlightTick(preferKeepUid = null) {
  if (!state.loans || state.loans.length === 0) return [];
  const notices = [];
  if (!Array.isArray(state.bankHistory)) state.bankHistory = [];
  if (!Array.isArray(state.pendingBankNotices)) state.pendingBankNotices = [];

  for (const loan of state.loans) {
    loan.flightsElapsed = (loan.flightsElapsed || 0) + 1;
    const principal = loan.principal ?? loan.amount ?? 0;
    const tier = inferLoanTier(principal);
    const grace = loan.graceFlights ?? tier.graceFlights;
    const forceLimit = loan.forceSellFlights ?? tier.forceSellFlights;
    const loanName = loan.label || tier.label;

    // Stage 1: Over graceFlights (5 / 10 / 20) unpaid -> +20% overdue fee + seize 1 aircraft
    if (loan.flightsElapsed > grace && (loan.overdueStage || 0) < 1) {
      loan.overdueStage = 1;
      const fee = Math.round(principal * 0.20);
      loan.overdueFee = (loan.overdueFee || 0) + fee;
      loan.amount = principal + loan.overdueFee;

      const seized = pickBankCollateralPlane(preferKeepUid, false);
      if (seized) {
        const sm = AIRCRAFT_MODELS[seized.modelId];
        removePlaneFromFleet(seized.uid);
        const msg = `${loanName} 逾期超 ${grace} 趟：加收 +20% 逾期费 ${formatMoney(fee)}（现欠 ${formatMoney(loan.amount)}），并扣押 1 架飞机（${sm.name} ${seized.tail}）！`;
        notices.push(msg);
        state.bankHistory.push(msg);
      } else {
        const msg = `${loanName} 逾期超 ${grace} 趟：加收 +20% 逾期费 ${formatMoney(fee)}（现欠 ${formatMoney(loan.amount)}）；仅剩 1 架维持最低运营暂免扣押。`;
        notices.push(msg);
        state.bankHistory.push(msg);
      }
    }

    // Stage 2: Over forceSellFlights (15 / 20 / 30 incl. auto-route) unpaid -> sell aircraft at catalog sale price (model.price)
    if (loan.flightsElapsed > forceLimit && (loan.overdueStage || 0) < 2) {
      loan.overdueStage = 2;
      while (loan.amount > 0 && state.fleet.length > 1) {
        const target = pickBankCollateralPlane(preferKeepUid, true);
        if (!target) break;
        const tm = AIRCRAFT_MODELS[target.modelId];
        const salePrice = tm.price;
        const paid = Math.min(loan.amount, salePrice);
        loan.amount -= paid;
        const excess = salePrice - paid;
        if (excess > 0) state.cash += excess;
        const wasAuto = Boolean(target.autoRoute);
        removePlaneFromFleet(target.uid);
        const msg = `${loanName} 逾期超 ${forceLimit} 趟：按售价 ${formatMoney(salePrice)} 强制卖出${wasAuto ? '自动飞行中飞机 ' : ''}${tm.name} ${target.tail}，抵扣欠款 ${formatMoney(paid)}${excess > 0 ? `，余款 ${formatMoney(excess)} 已退回公司资金` : ''}！`;
        notices.push(msg);
        state.bankHistory.push(msg);
      }
      if (loan.amount > 0 && state.fleet.length === 1 && state.cash > 0) {
        const cashDeduct = Math.min(state.cash, loan.amount);
        state.cash -= cashDeduct;
        loan.amount -= cashDeduct;
        const msg = `${loanName} 逾期超 ${forceLimit} 趟：从公司账户划扣 ${formatMoney(cashDeduct)} 偿还剩余贷款。`;
        notices.push(msg);
        state.bankHistory.push(msg);
      }
    }
  }

  state.loans = state.loans.filter(l => l.amount > 0);
  state.bankHistory = state.bankHistory.slice(-15);
  if (notices.length > 0) {
    state.pendingBankNotices.push(...notices);
    sound.playWarning();
  }
  saveState(state);
  if (currentScreen === 'ops') {
    refreshOps();
  }
  return notices;
}

function flushBankNoticesIfSafe() {
  if (currentScreen !== 'ops') return;
  if (!state.pendingBankNotices || state.pendingBankNotices.length === 0) return;
  const overlay = document.getElementById('modal-overlay');
  if (overlay && !overlay.classList.contains('hidden')) return;
  const toShow = state.pendingBankNotices.splice(0, state.pendingBankNotices.length);
  saveState(state);
  openBankNoticeModal(toShow, () => refreshOps());
}

// =======================
// OPERATIONS CENTER
// =======================
function refreshOps() {
  renderOpsCenter(state, {
    onSelectPlane: (uid) => {
      sound.playClick();
      state.selectedPlaneUid = uid;
      saveState(state);
      refreshOps();
    },
    onOpenBuy: () => {
      sound.playClick();
      openBuyAircraftModal(state, handleBuyAircraft);
    },
    onFlyManual: (uid) => {
      sound.playClick();
      const plane = getPlane(uid);
      if (!plane) return;
      if (plane.condition < 25) {
        alert('飞机状态过低，请先前往维修车间检修！');
        return;
      }
      openDestinationMapModal({
        state,
        plane,
        onSelectDest: (destCity) => openFlightPrep(plane, destCity),
        onRefreshMissions: refreshMissions
      });
    },
    onToggleAutoRoute: (uid) => {
      sound.playClick();
      const plane = getPlane(uid);
      if (!plane) return;
      if (plane.autoRoute) {
        plane.autoRoute = null;
      } else {
        const model = AIRCRAFT_MODELS[plane.modelId];
        const candidates = CITIES.filter(
          c => c.id !== plane.locationId && getRouteDistanceKm(plane.locationId, c.id) <= model.rangeKm
        );
        const dest = candidates[0] || CITIES[0];
        plane.autoRoute = { destId: dest.id, timer: 0 };
      }
      saveState(state);
      refreshOps();
    },
    onOpenWorkshop: (uid) => {
      sound.playClick();
      openWorkshop(uid);
    },
    onToggleInsurance: (uid) => {
      sound.playClick();
      const plane = getPlane(uid);
      const model = AIRCRAFT_MODELS[plane.modelId];
      if (!plane || plane.insured) return;
      if (state.cash < model.insuranceCost) {
        alert('资金不足，无法投保！');
        return;
      }
      state.cash -= model.insuranceCost;
      plane.insured = true;
      saveState(state);
      refreshOps();
    },
    onSellPlane: (uid) => {
      if (state.fleet.length <= 1) {
        alert('至少需要保留 1 架飞机维持运营！');
        return;
      }
      const plane = getPlane(uid);
      const model = AIRCRAFT_MODELS[plane.modelId];
      const refund = Math.round(model.price * 0.6 * (plane.condition / 100));
      if (confirm(`确定以 ${formatMoney(refund)} 出售 ${model.name} ${plane.tail} 吗？`)) {
        state.cash += refund;
        state.fleet = state.fleet.filter(p => p.uid !== uid);
        state.selectedPlaneUid = state.fleet[0].uid;
        saveState(state);
        refreshOps();
      }
    }
  });
}

function handleBuyAircraft(modelId) {
  const m = AIRCRAFT_MODELS[modelId];
  if (!m || state.cash < m.price) return;
  state.cash -= m.price;
  const tailNum = state.nextTailNum++;
  const newPlane = {
    uid: `plane_${tailNum}_${Date.now()}`,
    modelId,
    tail: `#${tailNum}`,
    locationId: state.hubCityId,
    condition: 100,
    fuel: 100,
    insured: false,
    flights: 0,
    passengersCarried: 0,
    upgrades: [],
    faults: [],
    autoRoute: null
  };
  state.fleet.push(newPlane);
  state.selectedPlaneUid = newPlane.uid;
  sound.playSuccess();
  saveState(state);
  refreshOps();
}

function refreshMissions() {
  const pool = CITIES.filter(c => c.id !== state.hubCityId);
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 2);
  state.missions = shuffled.map(c => ({
    cityId: c.id,
    bonus: 10000 + Math.round(Math.random() * 12000),
    title: `${c.name}加急专班`
  }));
  saveState(state);
}

// =======================
// REPAIR WORKSHOP
// =======================
function openWorkshop(planeUid) {
  activeWorkshopPlaneUid = planeUid;
  repairAnim = { active: false, working: false, x: 0.05 };
  document.getElementById('workshop-status-banner').classList.add('hidden');
  document.getElementById('workshop-clean-modal').classList.add('hidden');
  switchScreen('workshop');
  renderWorkshopUI();
}

function renderWorkshopUI() {
  const plane = getPlane(activeWorkshopPlaneUid);
  if (!plane) return;
  const model = AIRCRAFT_MODELS[plane.modelId];

  document.getElementById('workshop-plane-name').textContent = `${model.name} ${plane.tail}`;
  document.getElementById('workshop-cash').textContent = formatMoney(state.cash);

  // Upgrades list
  const upgList = document.getElementById('workshop-upgrades-list');
  upgList.innerHTML = '';
  for (const upg of UPGRADE_DEFS) {
    const installed = plane.upgrades.includes(upg.id);
    const row = document.createElement('div');
    row.className = 'ws-item';
    row.innerHTML = `
      <div class="ws-item-info">
        <div class="ws-name">${upg.name}</div>
        <div class="ws-desc">${upg.desc}</div>
      </div>
      <button class="ws-btn ${installed ? 'installed' : ''}" ${installed || state.cash < upg.cost ? 'disabled' : ''}>
        ${installed ? '已安装' : `安装<br/>${formatMoney(upg.cost)}`}
      </button>
    `;
    row.querySelector('button').onclick = () => {
      if (installed || state.cash < upg.cost) return;
      state.cash -= upg.cost;
      plane.upgrades.push(upg.id);
      sound.playSuccess();
      saveState(state);
      renderWorkshopUI();
    };
    upgList.appendChild(row);
  }

  // Faults list
  const faultList = document.getElementById('workshop-faults-list');
  faultList.innerHTML = '';
  if (plane.faults.length === 0 && plane.condition >= 98) {
    faultList.innerHTML = `<div style="text-align:center;color:#16a34a;font-weight:800;padding:12px;">★ 飞机状态良好，无故障</div>`;
  } else {
    const faults = plane.faults.length
      ? plane.faults
      : [{ id: 'airframe', name: '常规机体保养', condition: plane.condition, cost: Math.round((100 - plane.condition) * 45) }];
    const hasEng = state.hiredCrew.includes('engineer_zhou');
    faults.forEach((f, idx) => {
      const actualCost = hasEng ? Math.round(f.cost * 0.85) : f.cost;
      const row = document.createElement('div');
      row.className = 'ws-item';
      row.innerHTML = `
        <div class="ws-item-info">
          <div class="ws-name">🔧 ${f.name} (${f.condition}%)</div>
          <div class="ws-cost">${formatMoney(actualCost)}</div>
        </div>
        <button class="ws-btn" ${state.cash < actualCost || repairAnim.active ? 'disabled' : ''}>维修</button>
      `;
      row.querySelector('button').onclick = () => startRepairSequence(plane, f, idx, actualCost);
      faultList.appendChild(row);
    });
  }
}

function startRepairSequence(plane, fault, idx, cost) {
  if (state.cash < cost || repairAnim.active) return;
  const model = AIRCRAFT_MODELS[plane.modelId];
  state.cash -= cost;
  saveState(state);
  sound.playClick();

  const banner = document.getElementById('workshop-status-banner');
  banner.classList.remove('hidden');
  banner.textContent = `维修人员正在接收: ${fault.name} (${fault.condition}%)`;

  repairAnim = { active: true, working: false, x: 0.08 };
  renderWorkshopUI();

  const walkTimer = setInterval(() => {
    repairAnim.x += 0.015;
    if (repairAnim.x >= 0.44) {
      clearInterval(walkTimer);
      repairAnim.working = true;
      banner.textContent = `维修中: ${fault.name} (${fault.condition}%)...`;
      setTimeout(() => {
        repairAnim.working = false;
        repairAnim.active = false;
        if (plane.faults.length > 0) plane.faults.splice(idx, 1);
        plane.condition = 100;
        saveState(state);
        sound.playSuccess();
        banner.textContent = `维修完成! ${model.name} ${plane.tail} 已恢复如新`;
        renderWorkshopUI();
        if (plane.faults.length === 0) {
          document.getElementById('workshop-clean-modal').classList.remove('hidden');
        }
      }, 1800);
    }
  }, 40);
}

// =======================
// FLIGHT PREP
// =======================
function openFlightPrep(plane, destCity) {
  const model = AIRCRAFT_MODELS[plane.modelId];
  const origin = getCityById(plane.locationId);
  const distKm = getRouteDistanceKm(origin.id, destCity.id);
  const reqFuel = Math.min(96, Math.max(22, Math.ceil(distKm * model.fuelBurnFactor + 8)));
  const existingFuel = Math.min(100, Math.round(plane.fuel));
  const initialTargetFuel = Math.max(existingFuel, Math.min(100, reqFuel + 25));
  const basePrice = Math.round(model.baseTicketPrice * (0.72 + distKm / 900) * destCity.demand);
  const rw = state.settings?.randomWeather !== false;
  let windKt = 4;
  let wetRunway = false;
  let timeOfDay = 'day';
  let weatherType = 'clear';

  if (rw) {
    windKt = Math.round((Math.random() - 0.35) * 28);
    const times = ['dawn', 'day', 'dusk', 'night'];
    timeOfDay = times[Math.floor(Math.random() * times.length)];
    const wRoll = Math.random();
    if (destCity.biome === '雪山' && wRoll < 0.72) {
      weatherType = 'snow';
      wetRunway = true;
    } else if ((destCity.name === '风城' || destCity.biome === '海岸' || destCity.biome === '岛屿') && wRoll < 0.52) {
      weatherType = Math.random() < 0.5 ? 'rain' : 'storm';
      wetRunway = true;
    } else if (wRoll < 0.25 || destCity.biome === '峡谷') {
      weatherType = 'windy';
    }
  } else {
    const calmTimes = ['dawn', 'day'];
    timeOfDay = calmTimes[Math.floor(Math.random() * calmTimes.length)];
  }

  activePrep = {
    plane,
    model,
    origin,
    dest: destCity,
    distanceKm: distKm,
    reqFuelPct: reqFuel,
    existingFuelPct: existingFuel,
    totalFuelPct: initialTargetFuel,
    baseTicketPrice: basePrice,
    ticketPrice: basePrice,
    mealEnabled: true,
    timeOfDay,
    windKt,
    wetRunway,
    weatherType,
    mission: state.missions.find(m => m.cityId === destCity.id) || null
  };

  switchScreen('prep');
  renderPrepUI();
}

function renderPrepUI() {
  const p = activePrep;
  if (!p) return;
  const { model, origin, dest } = p;

  document.getElementById('prep-plane-svg').innerHTML = renderPlaneSVG(model.id, 100);
  document.getElementById('prep-plane-label').textContent = `${model.name} ${p.plane.tail}${model.skillName ? ` · ${model.skillName}` : ''}`;
  document.getElementById('prep-route-title').textContent = `${origin.name} → ${dest.name}`;
  document.getElementById('prep-dist').textContent = `📏 ${p.distanceKm} 公里`;
  document.getElementById('prep-time').textContent = `⏱ ${(p.distanceKm / 160).toFixed(1)} 分钟`;
  document.getElementById('prep-biome').textContent = `🗺 ${origin.biome} → ${dest.biome}`;

  // Ticket price & demand
  const priceRatio = p.ticketPrice / Math.max(1, p.baseTicketPrice);
  const loadFactor = Math.max(0.2, Math.min(1.0, 0.78 - (priceRatio - 1) * 1.15));
  const passengers = Math.max(1, Math.round(model.seats * loadFactor));
  p.passengers = passengers;

  document.getElementById('prep-ticket-price').textContent = `$${p.ticketPrice}`;
  document.getElementById('prep-price-note').textContent =
    priceRatio === 1 ? '航线原价' : priceRatio > 1 ? '溢价（客座率下降）' : '优惠票价（高上座率）';
  document.getElementById('prep-pax-bar').style.width = `${Math.round((passengers / model.seats) * 100)}%`;
  document.getElementById('prep-pax-count').textContent = `${passengers} / ${model.seats} 名乘客`;

  const mealCost = p.mealEnabled ? passengers * 5 : 0;
  p.mealCost = mealCost;
  const mealBtn = document.getElementById('btn-toggle-meal');
  mealBtn.classList.toggle('active', p.mealEnabled);
  mealBtn.textContent = p.mealEnabled
    ? `🍽 已包含餐食 · 费用 $${mealCost} 供应餐食`
    : '🍽 不提供机上餐食（点击开启）';

  const ticketIncome = passengers * p.ticketPrice;
  document.getElementById('prep-ticket-income').textContent = `+${formatMoney(ticketIncome)}`;

  // Fuel
  const addedPct = Math.max(0, p.totalFuelPct - p.existingFuelPct);
  const fuelCost = Math.round((addedPct / 100) * model.fuelCostFull);
  p.fuelCost = fuelCost;

  document.getElementById('prep-fuel-req-tag').textContent = `所需: ${p.reqFuelPct}%`;
  document.getElementById('prep-fuel-req-tag').style.left = `${p.reqFuelPct}%`;
  document.getElementById('prep-fuel-marker').style.left = `${p.reqFuelPct}%`;
  document.getElementById('prep-fuel-existing').style.width = `${p.existingFuelPct}%`;
  document.getElementById('prep-fuel-added').style.left = `${p.existingFuelPct}%`;
  document.getElementById('prep-fuel-added').style.width = `${addedPct}%`;
  document.getElementById('prep-fuel-pct').textContent = `${p.totalFuelPct}%`;
  document.getElementById('prep-fuel-cost').textContent = `-${formatMoney(fuelCost)}`;

  // Weather, Elevation & Dynamic Time-of-Day
  const todNames = { dawn: '🌅 黎明', day: '☀ 白天', dusk: '🌇 黄昏', night: '🌙 夜晚' };
  const todOrder = ['dawn', 'day', 'dusk', 'night'];
  const nextTod = todOrder[(todOrder.indexOf(p.timeOfDay) + 1) % todOrder.length];
  const todLabel = `${todNames[p.timeOfDay] || '☀ 白天'} → ${todNames[nextTod]}`;
  const elevLabel = `⛰ 机场海拔 ${origin.elevationFt || 0} ft → ${dest.elevationFt || 0} ft`;
  const windLabel = p.windKt >= 0 ? `🌬 顺风 ${p.windKt} 节` : `🌬 逆风 ${Math.abs(p.windKt)} 节`;
  const arriveLabel =
    p.weatherType === 'snow'
      ? '❄ 沿途及抵达降雪，跑道湿滑'
      : p.weatherType === 'storm'
      ? '⛈ 沿途可能遇局部雷雨与阵风'
      : p.wetRunway
      ? '🌧 抵达时有雨，跑道湿滑'
      : p.weatherType === 'windy'
      ? '💨 强风切变预警'
      : '⛅ 沿途气候多变，整体适航';
  document.getElementById('prep-weather-list').innerHTML = `
    <li>${todLabel}</li>
    <li>${elevLabel}</li>
    <li>${windLabel}</li>
    <li>${arriveLabel}</li>
    ${
      p.plane.condition < 40
        ? `<li style="color:#dc2626;font-weight:900;">🚨 危险: 机体维修仅 ${p.plane.condition}% (<40%)，执飞极易发生空中故障坠毁!</li>`
        : ''
    }
    ${p.mission ? `<li style="color:#b45309;">🕒 加急任务奖励 +${formatMoney(p.mission.bonus)}</li>` : ''}
  `;

  p.crewCost = model.crewCost;
  p.landingFee = dest.landingFee;
  document.getElementById('prep-crew-cost').textContent = `-${formatMoney(p.crewCost)}`;
  document.getElementById('prep-dest-name').textContent = dest.name;
  document.getElementById('prep-landing-fee').textContent = `-${formatMoney(p.landingFee)}`;

  const netProfit = ticketIncome + (p.mission ? p.mission.bonus : 0) - fuelCost - p.crewCost - mealCost - p.landingFee;
  const profitEl = document.getElementById('prep-net-profit');
  profitEl.textContent = `${netProfit >= 0 ? '+' : ''}${formatMoney(netProfit)}`;
  profitEl.className = `val ${netProfit >= 0 ? 'text-green' : 'text-red'}`;
  document.getElementById('prep-cash').textContent = formatMoney(state.cash);

  const launchBtn = document.getElementById('btn-prep-launch');
  launchBtn.disabled = p.totalFuelPct < p.reqFuelPct || state.cash < fuelCost;
  if (p.totalFuelPct < p.reqFuelPct) {
    launchBtn.textContent = '燃油不足';
  } else {
    launchBtn.textContent = '🎫 出票检票并起飞';
  }
}

// =======================
// LAUNCH & IN-FLIGHT HUD
// =======================
function launchFlight() {
  const p = activePrep;
  if (!p || p.totalFuelPct < p.reqFuelPct) return;
  if (state.cash < p.fuelCost) {
    alert('资金不足以加注燃油！');
    return;
  }
  state.cash -= p.fuelCost;
  p.plane.fuel = p.totalFuelPct;
  saveState(state);

  activeFlight = createFlightSession({
    plane: p.plane,
    model: p.model,
    origin: p.origin,
    dest: p.dest,
    flightConfig: p,
    hiredCrew: state.hiredCrew,
    mission: p.mission,
    settings: state.settings
  });

  switchScreen('flight');
  syncFlightControlsUI();
}

function syncFlightControlsUI() {
  const sim = activeFlight;
  if (!sim) return;

  // Center CTAs
  const boardingLbl = document.getElementById('boarding-label');
  const skipBtn = document.getElementById('btn-skip-boarding');
  const startBtn = document.getElementById('btn-start-engine');

  if (sim.phase === 'boarding') {
    boardingLbl.classList.remove('hidden');
    skipBtn.classList.remove('hidden');
    startBtn.classList.add('hidden');
    boardingLbl.textContent = `正在登机：${sim.passengers} 名乘客...`;
  } else if (sim.phase === 'ready') {
    boardingLbl.classList.add('hidden');
    skipBtn.classList.add('hidden');
    startBtn.classList.remove('hidden');
  } else {
    boardingLbl.classList.add('hidden');
    skipBtn.classList.add('hidden');
    startBtn.classList.add('hidden');
  }

  // Telemetry (show barometric altitude + ground clearance AGL when over elevated terrain)
  const altStr = Math.round(sim.altitude).toLocaleString('en-US');
  const groundEl = sim.groundElevFt || 0;
  document.getElementById('hud-altitude').textContent =
    groundEl >= 60 ? `${altStr} 英尺 (地面 ${groundEl})` : `${altStr} 英尺`;
  const vs = Math.round(sim.vspeed);
  document.getElementById('hud-vspeed').textContent = `${vs > 0 ? '+' : ''}${vs} 英尺/分`;
  document.getElementById('hud-fuel-fill').style.width = `${Math.max(0, Math.min(100, sim.fuel))}%`;

  // Route bar endpoints ALWAYS stay fixed (origin -> dest); turnaround flips plane heading & velocity
  document.getElementById('hud-route-cities').textContent = `${sim.origin.name} → ${sim.dest.name}`;

  const signedRemKm = getSignedRemainingKm(sim);
  const rawProgress = (sim.traveledKm / Math.max(1, sim.totalDistKm)) * 100;
  const fillPct = Math.max(0, Math.min(100, rawProgress));
  const markerPct = Math.max(1, Math.min(99, rawProgress));

  const fillEl = document.getElementById('hud-route-fill');
  fillEl.style.width = `${fillPct}%`;
  fillEl.style.background = signedRemKm < 0 ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : '';
  const markerEl = document.getElementById('hud-route-marker');
  markerEl.style.left = `${markerPct}%`;
  markerEl.style.transform = sim.headingReversed
    ? 'translate(-50%, -50%) scaleX(-1)'
    : 'translate(-50%, -50%)';
  const distEl = document.getElementById('hud-dist-rem');
  if (signedRemKm < 0) {
    const over = Math.abs(signedRemKm);
    distEl.textContent = `超出 +${over < 10 ? over.toFixed(1) : Math.round(over)} 公里`;
    distEl.style.color = '#fbbf24';
  } else if (sim.traveledKm < 0) {
    distEl.textContent = `距终点 ${Math.round(signedRemKm)} 公里`;
    distEl.style.color = '#fbbf24';
  } else {
    distEl.textContent = `${Math.round(signedRemKm)} 公里`;
    distEl.style.color = '';
  }

  // Satisfaction
  const sat = Math.round(sim.satisfaction);
  document.getElementById('hud-sat-pct').textContent = `${sat}%`;
  document.getElementById('hud-sat-emoji').textContent = sat >= 75 ? '😄' : sat >= 45 ? '😐' : '😟';

  // Glide slope PAPI
  const gsBox = document.getElementById('hud-glideslope');
  const whiteCount = sim.hasTakenOff ? computeGlideSlopeDots(sim) : null;
  if (whiteCount === null) {
    gsBox.classList.add('hidden');
  } else {
    gsBox.classList.remove('hidden');
    const dots = document.querySelectorAll('#gs-dots .gs-dot');
    dots.forEach((d, idx) => {
      d.className = `gs-dot ${idx < whiteCount ? 'white' : 'red'}`;
    });
  }

  // Emergency timer
  const emEl = document.getElementById('hud-emergency-timer');
  if (sim.emergencyActive) {
    emEl.classList.remove('hidden');
    document.getElementById('emergency-sec').textContent = Math.ceil(sim.emergencyTimer);
  } else {
    emEl.classList.add('hidden');
  }

  // Random challenge pill
  const chEl = document.getElementById('hud-challenge-pill');
  if (chEl) {
    if (sim.activeChallenge) {
      chEl.classList.remove('hidden');
      const ch = sim.activeChallenge;
      const bonusStr = Number(ch.bonus || 0).toLocaleString();
      let statusTxt = '';
      let isDone = Boolean(ch.done);
      if (ch.type === 'atc_corridor') {
        statusTxt = ch.done ? `✓ +$${bonusStr}` : `${Math.floor(ch.progress || 0)}/20s`;
      } else if (ch.type === 'medical') {
        isDone = sim.emergencyTimer > 0 && ch.done;
        statusTxt = sim.emergencyTimer > 0 ? `剩余 ${Math.ceil(sim.emergencyTimer)}s · +$${bonusStr}` : '已超时';
      } else {
        statusTxt = ch.done ? `安全着陆 +$${bonusStr}` : `奖励 +$${bonusStr}`;
      }
      chEl.textContent = `🎯 ${ch.title} · ${statusTxt}`;
      chEl.classList.toggle('done', isDone);
    } else {
      chEl.classList.add('hidden');
    }
  }

  // Radio & Warning banners
  const radioEl = document.getElementById('flight-radio-banner');
  if (sim.radioText) {
    radioEl.classList.remove('hidden');
    radioEl.textContent = sim.radioText;
  } else {
    radioEl.classList.add('hidden');
  }

  const warnEl = document.getElementById('flight-warning-banner');
  if (sim.warningText) {
    warnEl.classList.remove('hidden');
    warnEl.textContent = sim.warningText;
  } else {
    warnEl.classList.add('hidden');
  }

  // Sliders
  document.getElementById('val-thrust').textContent = `${Math.round(sim.thrust)}%`;
  document.getElementById('fill-thrust').style.height = `${sim.thrust}%`;
  document.getElementById('thumb-thrust').style.bottom = `${sim.thrust}%`;

  document.getElementById('val-spoiler').textContent = `${Math.round(sim.spoilers)}%`;
  document.getElementById('fill-spoiler').style.height = `${sim.spoilers}%`;
  document.getElementById('thumb-spoiler').style.bottom = `${sim.spoilers}%`;

  // System buttons
  const mealBtn = document.getElementById('btn-sys-meal');
  mealBtn.disabled = !sim.mealEnabled || sim.mealState !== 'idle' || sim.altitude < 2200;
  mealBtn.className = `sys-circle-btn ${sim.mealState === 'serving' ? 'active-teal' : sim.mealState === 'done' ? 'active-green' : ''}`;

  const sbBtn = document.getElementById('btn-sys-seatbelt');
  sbBtn.className = `sys-circle-btn ${sim.seatbeltOn ? 'active-yellow' : ''}`;

  const uturnBtn = document.getElementById('btn-sys-uturn');
  if (uturnBtn) {
    uturnBtn.className = `sys-circle-btn ${sim.headingReversed ? 'active-teal' : 'sys-blue'}`;
  }

  const flapsBtn = document.getElementById('btn-sys-flaps');
  flapsBtn.className = `sys-circle-btn ${sim.flapsOn ? 'active-green' : ''}`;

  const gearBtn = document.getElementById('btn-sys-gear');
  gearBtn.className = `sys-circle-btn ${sim.gearDown ? 'active-green' : ''}`;

  const brakeBtn = document.getElementById('btn-sys-brake');
  brakeBtn.className = `sys-circle-btn ${sim.brakesOn ? 'active-red' : ''}`;

  const lightsBtn = document.getElementById('btn-sys-lights');
  lightsBtn.className = `sys-circle-btn ${sim.lightsOn ? 'active-amber' : ''}`;

  const apBtn = document.getElementById('btn-sys-autopilot');
  apBtn.disabled = !sim.hasAutopilot || !sim.hasTakenOff;
  apBtn.className = `sys-circle-btn ${sim.autopilotOn ? 'active-teal' : ''}`;

  const speedBtn = document.getElementById('btn-sim-speed');
  speedBtn.textContent = `${sim.simSpeed}x`;
  speedBtn.classList.toggle('fast', sim.simSpeed > 1);
}

let settlementShown = false;

function handleFlightEnd(sim) {
  if (settlementShown) return;
  settlementShown = true;
  const settlement = computeFlightSettlement(sim);
  const plane = sim.plane;

  if (settlement.crashed) {
    // Deduct cash & reset rep on crash, destroy uninsured plane or pay out insured plane
    const netCashChange = settlement.ticketRevenue - settlement.crewCost - settlement.mealExpense - settlement.injuryCost + settlement.insurancePayout;
    state.cash = Math.max(0, state.cash + netCashChange);
    state.reputation = Math.max(0, state.reputation + settlement.repChange);

    if (!plane.insured) {
      if (state.fleet.length > 1) {
        state.fleet = state.fleet.filter(p => p.uid !== plane.uid);
        state.selectedPlaneUid = state.fleet[0].uid;
      } else {
        // Keep last plane damaged at hub so player isn't soft-locked
        plane.condition = 30;
        plane.faults = [{ id: 'airframe', name: '机身严重损毁', condition: 30, cost: 4500 }];
        plane.fuel = 20;
      }
    } else {
      plane.insured = false;
      plane.condition = 100;
      plane.faults = [];
      plane.fuel = 50;
    }
  } else {
    const postCashGain =
      settlement.ticketRevenue +
      settlement.missionBonus +
      (settlement.challengeBonus || 0) -
      settlement.crewCost -
      settlement.mealExpense -
      settlement.injuryCost -
      settlement.landingFee;
    state.cash += postCashGain;
    state.reputation = Math.min(100, state.reputation + settlement.repChange);
    plane.locationId = settlement.landedCity.id;
    plane.fuel = Math.max(5, Math.round(sim.fuel));
    plane.condition = Math.max(10, plane.condition - settlement.wear);
    plane.flights += 1;
    plane.passengersCarried += settlement.isDivert ? 0 : sim.passengers;
    if (plane.condition < 82 && plane.faults.length === 0) {
      plane.faults.push({
        id: 'airframe',
        name: plane.condition < 40 ? '高危结构/引擎疲劳 (<40%)' : '机身和结构',
        condition: plane.condition,
        cost: Math.round((100 - plane.condition) * (sim.model.decks === 2 ? 160 : 30))
      });
    } else if (plane.condition < 40 && plane.faults.length > 0) {
      plane.faults[0].condition = plane.condition;
      plane.faults[0].name = '高危结构/引擎疲劳 (<40%)';
    }
    if (settlement.missionBonus > 0) {
      refreshMissions();
    }
  }

  processBankLoanFlightTick(plane ? plane.uid : null);
  saveState(state);

  openSettlementModal(
    settlement,
    state,
    () => {
      activeFlight = null;
      settlementShown = false;
      sound.stopAllLoops();
      switchScreen('ops');
      refreshOps();
      flushBankNoticesIfSafe();
    },
    () => {
      state.cash += settlement.salvageValue;
      saveState(state);
    }
  );
}

// =======================
// WIRE ALL EVENT HANDLERS
// =======================
function bindSlider(trackId, onChange) {
  const track = document.getElementById(trackId);
  let dragging = false;

  const updateFromClientY = (clientY) => {
    const rect = track.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    onChange(Math.max(0, Math.min(100, Math.round(ratio * 100))));
  };

  track.addEventListener('pointerdown', (e) => {
    dragging = true;
    track.setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  });
  track.addEventListener('pointermove', (e) => {
    if (dragging) updateFromClientY(e.clientY);
  });
  track.addEventListener('pointerup', () => { dragging = false; });
  track.addEventListener('pointercancel', () => { dragging = false; });
}

function updateSoundButtonLabel() {
  const label = sound.mode === 'realistic' ? '🎧 音效: 1:1真机' : sound.mode === 'arcade' ? '🎵 音效: 经典' : '🔇 音效: 静音';
  const opsBtn = document.getElementById('btn-sound-toggle');
  if (opsBtn) opsBtn.textContent = label;
  const flBtn = document.getElementById('btn-flight-sound');
  if (flBtn) flBtn.textContent = sound.mode === 'muted' ? '🔇' : '🎧';
}

function initEventHandlers() {
  updateSoundButtonLabel();

  const openAppSettings = (onClose) => {
    openSettingsModal(
      state.settings,
      () => {
        saveState(state);
        if (activeFlight) {
          activeFlight.themeSetting = state.settings.theme;
          activeFlight.randomWeather = state.settings.randomWeather;
          activeFlight.randomChallenges = state.settings.randomChallenges;
        }
      },
      onClose
    );
  };

  // Theme & Random Weather/Challenges Settings (Operations Center & In-Flight)
  document.getElementById('btn-ops-settings').onclick = () => {
    sound.playClick();
    openAppSettings();
  };
  document.getElementById('btn-flight-settings').onclick = () => {
    if (!activeFlight) return;
    activeFlight.paused = true;
    sound.playClick();
    openAppSettings(() => {
      if (activeFlight) activeFlight.paused = false;
    });
  };

  // Sound selector modal (Operations Center & In-Flight)
  document.getElementById('btn-sound-toggle').onclick = () => {
    sound.playClick();
    openSoundModal(sound, updateSoundButtonLabel);
  };
  document.getElementById('btn-flight-sound').onclick = () => {
    if (!activeFlight) return;
    activeFlight.paused = true;
    sound.playClick();
    openSoundModal(sound, updateSoundButtonLabel, () => {
      if (activeFlight) activeFlight.paused = false;
    });
  };

  // Pagination
  document.getElementById('btn-page-prev').onclick = () => {
    sound.playClick();
    if (state.hangarPage > 0) state.hangarPage--;
    refreshOps();
  };
  document.getElementById('btn-page-next').onclick = () => {
    sound.playClick();
    const maxPage = Math.max(0, Math.ceil(state.fleet.length / 6) - 1);
    if (state.hangarPage < maxPage) state.hangarPage++;
    refreshOps();
  };

  // Header buttons
  document.getElementById('btn-welfare').onclick = () => {
    sound.playClick();
    openWelfareModal(state, handleClaimGoal, handleClaimBonus);
  };
  document.getElementById('btn-menu').onclick = () => {
    sound.playClick();
    openGameMenuModal({
      inFlight: false,
      onOpenSettings: () => openAppSettings(),
      onResetSave: () => {
        state = resetState();
        refreshOps();
      }
    });
  };

  // Bottom bar
  document.querySelectorAll('.ops-bottom-bar .nav-btn').forEach(btn => {
    btn.onclick = () => {
      sound.playClick();
      const act = btn.dataset.action;
      if (act === 'buy') openBuyAircraftModal(state, handleBuyAircraft);
      else if (act === 'map') {
        const plane = getPlane(state.selectedPlaneUid) || state.fleet[0];
        openDestinationMapModal({
          state,
          plane,
          readOnly: true,
          onSelectDest: () => {},
          onRefreshMissions: refreshMissions
        });
      } else if (act === 'crew') {
        openCrewModal(state, (crewId) => {
          const member = CREW_MEMBERS.find(m => m.id === crewId);
          if (!member || state.hiredCrew.includes(crewId) || state.cash < member.cost) return;
          state.cash -= member.cost;
          state.hiredCrew.push(crewId);
          sound.playSuccess();
          saveState(state);
          refreshOps();
        });
      } else if (act === 'hubs') {
        openHubsModal(state, (hubId) => {
          const city = getCityById(hubId);
          if (!state.unlockedHubs.includes(hubId)) {
            if (state.cash < city.hubPrice) return;
            state.cash -= city.hubPrice;
            state.unlockedHubs.push(hubId);
          }
          state.hubCityId = hubId;
          sound.playSuccess();
          saveState(state);
          refreshOps();
        });
      } else if (act === 'bank') {
        openBankModal(
          state,
          (amt, meta = {}) => {
            const tier = inferLoanTier(amt);
            state.cash += amt;
            state.loans.push({
              id: `loan_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
              label: meta.label || tier.label,
              principal: amt,
              overdueFee: 0,
              amount: amt,
              graceFlights: meta.graceFlights ?? tier.graceFlights,
              forceSellFlights: meta.forceSellFlights ?? tier.forceSellFlights,
              flightsElapsed: 0,
              overdueStage: 0
            });
            sound.playSuccess();
            saveState(state);
            refreshOps();
          },
          () => {
            const debt = state.loans.reduce((s, l) => s + l.amount, 0);
            if (state.cash < debt || debt <= 0) return;
            state.cash -= debt;
            state.loans = [];
            sound.playSuccess();
            saveState(state);
            refreshOps();
          },
          (loanId) => {
            const idx = state.loans.findIndex(l => l.id === loanId);
            if (idx < 0) return;
            const loan = state.loans[idx];
            if (state.cash < loan.amount) return;
            state.cash -= loan.amount;
            state.loans.splice(idx, 1);
            sound.playSuccess();
            saveState(state);
            refreshOps();
          }
        );
      } else if (act === 'repair') {
        openWorkshop(state.selectedPlaneUid || state.fleet[0].uid);
      } else if (act === 'bonus') {
        handleClaimBonus();
      }
    };
  });

  // Workshop return buttons (top-left, top-right, bottom FAB, and post-repair card)
  const returnToOpsFromWorkshop = () => {
    sound.playClick();
    switchScreen('ops');
    refreshOps();
  };
  document.getElementById('btn-workshop-back').onclick = returnToOpsFromWorkshop;
  document.getElementById('btn-workshop-back-top').onclick = returnToOpsFromWorkshop;
  document.getElementById('btn-workshop-back-bottom').onclick = returnToOpsFromWorkshop;
  document.getElementById('btn-workshop-done').onclick = returnToOpsFromWorkshop;

  // Flight Prep buttons
  document.getElementById('btn-prep-back').onclick = () => {
    sound.playClick();
    switchScreen('ops');
    refreshOps();
  };
  document.getElementById('btn-prep-change-dest').onclick = () => {
    sound.playClick();
    openDestinationMapModal({
      state,
      plane: activePrep.plane,
      onSelectDest: (destCity) => openFlightPrep(activePrep.plane, destCity),
      onRefreshMissions: refreshMissions
    });
  };
  document.getElementById('btn-price-minus').onclick = () => {
    sound.playClick();
    const step = Math.max(10, Math.round(activePrep.baseTicketPrice * 0.05));
    activePrep.ticketPrice = Math.max(step, activePrep.ticketPrice - step);
    renderPrepUI();
  };
  document.getElementById('btn-price-plus').onclick = () => {
    sound.playClick();
    const step = Math.max(10, Math.round(activePrep.baseTicketPrice * 0.05));
    activePrep.ticketPrice = Math.min(activePrep.baseTicketPrice * 2, activePrep.ticketPrice + step);
    renderPrepUI();
  };
  document.getElementById('btn-toggle-meal').onclick = () => {
    sound.playClick();
    activePrep.mealEnabled = !activePrep.mealEnabled;
    renderPrepUI();
  };
  document.getElementById('btn-fuel-minus').onclick = () => {
    sound.playClick();
    activePrep.totalFuelPct = Math.max(activePrep.existingFuelPct, activePrep.totalFuelPct - 5);
    renderPrepUI();
  };
  document.getElementById('btn-fuel-plus').onclick = () => {
    sound.playClick();
    activePrep.totalFuelPct = Math.min(100, activePrep.totalFuelPct + 5);
    renderPrepUI();
  };
  document.getElementById('btn-prep-launch').onclick = () => {
    if (!activePrep || activePrep.totalFuelPct < activePrep.reqFuelPct) return;
    if (state.cash < activePrep.fuelCost) {
      alert('资金不足以加注燃油！');
      return;
    }
    sound.playClick();
    settlementShown = false;
    openBoardingPassCeremony(activePrep, sound, () => launchFlight());
  };

  // Flight Controls
  document.getElementById('btn-skip-boarding').onclick = () => {
    if (activeFlight) finishBoarding(activeFlight);
  };
  document.getElementById('btn-start-engine').onclick = () => {
    if (activeFlight) startEngines(activeFlight);
  };

  bindSlider('track-thrust', (val) => {
    if (activeFlight && activeFlight.phase === 'flight' && activeFlight.fuel > 0) {
      activeFlight.thrust = val;
    }
  });
  bindSlider('track-spoiler', (val) => {
    if (activeFlight && activeFlight.phase === 'flight') {
      activeFlight.spoilers = val;
    }
  });

  // Pitch up/down hold buttons
  const upBtn = document.getElementById('btn-pitch-up');
  const downBtn = document.getElementById('btn-pitch-down');
  const setPitch = (dir, btn, on) => {
    if (!activeFlight) return;
    activeFlight.pitchInput = on ? dir : 0;
    btn.classList.toggle('pressed', on);
  };
  upBtn.addEventListener('pointerdown', () => setPitch(1, upBtn, true));
  upBtn.addEventListener('pointerup', () => setPitch(0, upBtn, false));
  upBtn.addEventListener('pointerleave', () => setPitch(0, upBtn, false));
  downBtn.addEventListener('pointerdown', () => setPitch(-1, downBtn, true));
  downBtn.addEventListener('pointerup', () => setPitch(0, downBtn, false));
  downBtn.addEventListener('pointerleave', () => setPitch(0, downBtn, false));

  // System buttons
  document.getElementById('btn-sys-meal').onclick = () => {
    if (!activeFlight || activeFlight.mealState !== 'idle' || !activeFlight.mealEnabled) return;
    activeFlight.mealState = 'serving';
    activeFlight.mealTimer = 0;
    showRadio(activeFlight, '乘务员: 现在开始供应餐食', 4.0);
    sound.playChime();
  };
  document.getElementById('btn-sys-uturn').onclick = () => {
    if (!activeFlight || !activeFlight.hasTakenOff) return;
    activeFlight.headingReversed = !activeFlight.headingReversed;
    sound.playChime();
    showRadio(
      activeFlight,
      activeFlight.headingReversed ? '已空中掉头，飞机朝左反向飞行' : '已调转机头，恢复朝右正向飞行',
      3.8
    );
  };
  document.getElementById('btn-sys-brake').onclick = () => {
    if (!activeFlight) return;
    activeFlight.brakesOn = !activeFlight.brakesOn;
    sound.playClick();
  };
  document.getElementById('btn-sys-lights').onclick = () => {
    if (!activeFlight) return;
    activeFlight.lightsOn = !activeFlight.lightsOn;
    sound.playClick();
  };
  document.getElementById('btn-sys-seatbelt').onclick = () => {
    if (!activeFlight) return;
    activeFlight.seatbeltOn = !activeFlight.seatbeltOn;
    sound.playChime();
  };
  document.getElementById('btn-sys-flaps').onclick = () => {
    if (!activeFlight) return;
    activeFlight.flapsOn = !activeFlight.flapsOn;
    sound.playFlapsMotor();
  };
  document.getElementById('btn-sys-gear').onclick = () => {
    if (!activeFlight || activeFlight.altitude <= 2) return;
    activeFlight.gearDown = !activeFlight.gearDown;
    sound.playGearHydraulic();
  };
  document.getElementById('btn-sys-autopilot').onclick = () => {
    if (!activeFlight || !activeFlight.hasAutopilot || !activeFlight.hasTakenOff) return;
    activeFlight.autopilotOn = !activeFlight.autopilotOn;
    activeFlight.autopilotTargetAlt = Math.max(1500, Math.round(activeFlight.altitude / 100) * 100);
    if (activeFlight.autopilotOn) sound.playChime();
    else sound.playAutopilotDisconnect();
    showRadio(
      activeFlight,
      activeFlight.autopilotOn ? `自动驾驶已开启 · 保持 ${activeFlight.autopilotTargetAlt} 英尺` : '自动驾驶已关闭',
      3.0
    );
  };

  document.getElementById('btn-sim-speed').onclick = () => {
    if (!activeFlight) return;
    activeFlight.simSpeed = activeFlight.simSpeed === 1 ? 2 : activeFlight.simSpeed === 2 ? 4 : 1;
    sound.playClick();
  };

  document.getElementById('btn-flight-pause').onclick = () => {
    if (!activeFlight) return;
    activeFlight.paused = true;
    sound.playClick();
    openGameMenuModal({
      inFlight: true,
      onOpenSettings: () => openAppSettings(() => {
        if (activeFlight) activeFlight.paused = false;
      }),
      onResume: () => {
        if (activeFlight) activeFlight.paused = false;
      },
      onAbortFlight: () => {
        sound.stopAllLoops();
        activeFlight = null;
        switchScreen('ops');
        refreshOps();
      },
      onResetSave: () => {
        sound.stopAllLoops();
        activeFlight = null;
        state = resetState();
        switchScreen('ops');
        refreshOps();
      }
    });
  };

  // Keyboard flight shortcuts
  window.addEventListener('keydown', (e) => {
    if (currentScreen !== 'flight' || !activeFlight) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      activeFlight.pitchInput = 1;
      upBtn.classList.add('pressed');
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      activeFlight.pitchInput = -1;
      downBtn.classList.add('pressed');
    } else if (e.key === 'e' || e.key === 'E') {
      if (activeFlight.phase === 'flight') activeFlight.thrust = Math.min(100, activeFlight.thrust + 10);
    } else if (e.key === 'q' || e.key === 'Q') {
      if (activeFlight.phase === 'flight') activeFlight.thrust = Math.max(0, activeFlight.thrust - 10);
    } else if (e.key === 'g' || e.key === 'G') {
      if (activeFlight.altitude > 2) {
        activeFlight.gearDown = !activeFlight.gearDown;
        sound.playGearHydraulic();
      }
    } else if (e.key === 'f' || e.key === 'F') {
      activeFlight.flapsOn = !activeFlight.flapsOn;
      sound.playFlapsMotor();
    } else if (e.key === 'b' || e.key === 'B') {
      activeFlight.brakesOn = !activeFlight.brakesOn;
    } else if (e.key === 'l' || e.key === 'L') {
      activeFlight.lightsOn = !activeFlight.lightsOn;
    } else if (e.key === ' ') {
      e.preventDefault();
      if (activeFlight.phase === 'flight') activeFlight.spoilers = activeFlight.spoilers > 0 ? 0 : 100;
    }
  });

  window.addEventListener('keyup', (e) => {
    if (!activeFlight) return;
    if (['ArrowUp', 'w', 'W', 'ArrowDown', 's', 'S'].includes(e.key)) {
      activeFlight.pitchInput = 0;
      upBtn.classList.remove('pressed');
      downBtn.classList.remove('pressed');
    }
  });
}

function handleClaimGoal() {
  const goal = GOALS[Math.min(state.goalIndex, GOALS.length - 1)];
  if (state.reputation < goal.targetRep) return;
  state.cash += goal.reward;
  if (state.goalIndex < GOALS.length - 1) state.goalIndex++;
  sound.playSuccess();
  saveState(state);
  refreshOps();
}

function handleClaimBonus() {
  if (state.bonusClaims >= 3) {
    alert('航线补贴已全部领取完毕！');
    return;
  }
  state.cash += 30000;
  state.bonusClaims += 1;
  sound.playSuccess();
  saveState(state);
  refreshOps();
}

// =======================
// MAIN ANIMATION LOOP
// =======================
const flightCanvases = {
  world: document.getElementById('flight-canvas'),
  airspeed: document.getElementById('canvas-airspeed'),
  attitude: document.getElementById('canvas-attitude'),
  radar: document.getElementById('canvas-radar'),
  cabin: document.getElementById('canvas-cabin')
};

function tick(now) {
  try {
    const dt = Math.max(0, Math.min(0.1, (now - lastTick) / 1000));
    lastTick = now;

    // Passive auto-route income tick (counts as flights for bank loan repayment schedule!)
    let autoEarned = false;
    for (const plane of [...state.fleet]) {
      if (plane.autoRoute && state.fleet.includes(plane)) {
        plane.autoRoute.timer += dt;
        if (plane.autoRoute.timer >= 20) {
          plane.autoRoute.timer = 0;
          const m = AIRCRAFT_MODELS[plane.modelId];
          const profit = Math.round(m.seats * 0.65 * m.baseTicketPrice * 0.25);
          state.cash += profit;
          plane.flights += 1;
          plane.passengersCarried += Math.round(m.seats * 0.65);
          processBankLoanFlightTick(plane.uid);
          autoEarned = true;
        }
      }
    }
    if (autoEarned) {
      saveState(state);
      if (currentScreen === 'ops') {
        refreshOps();
        flushBankNoticesIfSafe();
      }
    }

    if (currentScreen === 'workshop' && activeWorkshopPlaneUid) {
      const plane = getPlane(activeWorkshopPlaneUid);
      if (plane) {
        renderWorkshopCanvas(plane, AIRCRAFT_MODELS[plane.modelId], repairAnim, document.getElementById('workshop-canvas'));
      }
    }

    if (currentScreen === 'flight' && activeFlight) {
      stepFlight(activeFlight, dt);
      renderFlightFrame(activeFlight, flightCanvases);
      syncFlightControlsUI();

      if (
        (activeFlight.phase === 'landed') ||
        (activeFlight.phase === 'crashed' && activeFlight.crashTimer > 1.8)
      ) {
        handleFlightEnd(activeFlight);
      }
    }
  } catch (err) {
    console.error('Flight loop error:', err);
  }

  requestAnimationFrame(tick);
}

initEventHandlers();
refreshOps();
flushBankNoticesIfSafe();
requestAnimationFrame(tick);
