// Persistent airline tycoon state & economy helpers

const STORAGE_KEY = 'skyline_airline_sim_v1';

export function createInitialState() {
  return {
    cash: 508331,
    reputation: 0,
    hubCityId: 'sun_city',
    unlockedHubs: ['sun_city'],
    hiredCrew: [],
    loans: [],
    bankHistory: [],
    pendingBankNotices: [],
    bonusClaims: 0,
    goalIndex: 0,
    selectedPlaneUid: 'plane_180',
    hangarPage: 0,
    nextTailNum: 184,
    settings: {
      theme: 'auto', // 'auto' | 'coast' | 'sunset' | 'night' | 'snow' | 'desert'
      randomWeather: true,
      randomChallenges: true
    },
    fleet: [
      {
        uid: 'plane_9',
        modelId: 'star600',
        tail: '#9',
        locationId: 'sand_city',
        condition: 100,
        fuel: 65,
        insured: false,
        flights: 2,
        passengersCarried: 12,
        upgrades: ['autopilot'],
        faults: [],
        autoRoute: null
      },
      {
        uid: 'plane_35',
        modelId: 'star600',
        tail: '#35',
        locationId: 'breeze_island',
        condition: 100,
        fuel: 80,
        insured: false,
        flights: 1,
        passengersCarried: 420,
        upgrades: ['autopilot'],
        faults: [],
        autoRoute: null
      },
      {
        uid: 'plane_75',
        modelId: 'star600',
        tail: '#75',
        locationId: 'far_bay',
        condition: 100,
        fuel: 72,
        insured: false,
        flights: 1,
        passengersCarried: 380,
        upgrades: [],
        faults: [],
        autoRoute: null
      },
      {
        uid: 'plane_180',
        modelId: 'falcon8',
        tail: '#180',
        locationId: 'sun_city',
        condition: 74,
        fuel: 58,
        insured: false,
        flights: 0,
        passengersCarried: 0,
        upgrades: [],
        faults: [{ id: 'airframe', name: '机身和结构', condition: 74, cost: 683 }],
        autoRoute: null
      },
      {
        uid: 'plane_181',
        modelId: 'star600',
        tail: '#181',
        locationId: 'sun_city',
        condition: 71,
        fuel: 54,
        insured: false,
        flights: 0,
        passengersCarried: 0,
        upgrades: [],
        faults: [{ id: 'airframe', name: '机身和结构', condition: 71, cost: 4900 }],
        autoRoute: null
      },
      {
        uid: 'plane_182',
        modelId: 'star600',
        tail: '#182',
        locationId: 'sun_city',
        condition: 78,
        fuel: 60,
        insured: false,
        flights: 0,
        passengersCarried: 0,
        upgrades: [],
        faults: [{ id: 'airframe', name: '机身和结构', condition: 78, cost: 3800 }],
        autoRoute: null
      },
      {
        uid: 'plane_183',
        modelId: 'star600',
        tail: '#183',
        locationId: 'sun_city',
        condition: 82,
        fuel: 70,
        insured: false,
        flights: 0,
        passengersCarried: 0,
        upgrades: [],
        faults: [{ id: 'avionics', name: '航电系统', condition: 82, cost: 2400 }],
        autoRoute: null
      }
    ],
    missions: [
      { cityId: 'breeze_island', bonus: 15000, title: '微风岛加急专班' },
      { cityId: 'sand_city', bonus: 12000, title: '沙原城商贸急件' }
    ]
  };
}

export const GOALS = [
  { targetRep: 70, title: '声望达到 70', reward: 12000 },
  { targetRep: 90, title: '声望达到 90', reward: 25000 },
  { targetRep: 100, title: '声望达到 100', reward: 50000 }
];

export const LOAN_TIERS = {
  50000: { label: '短期周转贷', graceFlights: 5, forceSellFlights: 15 },
  250000: { label: '机队扩充贷', graceFlights: 10, forceSellFlights: 20 },
  600000: { label: '旗舰宽体贷', graceFlights: 20, forceSellFlights: 30 }
};

export function inferLoanTier(principal) {
  if (LOAN_TIERS[principal]) return LOAN_TIERS[principal];
  if (principal >= 500000) return LOAN_TIERS[600000];
  if (principal >= 200000) return LOAN_TIERS[250000];
  return LOAN_TIERS[50000];
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.fleet) || parsed.fleet.length === 0) {
      return createInitialState();
    }
    const def = createInitialState();
    const loans = Array.isArray(parsed.loans)
      ? parsed.loans
          .map((l, idx) => {
            const principal = Math.max(0, Math.round(l.principal ?? l.amount ?? 0));
            const tier = inferLoanTier(principal);
            const graceFlights = l.graceFlights ?? tier.graceFlights;
            const forceSellFlights = l.forceSellFlights ?? tier.forceSellFlights;
            const overdueFee = Math.max(0, Math.round(l.overdueFee ?? 0));
            const amount = Math.max(0, Math.round(l.amount ?? principal + overdueFee));
            const elapsed = Math.max(0, Math.round(l.flightsElapsed ?? 0));
            return {
              id: l.id || `loan_${idx}_${Date.now()}`,
              label: l.label || tier.label,
              principal,
              overdueFee,
              amount,
              graceFlights,
              forceSellFlights,
              flightsElapsed: elapsed,
              overdueStage: l.overdueStage ?? (elapsed > forceSellFlights ? 2 : elapsed > graceFlights ? 1 : 0)
            };
          })
          .filter(l => l.amount > 0)
      : [];
    return {
      ...def,
      ...parsed,
      loans,
      bankHistory: Array.isArray(parsed.bankHistory) ? parsed.bankHistory.slice(-15) : [],
      pendingBankNotices: Array.isArray(parsed.pendingBankNotices) ? parsed.pendingBankNotices : [],
      settings: { ...def.settings, ...(parsed.settings || {}) }
    };
  } catch (_) {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}
}

export function resetState() {
  const s = createInitialState();
  saveState(s);
  return s;
}

export function formatMoney(n) {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
}
