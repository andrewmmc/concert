export const ENGLISH = 'en';
export const TRADITIONAL_CHINESE = 'zh-HK';

const STORAGE_KEY = 'concert-locale';

const messages = {
  en: {
    siteName: 'Hong Kong & Macau Concert Seats View',
    siteDescription: 'Interactive 3D seating plans with stage and seating-area views for Hong Kong and Macau concert venues.',
    shortBrand: 'HK & Macau Seats',
    skipToContent: 'Skip to seat controls',
    skipToVenues: 'Skip to venues',
    homeKicker: 'Hong Kong & Macau concert venues',
    homeTitle: 'Pick a venue. Find your seat.',
    homeIntro: 'Explore interactive 3D seating plans, search any section, row and seat, then check the view of the stage before you buy.',
    venues: 'Venues',
    layouts: 'Layouts',
    openViewer: 'Open 3D view',
    liveModel: '3D Seat View',
    viewerPanelLabel: 'Current venue',
    canvasLabel: '3D view of the venue seating plan. Click or search for a seat, then switch between its stage and seating-area views.',
    venue: 'Venue',
    seatingLayout: 'Seating layout',
    comingSoon: 'coming soon',
    officialPlan: 'Official seating plan (PDF)',
    settings: 'Settings',
    autoRotate: 'Auto-rotate',
    roofStructure: 'Roof structure',
    sideLabels: 'Side labels',
    showEffects: 'Show lighting & effects',
    crowdPerformer: 'Crowd & singer',
    lightsticks: 'Light-sticks',
    lightstickMixed: 'Venue mix',
    lightstickPink: 'Pink',
    lightstickBlue: 'Blue',
    lightstickPurple: 'Purple',
    lightstickGreen: 'Green',
    lightstickRed: 'Red',
    lightstickWhite: 'White',
    lightstickRainbow: 'Rainbow',
    lightstickCustom: 'Custom colour',
    roofOpen: 'Retractable roof open',
    nightView: 'Night view',
    findSeat: 'Find a seat',
    sectionShort: 'Sec',
    section: 'Section',
    row: 'Row',
    seat: 'Seat',
    goToSeat: 'Go to seat',
    noSeatSelected: 'No seat selected',
    selectSeatHint: 'Select a seat for its stage and seating-area views',
    viewFromSeat: 'Stage view',
    seatSurroundings: 'Seat area',
    unselectSeat: 'Unselect seat',
    shareSeat: 'Share',
    copySeatLink: 'Copy link',
    shareSeatLabel: 'Share a link to this seat',
    seatLinkShared: 'Seat link shared',
    seatLinkCopied: 'Seat link copied',
    seatLinkCopyFailed: 'Couldn’t copy — the seat link is in the address bar',
    linkedSeatNotFound: 'Linked seat not found on this layout — showing the overview.',
    controlsHint: 'Drag · orbit  |  Scroll · zoom  |  Right-drag · pan',
    touchHint: 'Drag · orbit  |  Pinch · zoom  |  Tap · seat',
    resetView: 'Reset view',
    resetCamera: 'Reset camera position',
    seatNotFound: 'Seat not found — check Sec / Row / Seat.',
    performanceArea: 'Performance area',
    wheelchairPlatform: 'Wheelchair Platform',
    wheelchairDetails: 'Promenade · rows 14–15 · wheelchair patron + minder',
    language: 'Language',
    traditionalChinese: 'Traditional Chinese',
    english: 'English',
    viewClear: 'Clear view',
    viewPartial: 'Partial view',
    viewRestricted: 'Restricted view',
    viewBasis: 'Show set-up, effects on',
    viewStageHidden: 'stage {pct}% hidden',
    viewScreenHidden: 'screens {pct}% hidden',
    obstructedSeats: 'Tint obstructed views',
    obstruction_plan: 'marked on official plan',
    obstruction_speaker: 'speaker stack',
    obstruction_truss: 'lighting truss',
    obstruction_screen: 'screen',
    obstruction_mixDesk: 'mixing desk',
    obstruction_roof: 'roof',
    seatPlanEstimated: 'Estimated seating plan',
    seatPlanPartial: 'Partly estimated seating plan',
    seatPlanEstimatedInfo: 'Seat numbers on this plan are estimated, not taken from an official or ticketing seat map. Check your ticket against the official plan.',
    seatPlanPartialInfo: 'Some seat numbers on this plan are estimated rather than taken from an official or ticketing seat map.',
    seatEstimated: 'Estimated seat number — not from an official seat map',
    seatPartlyEstimated: 'Some seat numbers in this section are estimated',
  },
  'zh-HK': {
    siteName: '港澳演唱會座位視圖',
    siteDescription: '香港及澳門演唱會場地互動 3D 座位表，提供個別座位的舞台及周邊視角。',
    shortBrand: 'HK & Macau Seats',
    skipToContent: '跳至座位控制',
    skipToVenues: '跳至場館',
    homeKicker: '港澳演唱會場館',
    homeTitle: '選擇場館，找出你的座位。',
    homeIntro: '瀏覽互動 3D 座位表，搜尋任何區域、行及座位，購票前先查看舞台視角。',
    venues: '場館',
    layouts: '座位配置',
    openViewer: '開啟 3D 視圖',
    liveModel: '3D 座位視圖',
    viewerPanelLabel: '目前場館',
    canvasLabel: '場館座位表的 3D 視圖。按一下或搜尋座位，即可切換舞台及座位周邊視角。',
    venue: '場館',
    seatingLayout: '座位配置',
    comingSoon: '即將推出',
    officialPlan: '官方座位表（PDF）',
    settings: '設定',
    autoRotate: '自動旋轉',
    roofStructure: '上蓋結構',
    sideLabels: '區域標示',
    showEffects: '演唱會燈光效果',
    crowdPerformer: '觀眾及歌手',
    lightsticks: '螢光棒',
    lightstickMixed: '場館預設',
    lightstickPink: '粉紅色',
    lightstickBlue: '藍色',
    lightstickPurple: '紫色',
    lightstickGreen: '綠色',
    lightstickRed: '紅色',
    lightstickWhite: '白色',
    lightstickRainbow: '彩虹',
    lightstickCustom: '自訂顏色',
    roofOpen: '開合式上蓋打開',
    nightView: '夜間景觀',
    findSeat: '尋找座位',
    sectionShort: '區',
    section: '區域',
    row: '行',
    seat: '座位',
    goToSeat: '前往座位',
    noSeatSelected: '尚未選擇座位',
    selectSeatHint: '選擇座位，即可查看舞台及座位周邊視角',
    viewFromSeat: '舞台視角',
    seatSurroundings: '座位周邊',
    unselectSeat: '取消選擇座位',
    shareSeat: '分享',
    copySeatLink: '複製連結',
    shareSeatLabel: '分享此座位的連結',
    seatLinkShared: '已分享座位連結',
    seatLinkCopied: '已複製座位連結',
    seatLinkCopyFailed: '未能複製 — 座位連結已在網址列',
    linkedSeatNotFound: '此座位配置找不到連結中的座位 — 現顯示全景。',
    controlsHint: '拖曳 · 環繞  |  滾輪 · 縮放  |  右鍵拖曳 · 平移',
    touchHint: '拖曳 · 環繞  |  雙指 · 縮放  |  輕按 · 座位',
    resetView: '重設視角',
    resetCamera: '重設鏡頭位置',
    seatNotFound: '找不到座位 — 請檢查區域、行及座位號碼。',
    performanceArea: '表演區',
    wheelchairPlatform: '輪椅平台',
    wheelchairDetails: '平台層 · 第 14 至 15 行 · 輪椅使用者及陪同者',
    language: '語言',
    traditionalChinese: '繁體中文',
    english: 'English',
    viewClear: '視線清晰',
    viewPartial: '部分視線受阻',
    viewRestricted: '視線受限',
    viewBasis: '按開啟燈光效果的演出佈置計算',
    viewStageHidden: '舞台 {pct}% 被遮擋',
    viewScreenHidden: '屏幕 {pct}% 被遮擋',
    obstructedSeats: '標示視線受阻座位',
    obstruction_plan: '官方座位表標示',
    obstruction_speaker: '喇叭陣列',
    obstruction_truss: '燈架',
    obstruction_screen: '屏幕',
    obstruction_mixDesk: '混音台',
    obstruction_roof: '上蓋',
    seatPlanEstimated: '座位圖為估算',
    seatPlanPartial: '部分座位圖為估算',
    seatPlanEstimatedInfo: '此座位圖的座位號碼為估算，並非取自官方或售票座位圖。請以門票及官方座位表為準。',
    seatPlanPartialInfo: '此座位圖部分座位號碼為估算，並非取自官方或售票座位圖。',
    seatEstimated: '座位號碼為估算，並非取自官方座位圖',
    seatPartlyEstimated: '此區部分座位號碼為估算',
  },
};

