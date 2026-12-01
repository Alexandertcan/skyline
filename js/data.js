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
    stallSpeed: 90,
    flapStallSpeed: 74,
    maxSpeed: 430,
    fuelBurnFactor: 0.115, // % per km
    fuelCostFull: 250,
    crewCost: 550,
    baseTicketPrice: 2210,
    price: 85000,
    insuranceCost: 6600,
    salvageValue: 13800,
    climbRateFactor: 1.22,
    lengthScale: 0.82,
    skillName: '⚡ 短距起降 (STOL)',
    skillDesc: '离地所需空速低至 76 节，滑跑距离缩短 25%，海岛短跑道与高原起降极为轻松。',
    description: '法式流线轻型公务喷气机，翼载荷极低、爬升迅猛，能在最短的跑道上轻盈离地，是拓展群岛短途专线的首选。'
  },
  seagull24: {
    id: 'seagull24',
    name: '海鸥 24',
    category: '支线涡桨机',
    seats: 24,
    decks: 1,
    rangeKm: 950,
    cruiseSpeed: 310,
    stallSpeed: 84,
    flapStallSpeed: 70,
    maxSpeed: 380,
    fuelBurnFactor: 0.095,
    fuelCostFull: 420,
    crewCost: 620,
    baseTicketPrice: 920,
    price: 165000,
    insuranceCost: 12000,
    salvageValue: 26000,
    climbRateFactor: 1.02,
    lengthScale: 0.9,
    skillName: '🌿 极致省油引擎',
    skillDesc: '双发涡桨巡航油耗额外降低 20%，低速升力充沛，几乎不受低速失速困扰。',
    description: '经典双发高翼涡桨支线客机，抗侧风与低空盘旋稳定性优异，运营油费微乎其微，适合初期稳步积累现金流。'
  },
  b737: {
    id: 'b737',
    name: '波音 737-800',
    category: '波音经典窄体',
    seats: 162,
    decks: 1,
    rangeKm: 1450,
    cruiseSpeed: 410,
    stallSpeed: 108,
    flapStallSpeed: 88,
    maxSpeed: 475,
    fuelBurnFactor: 0.082,
    fuelCostFull: 1180,
    crewCost: 980,
    baseTicketPrice: 330,
    price: 340000,
    insuranceCost: 22000,
    salvageValue: 48000,
    climbRateFactor: 1.0,
    lengthScale: 1.0,
    skillName: '🔧 钢筋铁骨耐飞',
    skillDesc: '航后机体损耗额外减少 30%，高频执飞不易低于 40% 警戒线，维修省钱省心。',
    description: '波音公司最畅销的新一代单通道干线客机，标志性的融合型翼梢小翼与 CFM56 吊舱引擎赋予它无与伦比的可靠出勤率。'
  },
  a320: {
    id: 'a320',
    name: '空客 A320neo',
    category: '空客电传窄体',
    seats: 180,
    decks: 1,
    rangeKm: 1600,
    cruiseSpeed: 418,
    stallSpeed: 104,
    flapStallSpeed: 84,
    maxSpeed: 480,
    fuelBurnFactor: 0.074,
    fuelCostFull: 1220,
    crewCost: 1020,
    baseTicketPrice: 325,
    price: 390000,
    insuranceCost: 25000,
    salvageValue: 54000,
    climbRateFactor: 1.02,
    lengthScale: 1.02,
    skillName: '🖥 电传稳控 (FBW)',
    skillDesc: '数字飞控自动抵消 60% 雷暴颠簸冲击，且乘客基础满意度额外 +5%。',
    description: '空中客车王牌电传操纵窄体机，配备鲨鳍小翼与新一代大涵道比静音引擎，驾驶手感情晰顺滑，雷暴穿过亦从容不迫。'
  },
  lark120: {
    id: 'lark120',
    name: '云雀 120',
    category: '干线窄体客机',
    seats: 120,
    decks: 1,
    rangeKm: 1300,
    cruiseSpeed: 385,
    stallSpeed: 110,
    flapStallSpeed: 90,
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
    skillName: '🎫 均衡上座保障',
    skillDesc: '短中程主干客流均衡，机身造价适中，维护与停场费率友好。',
    description: '经典中短程双发喷气式干线客机，气动布局均衡稳健，适合串联各大中小城市建立初期航空网络。'
  },
  dc10: {
    id: 'dc10',
    name: '麦道 DC-10',
    category: '三发宽体传奇',
    seats: 270,
    decks: 1,
    rangeKm: 2100,
    cruiseSpeed: 432,
    stallSpeed: 114,
    flapStallSpeed: 92,
    maxSpeed: 495,
    fuelBurnFactor: 0.088,
    fuelCostFull: 1780,
    crewCost: 1320,
    baseTicketPrice: 305,
    price: 580000,
    insuranceCost: 34000,
    salvageValue: 76000,
    climbRateFactor: 1.18,
    lengthScale: 1.13,
    skillName: '🔥 尾吊三发强推',
    skillDesc: '垂尾内置二号引擎！即使单发失效仍保留 85% 推力（常规机仅 62%），爬升力额外 +20%。',
    description: '麦克唐纳·道格拉斯传奇宽体客机，独具辨识度的尾翼穿心式三发引擎赋予它强悍冗余推力与高海拔山区爬升底气。'
  },
  pegasus320: {
    id: 'pegasus320',
    name: '天马 320',
    category: '宽体双通道客机',
    seats: 320,
    decks: 1,
    rangeKm: 1650,
    cruiseSpeed: 400,
    stallSpeed: 116,
    flapStallSpeed: 94,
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
    skillName: '🍽 高效空中餐厨',
    skillDesc: '宽体走廊双发餐效率提升 40%，极短途也能来得及完成供餐提升满意度。',
    description: '高性价比双通道宽体主力机型，客舱容积宽大、运营稳定，是跨海及大陆主干线载客核心。'
  },
  a350: {
    id: 'a350',
    name: '空客 A350-900',
    category: '碳纤维超远程',
    seats: 350,
    decks: 1,
    rangeKm: 2800,
    cruiseSpeed: 450,
    stallSpeed: 114,
    flapStallSpeed: 90,
    maxSpeed: 505,
    fuelBurnFactor: 0.068,
    fuelCostFull: 1920,
    crewCost: 1450,
    baseTicketPrice: 315,
    price: 820000,
    insuranceCost: 46000,
    salvageValue: 98000,
    climbRateFactor: 0.98,
    lengthScale: 1.16,
    skillName: '🌐 超远程低耗巡航',
    skillDesc: '全碳纤机身造就 2,800km 全图覆盖航程，同时巡航油耗额外降低 18%。',
    description: '空客新一代旗舰超远程宽体机，标志性的黑色「墨镜」驾驶舱风挡与上翘弯刀翼梢兼顾极致美感与惊人航程。'
  },
  star600: {
    id: 'star600',
    name: '星辰 600',
    category: '超大型双层客机',
    seats: 600,
    decks: 2,
    rangeKm: 1100,
    cruiseSpeed: 375,
    stallSpeed: 118,
    flapStallSpeed: 96,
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
    skillName: '💰 600 座运力巨兽',
    skillDesc: '全通双层客舱单班狂载 600 名旅客，热门枢纽航线单程利润爆发力最强。',
    description: '震撼人心的全双层超级宽体巨无霸，两层客舱可同时搭载 600 名旅客，专为特大都市黄金干线打造。'
  },
  b747: {
    id: 'b747',
    name: '波音 747-400',
    category: '波音空中女皇',
    seats: 416,
    decks: 2,
    rangeKm: 2600,
    cruiseSpeed: 445,
    stallSpeed: 116,
    flapStallSpeed: 94,
    maxSpeed: 505,
    fuelBurnFactor: 0.086,
    fuelCostFull: 2450,
    crewCost: 1700,
    baseTicketPrice: 295,
    price: 980000,
    insuranceCost: 56000,
    salvageValue: 120000,
    climbRateFactor: 0.92,
    lengthScale: 1.22,
    skillName: '👑 女皇航司声望',
    skillDesc: '经典「空中女皇」四发鹅头魅力！每次安全飞抵目标机场额外获得 +4 公司声望。',
    description: '民航史最具传奇色彩的「空中女皇」，标志性的前部双层鹅头驾驶舱与四台大推力引擎可直飞 2,600 公里跨洲高原航线。'
  },
  concorde: {
    id: 'concorde',
    name: '协和号 (Concorde)',
    category: '超音速传奇客机',
    seats: 100,
    decks: 1,
    rangeKm: 2400,
    cruiseSpeed: 860,
    stallSpeed: 132,
    flapStallSpeed: 106,
    maxSpeed: 920,
    fuelBurnFactor: 0.105,
    fuelCostFull: 2600,
    crewCost: 1950,
    baseTicketPrice: 1280,
    price: 1450000,
    insuranceCost: 78000,
    salvageValue: 185000,
    climbRateFactor: 1.45,
    lengthScale: 1.18,
    skillName: '🚀 2.04 马赫超音速冲刺',
    skillDesc: '极速可达 920 节！自带双倍高推力加速与加力尾焰，全航程飞行耗时不到常规客机一半，头等舱票价极高！',
    description: '英法联合打造的史上最传奇超音速民航客机：细长三角翼配可下垂尖锐机鼻与四台奥林匹斯加力涡喷引擎，带您以两倍音速撕裂长空。'
  }
};

