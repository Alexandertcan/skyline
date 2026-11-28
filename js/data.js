// Aircraft models, cities, upgrades, crew, and SVG aircraft artwork

export const AIRCRAFT_MODELS = {
  falcon8: {
    id: 'falcon8',
    name: '猎鹰 8',
    category: '公务喷气机',
    seats: 8,
    decks: 1,
    rangeKm: 850,
    cruiseSpeed: 360,
    stallSpeed: 98,
    flapStallSpeed: 82,
    maxSpeed: 430,
    fuelBurnFactor: 0.115, // % per km
    fuelCostFull: 250,
    crewCost: 550,
    baseTicketPrice: 2210,
    price: 85000,
    insuranceCost: 6600,
    salvageValue: 13800,
    climbRateFactor: 1.15,
    lengthScale: 0.82,
    description: '灵巧高效的双发公务机，起降距离短，适合短途岛屿航线。'
  },
  seagull24: {
    id: 'seagull24',
    name: '海鸥 24',
    category: '支线涡桨机',
    seats: 24,
    decks: 1,
    rangeKm: 950,
    cruiseSpeed: 310,
    stallSpeed: 88,
    flapStallSpeed: 74,
    maxSpeed: 380,
    fuelBurnFactor: 0.095,
    fuelCostFull: 420,
    crewCost: 620,
    baseTicketPrice: 920,
    price: 165000,
    insuranceCost: 12000,
    salvageValue: 26000,
    climbRateFactor: 1.0,
    lengthScale: 0.9,
    description: '高性价比支线客机，燃油经济性极佳。'
  },
  lark120: {
    id: 'lark120',
    name: '云雀 120',
    category: '干线窄体客机',
    seats: 120,
    decks: 1,
    rangeKm: 1300,
    cruiseSpeed: 385,
    stallSpeed: 112,
    flapStallSpeed: 92,
    maxSpeed: 460,
    fuelBurnFactor: 0.085,
    fuelCostFull: 1100,
    crewCost: 950,
    baseTicketPrice: 360,
    price: 420000,
    insuranceCost: 26000,
    salvageValue: 55000,
    climbRateFactor: 0.96,
    lengthScale: 1.0,
    description: '经典中短程干线客机，客座率稳定。'
  },
  pegasus320: {
    id: 'pegasus320',
    name: '天马 320',
    category: '宽体双通道客机',
    seats: 320,
    decks: 1,
    rangeKm: 1650,
    cruiseSpeed: 400,
    stallSpeed: 118,
    flapStallSpeed: 96,
    maxSpeed: 480,
    fuelBurnFactor: 0.075,
    fuelCostFull: 1750,
    crewCost: 1350,
    baseTicketPrice: 280,
    price: 690000,
    insuranceCost: 39000,
    salvageValue: 82000,
    climbRateFactor: 0.9,
    lengthScale: 1.12,
    description: '跨海大容量客机，适合大陆与群岛主干航线。'
  },
  star600: {
    id: 'star600',
    name: '星辰 600',
    category: '超大型双层客机',
    seats: 600,
    decks: 2,
    rangeKm: 1100,
    cruiseSpeed: 375,
    stallSpeed: 120,
    flapStallSpeed: 98,
    maxSpeed: 470,
    fuelBurnFactor: 0.09,
    fuelCostFull: 2250,
    crewCost: 1650,
    baseTicketPrice: 230,
    price: 920000,
    insuranceCost: 54000,
    salvageValue: 112500,
    climbRateFactor: 0.85,
    lengthScale: 1.24,
    description: '双层旗舰巨无霸，单班载客高达 600 人，利润惊人。'
  }
};