const zhVenueText = {
  hkc: {
    name: '香港體育館',
    subtitle: '四面台 360° 座位配置',
    dims: '場館 40 米 × 40 米 · 樓底高 23 米 · 41 米倒金字塔形上蓋',
    roofLabel: '場館上蓋結構',
    sides: ['紅閘 40 段', '藍閘 50 段', '綠閘 60 段', '黃閘 70 段'],
  },
  qes: {
    name: '伊利沙伯體育館',
    subtitle: '多用途場館 · 五種官方座位配置',
    dims: '場館設三層看台（3 樓地面層 · 4 樓 · 5 樓），圍繞中央場地',
    roofLabel: '天花及燈光吊架',
    sides: ['紅色座椅', '橙黃色座椅', '綠色座椅', '藍色座椅', '場地座椅'],
  },
  kta: {
    name: '啟德體藝館',
    subtitle: '正面舞台演唱會座位配置',
    dims: '102–113、207–208 區及場地 A–J 區 · 互動模型座位',
    roofLabel: '場館上蓋結構',
    sides: ['翡翠綠座椅', '炭灰座椅', '銀灰座椅', '場地座椅', '輪椅席位'],
  },
  kts: {
    name: '啟德主場館',
    subtitle: '固定主場館座位表',
    dims: '47,459 個看台座位 · 512 個陪同者及 512 個輪椅席位 · 101–110、201–203、212–240 及 501–539 區',
    roofLabel: '開合式上蓋結構',
    sides: ['內圈 101–110 區', '下層 201–240 區', '上層 501–539 區', '無障礙座位（WX 行）', '貴賓席'],
  },
  hks: {
    name: '香港大球場',
    subtitle: '掃桿埔 · 東西看台設上蓋的露天球場',
    dims: '39,635 個座位 · 主層 101–139、廂房層 201–232 及高層 301–334 區 · 草地球場 130 米 × 74 米',
    roofLabel: '東西看台帳篷上蓋及拱架',
    sides: ['主層 101–139 區', '廂房層 201–232 區', '高層 301–334 區', '草地座位區（正面舞台）'],
  },
  awe: {
    name: '亞洲國際博覽館（1 號展館）',
    subtitle: '1 號展館 AWA-ES-22297-23 Rev4 · MIRROR 2023 演唱會',
    dims: '9,932 個座位 · 第 9 區 A–H 行為估算座位',
    roofLabel: '展館上蓋結構',
    sides: ['看台座椅', '場地座椅'],
  },
  'awe-halls': {
    name: '亞洲國際博覽館（6、8 及 10 號展館）',
    subtitle: 'VIVA TH8400 及 TH5600 正面舞台座位表',
    dims: '6、8 及 10 號展館 VIVA 正面舞台座位配置',
    roofLabel: '8 及 10 號展館上蓋結構',
    sides: ['8 號展館地面座位', '10 號展館梯級座位'],
  },
  hkcec: {
    name: '香港會議展覽中心',
    subtitle: '灣仔 5BC 展覽廳（前稱 3 號展覽廳）· 正面舞台連伸展台及 B 台',
    dims: '5BC 展覽廳 · 78 米 × 104 米 · 淨高 10.5 米',
    roofLabel: '展覽廳弧形天花',
    sides: ['場地 S2–S19 區（藍色座椅）', '場地 S21–S49 區（紅色座椅）', 'S101–S109 區看台（黃色）', 'S201–S209 區看台（綠色）'],
  },
  'galaxy-arena': {
    name: '銀河綜藝館',
    subtitle: '澳門銀河 · 正面舞台及中央舞台演唱會座位表',
    dims: '一層 101–115 區 · 二層 201–219 區 · 三層 301–317 區',
    roofLabel: '上蓋桁架及中央大屏幕',
    sides: ['深紅座椅', '酒紅座椅', '場地座椅', '輪椅席位'],
  },
  'cotai-arena': {
    name: '威尼斯人綜藝館',
    subtitle: '澳門威尼斯人（前稱金光綜藝館）· 正面舞台及四面台演唱會座位配置',
    dims: '下層 101–126 區（設伸縮座椅）、貴賓席及上層 201–232 區，圍繞 26 米 × 61 米場地 · 最多 14,000 人',
    roofLabel: '天花鋼架及吊掛系統',
    sides: ['深藍色座椅', '貴賓席座椅', '場地座椅', '輪椅席位', 'LED 環形燈帶'],
  },
  'studio-city': {
    name: '新濠影滙綜藝館',
    subtitle: '新濠影滙 · 正面舞台及伸展台演唱會座位表',
    dims: '一層 102–113 及 205–210 區 · 306–309 區貴賓席 · 16 間貴賓包廂 · 最多 5,000 人',
    roofLabel: '天花鋼架及走道',
    sides: ['深紅座椅', '306–309 區貴賓席', '場地紅色座椅', '貴賓包廂'],
  },
  'macao-forum': {
    name: '澳門綜藝館',
    subtitle: '綜藝一館 · 新口岸 · 正面舞台演唱會座位表（估算）',
    dims: '看台 101–120 區 · 45 米 × 25 米表演區 · 官方 4,055 個座位',
    roofLabel: '天花網架及燈陣',
    sides: ['黃色看台座椅', '綠色前排及角位座椅', '場地 F1–F6 區座椅', '控制室及貴賓室'],
  },
};