export const REGIONS = [
  { id: 'archipelago', name: '群岛海域', icon: '🏝' },
  { id: 'mainland', name: '大陆腹地', icon: '🏙' },
  { id: 'highland', name: '雪域高原', icon: '🏔' }
];

export const CITIES = [
  // 群岛海域 (Archipelago — 10 airports)
  {
    id: 'sun_city',
    name: '太阳城',
    region: 'archipelago',
    tier: 'intl',
    tierLabel: '国际枢纽机场',
    runwayKm: 12.0,
    runwayStyle: 'concrete',
    accentColor: '#0ea5e9',
    landmark: 'ferris_wheel',
    x: 110, y: 268,
    biome: '海岸',
    elevationFt: 18,
    landingFee: 65,
    isStarterHub: true,
    unlockedHub: true,
    hubPrice: 0,
    demand: 1.0,
    desc: '阳光明媚的海滨大型国际枢纽，航空公司总部所在地，拥有 12 公里宽体海湾主跑道与标志性摩天轮地标。'
  },
  {
    id: 'coral_bay',
    name: '珊瑚湾',
    region: 'archipelago',
    tier: 'local',
    tierLabel: '地方支线机场',
    runwayKm: 5.8,
    runwayStyle: 'coral',
    accentColor: '#14b8a6',
    landmark: 'coral_arch',
    x: 208, y: 124,
    biome: '海岸',
    elevationFt: 12,
    landingFee: 75,
    unlockedHub: false,
    hubPrice: 80000,
    demand: 0.92,
    desc: '珊瑚海湾旁的小巧地方支线机场，仅 5.8 公里浅色珊瑚碎石短跑道与珊瑚拱门栈桥相映成趣。'
  },
  {
    id: 'seaview',
    name: '观海城',
    region: 'archipelago',
    tier: 'regional',
    tierLabel: '地区干线机场',
    runwayKm: 9.2,
    runwayStyle: 'asphalt',
    accentColor: '#2563eb',
    landmark: 'harbor_crane',
    x: 348, y: 96,
    biome: '都市',
    elevationFt: 35,
    landingFee: 85,
    unlockedHub: false,
    hubPrice: 95000,
    demand: 0.98,
    desc: '北部海港商业都市干线机场，9.2 公里标准沥青跑道毗邻深水港塔吊与双翼玻璃候机楼。'
  },
  {
    id: 'palm_atoll',
    name: '棕榈环礁',
    region: 'archipelago',
    tier: 'local',
    tierLabel: '地方海岛机场',
    runwayKm: 5.5,
    runwayStyle: 'coral',
    accentColor: '#10b981',
    landmark: 'palm_villa',
    x: 472, y: 108,
    biome: '岛屿',
    elevationFt: 8,
    landingFee: 80,
    unlockedHub: false,
    hubPrice: 90000,
    demand: 0.95,
    desc: '热带环礁袖珍海岛起降坪，5.5 公里紧致跑道旁矗立水上茅草度假屋与迷你木塔台。'
  },
  {
    id: 'breeze_island',
    name: '微风岛',
    region: 'archipelago',
    tier: 'regional',
    tierLabel: '地区干线机场',
    runwayKm: 8.4,
    runwayStyle: 'asphalt',
    accentColor: '#06b6d4',
    landmark: 'wind_turbine',
    x: 598, y: 112,
    biome: '岛屿',
    elevationFt: 42,
    landingFee: 90,
    unlockedHub: false,
    hubPrice: 120000,
    demand: 1.05,
    desc: '东北离岛中型空港，8.4 公里海风跑道外矗立着高速旋转的离岸白色巨型风车阵。'
  },
  {
    id: 'cloud_valley',
    name: '云谷',
    region: 'archipelago',
    tier: 'local',
    tierLabel: '地方林区机场',
    runwayKm: 6.2,
    runwayStyle: 'timber_pad',
    accentColor: '#16a34a',
    landmark: 'ranger_lookout',
    x: 256, y: 318,
    biome: '森林',
    elevationFt: 380,
    landingFee: 70,
    unlockedHub: false,
    hubPrice: 75000,
    demand: 0.88,
    desc: '群山林海中的静谧地方小机场，原木风格小站房配 6.2 公里林间山谷短跑道。'
  },
  {
    id: 'green_hill',
    name: '青山镇',
    region: 'archipelago',
    tier: 'local',
    tierLabel: '地方山地机场',
    runwayKm: 6.5,
    runwayStyle: 'asphalt',
    accentColor: '#22c55e',
    landmark: 'cable_car',
    x: 378, y: 236,
    biome: '森林',
    elevationFt: 520,
    landingFee: 75,
    unlockedHub: false,
    hubPrice: 85000,
    demand: 0.9,
    desc: '520 英尺林地小镇机场，山区索道缆车横跨候机楼上方，仅设 6.5 公里紧凑型起降带。'
  },
  {
    id: 'volcano_isle',
    name: '熔岩岛',
    region: 'archipelago',
    tier: 'local',
    tierLabel: '地方火山机场',
    runwayKm: 6.8,
    runwayStyle: 'sandstone',
    accentColor: '#ef4444',
    landmark: 'volcano_crater',
    x: 515, y: 205,
    biome: '峡谷',
    elevationFt: 640,
    landingFee: 95,
    unlockedHub: false,
    hubPrice: 130000,
    demand: 1.04,
    desc: '玄武岩火山高架特色机场，冒着白烟的活火山锥映衬 6.8 公里赤岩台地跑道。'
  },
  {
    id: 'sand_city',
    name: '沙原城',
    region: 'archipelago',
    tier: 'regional',
    tierLabel: '地区干线机场',
    runwayKm: 9.0,
    runwayStyle: 'sandstone',
    accentColor: '#f59e0b',
    landmark: 'desert_obelisk',
    x: 470, y: 350,
    biome: '沙漠',
    elevationFt: 140,
    landingFee: 85,
    unlockedHub: false,
    hubPrice: 110000,
    demand: 1.02,
    desc: '南部荒漠贸易干线机场，金色砂岩穹顶航站楼旁立着古老沙海方尖碑，配 9.0 公里耐磨沙漠跑道。'
  },
  {
    id: 'wind_city',
    name: '风城',
    region: 'archipelago',
    tier: 'intl',
    tierLabel: '国际贸易空港',
    runwayKm: 11.4,
    runwayStyle: 'concrete',
    accentColor: '#3b82f6',
    landmark: 'sail_spires',
    x: 612, y: 282,
    biome: '海岸',
    elevationFt: 32,
    landingFee: 85,
    unlockedHub: false,
    hubPrice: 115000,
    demand: 1.08,
    desc: '东南沿海国际航空港，白色风帆造型塔台与 11.4 公里全天候水泥重型跑道服务跨区大型客机。'
  },

  // 大陆腹地 (Mainland — 8 airports)
  {
    id: 'far_bay',
    name: '远湾',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区门户机场',
    runwayKm: 9.6,
    runwayStyle: 'concrete',
    accentColor: '#0284c7',
    landmark: 'lightship_dock',
    x: 112, y: 248,
    biome: '海岸',
    elevationFt: 22,
    landingFee: 110,
    unlockedHub: false,
    hubPrice: 160000,
    demand: 1.12,
    desc: '大陆西岸深水港门户机场，红白航标灯塔守望 9.6 公里宽阔海堤水泥跑道。'
  },
  {
    id: 'red_canyon',
    name: '红岩谷',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区峡谷机场',
    runwayKm: 8.6,
    runwayStyle: 'sandstone',
    accentColor: '#dc2626',
    landmark: 'canyon_bridge',
    x: 225, y: 160,
    biome: '峡谷',
    elevationFt: 940,
    landingFee: 115,
    unlockedHub: false,
    hubPrice: 175000,
    demand: 1.06,
    desc: '940 英尺红砂岩悬崖机场，钢拱跨谷大桥跨越两侧绝壁，拥有 8.6 公里赤红石面跑道。'
  },
  {
    id: 'emerald_lake',
    name: '翠湖城',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区风景机场',
    runwayKm: 8.8,
    runwayStyle: 'asphalt',
    accentColor: '#059669',
    landmark: 'lake_pavilion',
    x: 242, y: 332,
    biome: '森林',
    elevationFt: 460,
    landingFee: 105,
    unlockedHub: false,
    hubPrice: 155000,
    demand: 1.09,
    desc: '翠绿湖畔生态干线机场，湖景玻璃观景亭毗邻 8.8 公里林荫跑道。'
  },
  {
    id: 'iron_port',
    name: '铁港',
    region: 'mainland',
    tier: 'intl',
    tierLabel: '国际重工枢纽',
    runwayKm: 11.2,
    runwayStyle: 'concrete',
    accentColor: '#475569',
    landmark: 'blast_furnace',
    x: 360, y: 298,
    biome: '都市',
    elevationFt: 68,
    landingFee: 120,
    unlockedHub: false,
    hubPrice: 185000,
    demand: 1.15,
    desc: '大陆重工业与金融国际大港，巨型钢铁高炉剪影与三廊桥双机库并立于 11.2 公里重载跑道旁。'
  },
  {
    id: 'snow_ridge',
    name: '雪岭',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区高山机场',
    runwayKm: 8.2,
    runwayStyle: 'snow_grooved',
    accentColor: '#60a5fa',
    landmark: 'ski_jump',
    x: 382, y: 108,
    biome: '雪山',
    elevationFt: 1850,
    landingFee: 130,
    unlockedHub: false,
    hubPrice: 210000,
    demand: 1.1,
    desc: '海拔 1,850 英尺滑雪胜地山地机场，冬季跳台滑道就在木屋航站楼旁，配 8.2 公里防滑刻槽雪道。'
  },
  {
    id: 'golden_oasis',
    name: '金沙绿洲',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区绿洲机场',
    runwayKm: 9.4,
    runwayStyle: 'sandstone',
    accentColor: '#d97706',
    landmark: 'oasis_dome',
    x: 505, y: 338,
    biome: '沙漠',
    elevationFt: 340,
    landingFee: 125,
    unlockedHub: false,
    hubPrice: 195000,
    demand: 1.14,
    desc: '大漠绿洲金色穹顶宫殿式机场，9.4 公里黄金沙色硬化跑道迎接往来商旅。'
  },
  {
    id: 'star_metro',
    name: '星海市',
    region: 'mainland',
    tier: 'intl',
    tierLabel: '超大型国际旗舰港',
    runwayKm: 12.8,
    runwayStyle: 'concrete',
    accentColor: '#6366f1',
    landmark: 'metro_tv_tower',
    x: 528, y: 206,
    biome: '都市',
    elevationFt: 45,
    landingFee: 150,
    unlockedHub: false,
    hubPrice: 280000,
    demand: 1.25,
    desc: '全网最宏伟的超级国际都会空港！超高电视塔、四廊桥双翼水晶航站楼与全长 12.8 公里超长超音速跑道。'
  },
  {
    id: 'skyline_city',
    name: '天际城',
    region: 'mainland',
    tier: 'regional',
    tierLabel: '地区高原门户',
    runwayKm: 9.5,
    runwayStyle: 'snow_grooved',
    accentColor: '#818cf8',
    landmark: 'mountain_monument',
    x: 618, y: 122,
    biome: '雪山',
    elevationFt: 1620,
    landingFee: 145,
    unlockedHub: false,
    hubPrice: 260000,
    demand: 1.18,
    desc: '1,620 英尺雪山之巅门户城空港，云巅纪念碑耸立在 9.5 公里高山刻槽跑道尽头。'
  },

  // 雪域高原 · 极境航线 (Highland — 6 airports)
  {
    id: 'north_fjord',
    name: '北境峡湾',
    region: 'highland',
    tier: 'local',
    tierLabel: '地方极地港口',
    runwayKm: 6.4,
    runwayStyle: 'asphalt',
    accentColor: '#0284c7',
    landmark: 'fjord_lighthouse',
    x: 118, y: 185,
    biome: '海岸',
    elevationFt: 180,
    landingFee: 135,
    unlockedHub: false,
    hubPrice: 220000,
    demand: 1.14,
    desc: '寒风凛冽的峡湾地方小机场，石砌红顶极地灯塔矗立在 6.4 公里临海短跑道旁。'
  },
  {
    id: 'pine_pass',
    name: '松林隘口',
    region: 'highland',
    tier: 'local',
    tierLabel: '地方林场起降点',
    runwayKm: 6.0,
    runwayStyle: 'timber_pad',
    accentColor: '#15803d',
    landmark: 'fire_tower',
    x: 235, y: 295,
    biome: '森林',
    elevationFt: 1120,
    landingFee: 140,
    unlockedHub: false,
    hubPrice: 235000,
    demand: 1.16,
    desc: '1,120 英尺高原针叶林简易支线机场，原木护林瞭望塔旁仅有 6.0 公里窄幅跑道。'
  },
  {
    id: 'aurora_town',
    name: '极光镇',
    region: 'highland',
    tier: 'regional',
    tierLabel: '地区极夜机场',
    runwayKm: 8.5,
    runwayStyle: 'snow_grooved',
    accentColor: '#34d399',
    landmark: 'aurora_observatory',
    x: 315, y: 116,
    biome: '雪山',
    elevationFt: 1450,
    landingFee: 150,
    unlockedHub: false,
    hubPrice: 270000,
    demand: 1.22,
    desc: '极地圆顶天文台机场，配有 8.5 公里高可视度除冰绿光导航跑道。'
  },
  {
    id: 'cloud_plateau',
    name: '云端高原',
    region: 'highland',
    tier: 'regional',
    tierLabel: '地区高原空港',
    runwayKm: 9.8,
    runwayStyle: 'concrete',
    accentColor: '#38bdf8',
    landmark: 'radar_dish',
    x: 455, y: 195,
    biome: '雪山',
    elevationFt: 2100,
    landingFee: 160,
    unlockedHub: false,
    hubPrice: 310000,
    demand: 1.24,
    desc: '2,100 英尺稀薄空气高原加长型跑道（9.8 公里），山顶大型深空射电雷达碟极易辨认。'
  },
  {
    id: 'mirage_basin',
    name: '幻沙盆地',
    region: 'highland',
    tier: 'local',
    tierLabel: '地方戈壁场站',
    runwayKm: 7.0,
    runwayStyle: 'sandstone',
    accentColor: '#ea580c',
    landmark: 'dune_arch',
    x: 485, y: 332,
    biome: '沙漠',
    elevationFt: 780,
    landingFee: 145,
    unlockedHub: false,
    hubPrice: 250000,
    demand: 1.18,
    desc: '高原戈壁盆地特色小型机场，天然红石风蚀拱门映衬 7.0 公里黄土石板跑道。'
  },
  {
    id: 'glacier_peak',
    name: '冰川峰',
    region: 'highland',
    tier: 'intl',
    tierLabel: '高寒国际极限枢纽',
    runwayKm: 10.6,
    runwayStyle: 'snow_grooved',
    accentColor: '#0ea5e9',
    landmark: 'iceberg_spire',
    x: 608, y: 132,
    biome: '雪山',
    elevationFt: 2350,
    landingFee: 175,
    unlockedHub: false,
    hubPrice: 350000,
    demand: 1.32,
    desc: '2,350 英尺最高海拔国际极地机场！水晶冰棱雕塑塔楼与 10.6 公里加宽防冻水泥主跑道傲视群峰。'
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
  let crossRegionBonus = 0;
  if (a.region !== b.region) {
    const pair = [a.region, b.region].sort().join(':');
    crossRegionBonus = pair === 'archipelago:highland' ? 420 : 240;
  }
  return Math.round(pxDist * 1.118 + crossRegionBonus);
}

export function renderPlaneSVG(modelId, width = 140) {
  if (modelId === 'falcon8') {
    // Sleek French Executive Bizjet with high T-tail, tri-stripe, rear engine pods & oval portholes
    return `<svg viewBox="0 0 225 74" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="10" width="28" height="4" rx="2" fill="#334155"/>
      <path d="M18 35 L7 12 L27 12 L43 35 Z" fill="#1e3a5f"/>
      <circle cx="19" cy="21" r="3.8" fill="#f5b922"/>
      <ellipse cx="44" cy="31" rx="15" ry="5.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
      <path d="M26 36 Q30 49 166 49 Q208 49 217 40 Q207 32 175 32 L34 32 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M30 43 L206 43" stroke="#1e3a5f" stroke-width="2.6"/>
      <path d="M32 46 L198 46" stroke="#f5b922" stroke-width="1.4"/>
      <path d="M189 34 L208 40 L189 40 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        <ellipse cx="90" cy="39" rx="3" ry="2.2"/><ellipse cx="105" cy="39" rx="3" ry="2.2"/>
        <ellipse cx="120" cy="39" rx="3" ry="2.2"/><ellipse cx="135" cy="39" rx="3" ry="2.2"/>
        <ellipse cx="150" cy="39" rx="3" ry="2.2"/><ellipse cx="165" cy="39" rx="3" ry="2.2"/>
      </g>
      <path d="M96 47 L138 47 L124 56 L88 56 Z" fill="#94a3b8" stroke="#475569" stroke-width="1"/>
      <path d="M90 55 L83 50" stroke="#1e3a5f" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }

  if (modelId === 'seagull24') {
    // High-Wing Twin Turboprop: shoulder wing, support strut, blocky rudder & spinning prop
    return `<svg viewBox="0 0 230 78" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 36 L10 9 L31 9 L46 36 Z" fill="#0f766e"/>
      <path d="M24 38 Q24 55 52 55 L190 55 Q218 55 222 45 Q216 32 184 32 L36 32 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M28 49 L212 49" stroke="#0d9488" stroke-width="3.2"/>
      <path d="M28 52.5 L205 52.5" stroke="#fde047" stroke-width="1.3"/>
      <path d="M194 34 L213 42 L194 42 Z" fill="#0f172a"/>
      <path d="M84 30 L152 30 L138 35 L92 35 Z" fill="#64748b"/>
      <line x1="112" y1="35" x2="104" y2="54" stroke="#475569" stroke-width="2.2"/>
      <rect x="116" y="30" width="26" height="9" rx="4" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
      <line x1="145" y1="22" x2="145" y2="46" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>
      <g fill="#1e293b">
        ${Array.from({length: 8}, (_, i) => `<rect x="${60 + i*14}" y="39" width="6" height="5" rx="1.2"/>`).join('')}
      </g>
    </svg>`;
  }

  if (modelId === 'b737') {
    // Boeing 737-800: Split Scimitar Winglet (up + down forks), flattened-bottom CFM56 cowl, Boeing sky-blue wave
    return `<svg viewBox="0 0 236 78" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 36 L6 8 L30 8 L48 36 Z" fill="#0284c7"/>
      <path d="M14 26 L36 26" stroke="#38bdf8" stroke-width="2.4"/>
      <path d="M24 38 Q24 54 54 54 L196 54 Q224 54 229 44 Q224 30 190 30 L38 30 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M26 48 L216 48" stroke="#0284c7" stroke-width="3.2"/>
      <path d="M199 33 L218 40 L199 40 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 13}, (_, i) => `<rect x="${56 + i*10.5}" y="37" width="4.4" height="4.8" rx="1"/>`).join('')}
      </g>
      <path d="M104 52 L148 52 L134 61 L96 59 Z" fill="#94a3b8"/>
      <path d="M96 59 L90 50 M96 59 L91 65" stroke="#0284c7" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M120 55 L147 55 L147 63 Q132 65 120 62 Z" fill="#e2e8f0" stroke="#334155" stroke-width="1.4"/>
    </svg>`;
  }

  if (modelId === 'a320') {
    // Airbus A320neo: Tall Sharklet wingtip, oversized PW1100G high-bypass neo nacelle, indigo-violet ribbon
    return `<svg viewBox="0 0 236 78" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 36 L7 8 L30 8 L48 36 Z" fill="#4f46e5"/>
      <circle cx="22" cy="19" r="4" fill="#a5b4fc"/>
      <path d="M24 38 Q24 54 54 54 L196 54 Q224 54 228 43 Q222 30 188 30 L38 30 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M26 48 L214 48" stroke="#4f46e5" stroke-width="3.4"/>
      <path d="M198 33 L217 40 L198 40 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 13}, (_, i) => `<rect x="${56 + i*10.5}" y="37" width="4.4" height="4.8" rx="1"/>`).join('')}
      </g>
      <path d="M102 52 L148 52 L132 60 L92 59 Z" fill="#cbd5e1"/>
      <path d="M92 59 L86 47" stroke="#4f46e5" stroke-width="2.8" stroke-linecap="round"/>
      <ellipse cx="136" cy="58" rx="18" ry="7.2" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.6"/>
      <rect x="148" y="52.5" width="4" height="11" fill="#4f46e5"/>
    </svg>`;
  }

  if (modelId === 'lark120') {
    // Classic narrowbody airliner with sleek blue-gold ribbon & oval turbofan
    return `<svg viewBox="0 0 230 74" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 34 L6 10 L28 10 L46 34 Z" fill="#2563eb"/>
      <circle cx="21" cy="20" r="4" fill="#f5b922"/>
      <path d="M24 36 Q24 52 52 52 L192 52 Q220 52 225 42 Q220 29 188 29 L38 29 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M26 47 L214 47" stroke="#2563eb" stroke-width="3"/>
      <path d="M196 32 L214 39 L196 39 Z" fill="#1e293b"/>
      <g fill="#1e293b">
        ${Array.from({length: 11}, (_, i) => `<rect x="${58 + i*11.5}" y="36" width="4.5" height="5" rx="1"/>`).join('')}
      </g>
      <ellipse cx="132" cy="54" rx="15" ry="5.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
    </svg>`;
  }

  if (modelId === 'pegasus320') {
    // Widebody long-range twin: Deeper belly, royal plum & silver sash, raked wingtips, big RR nacelles
    return `<svg viewBox="0 0 242 82" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 38 L5 9 L31 9 L50 38 Z" fill="#6d28d9"/>
      <path d="M12 20 L34 20" stroke="#e9d5ff" stroke-width="2.6"/>
      <path d="M24 40 Q24 59 56 59 L200 59 Q230 59 235 46 Q229 30 192 30 L40 30 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.9"/>
      <path d="M28 51 L222 51" stroke="#6d28d9" stroke-width="3.6"/>
      <path d="M28 54.8 L216 54.8" stroke="#c084fc" stroke-width="1.5"/>
      <path d="M202 33 L223 41 L202 41 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 15}, (_, i) => `<rect x="${52 + i*9.5}" y="38" width="4.2" height="5" rx="1"/>`).join('')}
      </g>
      <path d="M100 56 L156 56 L136 66 L90 64 Z" fill="#94a3b8"/>
      <ellipse cx="138" cy="62" rx="18" ry="6.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
    </svg>`;
  }

  if (modelId === 'dc10') {
    // McDonnell Douglas DC-10 Trijet: Signature #2 straight-through tail fin engine + retro red/gold cheatline
    return `<svg viewBox="0 0 240 80" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 38 L6 10 L32 10 L50 38 Z" fill="#b91c1c"/>
      <rect x="14" y="18" width="32" height="10" rx="4" fill="#e2e8f0" stroke="#1e293b" stroke-width="1.5"/>
      <circle cx="24" cy="23" r="3.5" fill="#0f172a"/>
      <path d="M24 38 Q24 56 54 56 L194 56 Q226 56 232 45 Q226 30 188 30 L38 30 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.9"/>
      <path d="M28 49 L216 49" stroke="#b91c1c" stroke-width="3.2"/>
      <path d="M28 52.5 L210 52.5" stroke="#f59e0b" stroke-width="1.4"/>
      <path d="M198 33 L218 41 L198 41 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 14}, (_, i) => `<rect x="${56 + i*10}" y="38" width="4.2" height="4.8" rx="1"/>`).join('')}
      </g>
      <ellipse cx="136" cy="58" rx="17" ry="6" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
    </svg>`;
  }

  if (modelId === 'a350') {
    // Airbus A350-900: Black Zorro "sunglasses" mask + swept scimitar winglet + dark charcoal-cyan accents
    return `<svg viewBox="0 0 242 80" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 36 L6 8 L30 8 L49 36 Z" fill="#0f172a"/>
      <path d="M14 14 L26 26" stroke="#38bdf8" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M24 38 Q24 56 54 56 L198 56 Q228 56 234 44 Q228 30 192 30 L38 30 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M28 50 L218 50" stroke="#0f172a" stroke-width="3"/>
      <path d="M194 31 L224 41 L197 44 Z" fill="#020617"/>
      <path d="M199 33.5 L216 39.5 L199 40.5 Z" fill="#38bdf8" opacity="0.65"/>
      <g fill="#1e293b">
        ${Array.from({length: 14}, (_, i) => `<rect x="${54 + i*10}" y="38" width="4.3" height="4.8" rx="1.2"/>`).join('')}
      </g>
      <path d="M100 54 L152 54 L132 64 L88 61 Z" fill="#94a3b8"/>
      <path d="M88 61 Q82 54 84 47" stroke="#0f172a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="136" cy="59" rx="18" ry="6.2" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.5"/>
    </svg>`;
  }

  if (modelId === 'b747') {
    // Boeing 747-400 Queen of the Skies: Iconic forward upper-deck goose hump + quad engines
    return `<svg viewBox="0 0 246 84" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 38 L6 10 L30 10 L50 38 Z" fill="#1d4ed8"/>
      <circle cx="22" cy="20" r="4.2" fill="#f5b922"/>
      <path d="M24 40 Q24 60 55 60 L198 60 Q232 60 238 47 Q232 34 205 32 Q196 22 152 22 L126 22 Q112 22 104 32 L38 32 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/>
      <path d="M28 53 L222 53" stroke="#1d4ed8" stroke-width="3.2"/>
      <path d="M204 29 L224 38 L204 38 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 7}, (_, i) => `<rect x="${132 + i*9}" y="27" width="3.8" height="4.2" rx="1"/>`).join('')}
        ${Array.from({length: 15}, (_, i) => `<rect x="${56 + i*10}" y="42" width="4.2" height="4.8" rx="1"/>`).join('')}
      </g>
      <ellipse cx="116" cy="61" rx="13" ry="5" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
      <ellipse cx="152" cy="61" rx="13" ry="5" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
    </svg>`;
  }

  if (modelId === 'concorde') {
    // Concorde: Needle droop snoot, tailless ogival delta wing, Olympus box pack + afterburner plume
    return `<svg viewBox="0 0 250 74" width="${width}" xmlns="http://www.w3.org/2000/svg">
      <path d="M24 38 L4 11 L26 11 L48 38 Z" fill="#0f172a"/>
      <path d="M18 20 L34 20" stroke="#ef4444" stroke-width="2.5"/>
      <path d="M28 38 L178 38 L244 45 L192 49 L32 48 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
      <path d="M36 45 L212 45" stroke="#2563eb" stroke-width="2"/>
      <path d="M74 46 L158 46 L124 59 L62 57 Z" fill="#cbd5e1" stroke="#475569" stroke-width="1.4"/>
      <rect x="86" y="48" width="44" height="8" rx="2" fill="#475569"/>
      <path d="M184 39 L204 43 L184 43 Z" fill="#0f172a"/>
      <g fill="#1e293b">
        ${Array.from({length: 13}, (_, i) => `<rect x="${60 + i*9}" y="40.5" width="3.4" height="3.6" rx="0.8"/>`).join('')}
      </g>
      <ellipse cx="76" cy="52" rx="11" ry="2.8" fill="#38bdf8" opacity="0.88"/>
    </svg>`;
  }

  // star600 — full-length double-deck quad-engine flagship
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
    <ellipse cx="114" cy="60" rx="13" ry="5.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
    <ellipse cx="148" cy="60" rx="13" ry="5.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
  </svg>`;
}