export const CITIES = [
  // 群岛 (Archipelago)
  {
    id: 'sun_city',
    name: '太阳城',
    region: 'archipelago',
    x: 115, y: 270,
    biome: '海岸',
    landingFee: 65,
    isStarterHub: true,
    unlockedHub: true,
    hubPrice: 0,
    demand: 1.0,
    desc: '阳光明媚的海滨枢纽，航空公司总部所在地。'
  },
  {
    id: 'coral_bay',
    name: '珊瑚湾',
    region: 'archipelago',
    x: 220, y: 128,
    biome: '海岸',
    landingFee: 75,
    unlockedHub: false,
    hubPrice: 80000,
    demand: 0.92,
    desc: '碧蓝海湾旁的旅游胜地，短途客流稳定。'
  },
  {
    id: 'seaview',
    name: '观海城',
    region: 'archipelago',
    x: 365, y: 108,
    biome: '海岸',
    landingFee: 80,
    unlockedHub: false,
    hubPrice: 95000,
    demand: 0.96,
    desc: '北部重要海港都市，常有海风阵风。'
  },
  {
    id: 'breeze_island',
    name: '微风岛',
    region: 'archipelago',
    x: 590, y: 118,
    biome: '岛屿',
    landingFee: 90,
    unlockedHub: false,
    hubPrice: 120000,
    demand: 1.05,
    desc: '东北离岛机场，海风较大，跑道景色迷人。'
  },
  {
    id: 'cloud_valley',
    name: '云谷',
    region: 'archipelago',
    x: 280, y: 315,
    biome: '森林',
    landingFee: 70,
    unlockedHub: false,
    hubPrice: 75000,
    demand: 0.88,
    desc: '群山环抱的绿色谷地，偶有低云与微弱气流。'
  },
  {
    id: 'green_hill',
    name: '青山镇',
    region: 'archipelago',
    x: 412, y: 256,
    biome: '森林',
    landingFee: 75,
    unlockedHub: false,
    hubPrice: 85000,
    demand: 0.9,
    desc: '群岛腹地的森林航空站，风景秀丽。'
  },
  {
    id: 'sand_city',
    name: '沙原城',
    region: 'archipelago',
    x: 495, y: 350,
    biome: '沙漠',
    landingFee: 85,
    unlockedHub: false,
    hubPrice: 110000,
    demand: 1.02,
    desc: '南部干燥沙漠机场，能见度极高。'
  },
  {
    id: 'wind_city',
    name: '风城',
    region: 'archipelago',
    x: 605, y: 270,
    biome: '森林',
    landingFee: 85,
    unlockedHub: false,
    hubPrice: 115000,
    demand: 1.08,
    desc: '东南沿海重要航空枢纽，经常降雨，跑道易湿滑。'
  },

  // 大陆 (Mainland)
  {
    id: 'far_bay',
    name: '远湾',
    region: 'mainland',
    x: 130, y: 245,
    biome: '海岸',
    landingFee: 110,
    unlockedHub: false,
    hubPrice: 160000,
    demand: 1.12,
    desc: '大陆西岸深水港，连接群岛航线的门户。'
  },
  {
    id: 'iron_port',
    name: '铁港',
    region: 'mainland',
    x: 280, y: 320,
    biome: '都市',
    landingFee: 120,
    unlockedHub: false,
    hubPrice: 185000,
    demand: 1.15,
    desc: '工业与贸易重镇，商务旅客众多。'
  },
  {
    id: 'snow_ridge',
    name: '雪岭',
    region: 'mainland',
    x: 370, y: 115,
    biome: '雪山',
    landingFee: 130,
    unlockedHub: false,
    hubPrice: 210000,
    demand: 1.1,
    desc: '终年积雪的高原机场，降雪天气多、跑道极滑。'
  },
  {
    id: 'star_metro',
    name: '星海市',
    region: 'mainland',
    x: 510, y: 210,
    biome: '都市',
    landingFee: 150,
    unlockedHub: false,
    hubPrice: 280000,
    demand: 1.25,
    desc: '大陆最繁华的超级都市，适合星辰 600 等大型客机。'
  },
  {
    id: 'skyline_city',
    name: '天际城',
    region: 'mainland',
    x: 615, y: 130,
    biome: '雪山',
    landingFee: 145,
    unlockedHub: false,
    hubPrice: 260000,
    demand: 1.18,
    desc: '大陆东北端的高山航空枢纽。'
  }
];

export const UPGRADE_DEFS = [
  {
    id: 'autopilot',
    name: '自动驾驶',
    desc: '保持高度（自动按钮）',
    cost: 6000
  },
  {
    id: 'radar_pro',
    name: '气象雷达升级',
    desc: '更早预警前方雷暴区',
    cost: 4500
  },
  {
    id: 'eco_engine',
    name: '节能引擎调校',
    desc: '降低 15% 巡航燃油消耗',
    cost: 8000
  }
];