const zhLayoutText = {
  'hkc:center-stage': { name: '四面台' },
  'hkc:end-stage': { name: '三面台' },
  'qes:end-stage': { name: '正面舞台' },
  'qes:3-side-end-stage': { name: '三面舞台' },
  'qes:central-stage': { name: '中央舞台' },
  'qes:boxing-ring': { name: '擂台' },
  'qes:central-court': { name: '中央場地' },
  'kta:end-stage': { name: '正面舞台' },
  'kts:stadium': { name: '主場館' },
  'hks:end-stage': { name: '正面舞台', dims: '草地座位 A1–C5 區 · 北看台位於舞台後方不開放' },
  'hks:stadium': { name: '大球場', dims: '主層、廂房層及高層看台' },
  'awe:end-stage': { name: '正面舞台' },
  'awe-halls:th8400': {
    name: '6、8 及 10 號展館 · 正面舞台',
    dims: '8 號展館地面 A–C 區及 10 號展館梯級 C–D 區',
  },
  'cotai-arena:end-stage': { name: '正面舞台' },
  'cotai-arena:centre-stage': { name: '四面台' },
  'awe-halls:th5600': {
    name: '8 及 10 號展館 · 正面舞台',
    dims: '8 號展館地面 A–B 區及 10 號展館梯級 C–D 區',
  },
  'galaxy-arena:end-stage': { name: '正面舞台' },
  'galaxy-arena:center-stage': { name: '中央舞台' },
  'studio-city:end-stage': { name: '正面舞台' },
  'studio-city:runway': { name: '正面舞台連伸展台' },
  'macao-forum:end-stage': {
    name: '正面舞台',
    dims: '看台 102–116 區 · 場地 F1–F6 區 · 官方 4,055 個座位',
  },
  'hkcec:end-stage': {
    name: '5BC 展覽廳 · 正面舞台',
    dims: '場地 S2–S49 區 · 看台 S101–S109 及 S201–S209 區',
  },
};

const zhKnownText = {
  'Lower Tier': '下層看台',
  'Promenade Level': '平台層',
  'Upper Tier': '上層看台',
  'Arena Floor': '場地座位',
  'Inner Bowl': '內圈看台',
  'Lower Bowl': '下層看台',
  'Upper West Stand': '西面上層看台',
  'Lower Level': '下層看台',
  'Upper Level': '上層看台',
  'Level 1': '一層看台',
  'Level 2': '二層看台',
  'Level 3': '三層看台',
  'Wheelchair / companion position': '輪椅／陪同者席位',
  'Wheelchair position': '輪椅席位',
  'Restricted view': '視線受阻區',
  'Hall 8 floor': '8 號展館地面座位',
  'Hall 10 riser': '10 號展館梯級座位',
  'Hall floor': '展覽廳場地座位',
  'Lower retractable stand': '下層伸縮看台',
  'Upper retractable stand': '上層伸縮看台',
  'Seating': '座位區',
  'Upper Bowl': '上層看台',
  'VIP Box': '貴賓席',
  'VIP seats': '貴賓席座位',
  'Club Seats': '貴賓席',
  'Telescopic seats': '伸縮座椅',
  'Fixed seats': '固定座位',
  'Stand': '看台',
  'North Stand 北看台': '北看台',
  'East Stand 東看台': '東看台',
  'South Stand 南看台': '南看台',
  'West Stand 西看台': '西看台',
  'Arena Floor 場地': '場地座位',
  'Main Level': '主層',
  'Suite Level': '廂房層',
  'Pitch Floor': '草地座位',
  'North Stand': '北看台',
  'East Stand': '東看台',
  'South Stand': '南看台',
  'West Stand': '西看台',
  'Brown Gate 啡閘': '啡閘',
  'Red Gate 40s': '紅閘 40 段',
  'Blue Gate 50s': '藍閘 50 段',
  'Green Gate 60s': '綠閘 60 段',
  'Yellow Gate 70s': '黃閘 70 段',
};