export const CREW_MEMBERS = [
  { id: 'captain_lin', role: '机长', name: '林正航', bonus: '起降稳定性 +15%，燃料控制更佳', cost: 18000 },
  { id: 'copilot_su', role: '副驾驶', name: '苏晴', bonus: '进近语音提示更及时，下滑道辅助增强', cost: 14000 },
  { id: 'purser_chen', role: '乘务长', name: '陈思语', bonus: '供餐满意度加成 +6%，医疗急救时间 +40 秒', cost: 12000 },
  { id: 'engineer_zhou', role: '首席机械师', name: '周工', bonus: '航后磨损降低 25%，维修费用 -15%', cost: 16000 }
];

export function getCityById(id) {
  return CITIES.find(c => c.id === id) || CITIES[0];
}

export function getRouteDistanceKm(cityAId, cityBId) {
  const a = getCityById(cityAId);
  const b = getCityById(cityBId);
  if (a.id === b.id) return 0;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const pxDist = Math.hypot(dx, dy);
  // Calibrated so Sun City (115,270) -> Wind City (605,270) = 490 px -> 548 km
  const crossRegionBonus = a.region !== b.region ? 240 : 0;
  return Math.round(pxDist * 1.118 + crossRegionBonus);
}

export function renderPlaneSVG(modelId, width = 140) {
  const isDouble = modelId === 'star600';
  const isFalcon = modelId === 'falcon8';
  const isProp = modelId === 'seagull24';

  if (isFalcon) {
    return `<svg viewBox="0 0 220 70" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 32 L5 10 L26 10 L42 32 Z" fill="#1e3a5f"/>
      <circle cx="19" cy="19" r="4" fill="#f5b922"/>
      <ellipse cx="42" cy="30" rx="14" ry="5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
      <path d="M26 35 Q30 48 165 48 Q206 48 214 40 Q206 31 175 31 L34 31 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M28 42 L205 42" stroke="#1e3a5f" stroke-width="2.5"/>
      <path d="M28 45 L198 45" stroke="#f5b922" stroke-width="1.5"/>
      <path d="M188 33 L205 39 L188 39 Z" fill="#1e3a5f"/>
      <g fill="#1e293b">
        <circle cx="88" cy="38" r="2.6"/><circle cx="103" cy="38" r="2.6"/>
        <circle cx="118" cy="38" r="2.6"/><circle cx="133" cy="38" r="2.6"/>
        <circle cx="148" cy="38" r="2.6"/><circle cx="163" cy="38" r="2.6"/>
      </g>
      <path d="M95 46 L132 46 L122 54 L90 54 Z" fill="#94a3b8"/>
    </svg>`;
  }

  if (isDouble) {
    return `<svg viewBox="0 0 240 82" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 36 L6 10 L30 10 L50 36 Z" fill="#1e3a5f"/>
      <circle cx="23" cy="20" r="4.5" fill="#f5b922"/>
      <path d="M24 38 Q22 58 55 58 L195 58 Q228 58 234 45 Q228 24 190 24 L42 24 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/>
      <path d="M28 52 L222 52" stroke="#1e3a5f" stroke-width="3.5"/>
      <path d="M28 55.5 L215 55.5" stroke="#f5b922" stroke-width="1.6"/>
      <path d="M204 28 L224 37 L204 37 Z" fill="#1e3a5f"/>
      <g fill="#1e293b">
        ${Array.from({length: 14}, (_, i) => `<rect x="${60 + i*10}" y="31" width="4" height="4.5" rx="1"/>`).join('')}
        ${Array.from({length: 15}, (_, i) => `<rect x="${56 + i*10}" y="42" width="4" height="4.5" rx="1"/>`).join('')}
      </g>
      <ellipse cx="135" cy="61" rx="18" ry="6.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
    </svg>`;
  }

  // Standard single-deck airliner (seagull24 / lark120 / pegasus320)
  const accent = isProp ? '#0d9488' : '#2563eb';
  return `<svg viewBox="0 0 230 74" width="${width}" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 34 L6 10 L28 10 L46 34 Z" fill="${accent}"/>
    <circle cx="21" cy="20" r="4" fill="#f5b922"/>
    <path d="M24 36 Q24 52 52 52 L192 52 Q220 52 225 42 Q220 29 188 29 L38 29 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
    <path d="M26 47 L214 47" stroke="${accent}" stroke-width="3"/>
    <path d="M196 32 L214 39 L196 39 Z" fill="#1e293b"/>
    <g fill="#1e293b">
      ${Array.from({length: 12}, (_, i) => `<rect x="${56 + i*11}" y="36" width="4.5" height="5" rx="1"/>`).join('')}
    </g>
    <ellipse cx="132" cy="54" rx="15" ry="5.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
  </svg>`;
}