export function normalizeLocale(locale) {
  return locale === TRADITIONAL_CHINESE ? TRADITIONAL_CHINESE : ENGLISH;
}

export function detectLocale(languages = []) {
  const list = Array.isArray(languages) ? languages : [languages];
  const traditional = list.some((language) => {
    const tag = String(language || '');
    return /(?:^|-)HK(?:-|$)/i.test(tag) ||
      /^zh-(?:Hant|TW|MO)(?:-|$)/i.test(tag);
  });
  return traditional ? TRADITIONAL_CHINESE : ENGLISH;
}

export function initialLocale({ storage, languages } = {}) {
  try {
    const saved = storage?.getItem(STORAGE_KEY);
    if (saved === ENGLISH || saved === TRADITIONAL_CHINESE) return saved;
  } catch {
    // Browser privacy settings can make localStorage unavailable.
  }
  return detectLocale(languages);
}

export function saveLocale(locale, storage) {
  try {
    storage?.setItem(STORAGE_KEY, normalizeLocale(locale));
  } catch {
    // Keep the active locale even when persistence is unavailable.
  }
}

export function translate(locale, key) {
  return messages[normalizeLocale(locale)][key] ?? messages.en[key] ?? key;
}

/**
 * @param {{ id: string, label?: string, zh?: string, dims?: string } | null} [layout]
 */
export function getVenueText(locale, venue, layout = null) {
  if (normalizeLocale(locale) === ENGLISH) {
    return {
      name: venue.name,
      subtitle: venue.subtitle,
      dims: layout?.dims || venue.dims,
      roofLabel: venue.roofLabel,
      sides: venue.sides.map((side) => side.name),
      layoutName: layout?.label,
    };
  }

  const venueText = zhVenueText[venue.id] || {};
  const layoutText = layout ? zhLayoutText[`${venue.id}:${layout.id}`] || {} : {};
  const sourceDims = layout?.dims || venue.dims || '';
  const seatCount = sourceDims.match(/([\d,]+) (?:modelled|PDF|drawn) seats/)?.[1];
  let dims = layoutText.dims || venueText.dims || sourceDims;
  if (seatCount && !dims.includes(seatCount)) dims += ` · ${seatCount} 個座位`;
  return {
    name: venueText.name || venue.zh || venue.name,
    subtitle: venueText.subtitle || venue.subtitle,
    dims,
    roofLabel: venueText.roofLabel,
    sides: venueText.sides || venue.sides.map((side) => side.name),
    layoutName: layoutText.name || layout?.zh || layout?.label,
  };
}

function zhSeatMain(venueId, placement) {
  const parts = [];
  if (venueId === 'awe-halls') parts.push(`${placement.hall} 號館`);
  const section = venueId === 'awe-halls' ? placement.block : placement.sec ?? placement.block;
  parts.push(`${section} 區`);
  parts.push(`${placement.row} 行`);
  parts.push(`${placement.seat} 號座位`);
  return parts.join(' · ');
}

function localizeKnownText(text) {
  if (!text) return '';
  if (zhKnownText[text]) return zhKnownText[text];
  return text
    .replace(/^Accessible seating · Section (\d+)$/, '無障礙座位 · $1 區')
    .replace(/^Wheelchair \/ accessible seating at the stadium concourse$/, '主場館大堂層的輪椅／無障礙座位')
    .replace(/^Inner Bowl ·/, '內圈看台 ·')
    .replace(/^Lower Level ·/, '下層看台 ·')
    .replace(/^Upper Level ·/, '上層看台 ·');
}

export function describeSeat(locale, venue, placement, fallback) {
  if (normalizeLocale(locale) === ENGLISH) return fallback;
  const venueText = getVenueText(locale, venue);
  const zone = localizeKnownText(placement.zone);
  const tier = localizeKnownText(placement.tier);
  const detail = [zone, tier].filter((value, index, values) => value && values.indexOf(value) === index).join(' — ');
  return {
    main: zhSeatMain(venue.id, placement),
    sub: detail || venueText.name,
  };
}

// Badge text for a sight-line assessment from src/lib/sightlines.js, e.g.
// "Partial view: speaker stack" with "stage 25% hidden · Show set-up, effects on".
export function describeSightline(locale, view) {
  const t = (key) => translate(locale, key);
  const zh = normalizeLocale(locale) === TRADITIONAL_CHINESE;
  const level = t(view.level === 'restricted' ? 'viewRestricted' : view.level === 'partial' ? 'viewPartial' : 'viewClear');
  const causes = view.causes.slice(0, 2).map((kind) => t(`obstruction_${kind}`)).join(zh ? '、' : ', ');
  const percent = (key, share) => t(key).replace('{pct}', String(Math.round(share * 100)));
  const detail = [
    view.stage > 0 && percent('viewStageHidden', view.stage),
    view.screen > 0 && percent('viewScreenHidden', view.screen),
    t('viewBasis'),
  ].filter(Boolean).join(' · ');
  return { label: causes ? `${level}${zh ? '：' : ': '}${causes}` : level, detail };
}

export function describeStage(locale, venue, layout, fallback) {
  if (normalizeLocale(locale) === ENGLISH) return fallback;
  if (venue.id === 'kts') return '球場';
  return getVenueText(locale, venue, layout).layoutName || fallback;
}

export function describeWheelchair(locale, data) {
  if (normalizeLocale(locale) === ENGLISH) {
    return {
      main: data.main,
      sub: data.sub,
    };
  }
  return {
    main: data.main ? localizeKnownText(data.main) : `${translate(locale, 'wheelchairPlatform')} ${data.id}`,
    sub: data.sub ? localizeKnownText(data.sub) : translate(locale, 'wheelchairDetails'),
  };
}

export function updateDocumentLocale(locale) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeLocale(locale);
  document.documentElement.lang = normalized;
  document.title = translate(normalized, 'siteName');
  const pageDescription = normalized === TRADITIONAL_CHINESE
    ? document.body?.dataset.descriptionZhHk
    : document.body?.dataset.descriptionEn;
  document.querySelector('meta[name="description"]')
    ?.setAttribute('content', pageDescription || translate(normalized, 'siteDescription'));
}
