// MyPet Uzbekistan — Offline-First Local Storage Layer
const STORAGE_KEY = 'mypet_uz_v5';
const THEME_KEY = 'mypet_uz_theme';
const VALID_FILTERS = ['all', 'pet', 'livestock', 'needs'];

function nowIso() {
  return new Date().toISOString();
}

function detectInitialLang(tg) {
  try {
    const saved = localStorage.getItem(STORAGE_KEY + '_lang');
    if (saved && I18N[saved]) return saved;
  } catch (_) {}
  const tgLang = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code;
  if (tgLang) {
    if (tgLang.startsWith('ru')) return 'ru';
    if (tgLang.startsWith('en')) return 'en';
    if (tgLang.startsWith('uz')) return 'uz';
  }
  return 'uz';
}

function getSavedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'dark' ? 'dark' : 'light';
  } catch (_) {
    return 'light';
  }
}

function applyTheme(theme, tg) {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (_) {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#1C1F24' : '#FFFFFF');
  if (tg) {
    try {
      if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor(isDark ? '#1C1F24' : '#FFFFFF');
      if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor(isDark ? '#121417' : '#F4F9F6');
    } catch (_) {}
  }
}

function loadAppState(tg) {
  let parsed = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) parsed = JSON.parse(raw);
  } catch (_) {}

  const houses = (parsed && Array.isArray(parsed.houses)) ? parsed.houses : [];
  const animals = (parsed && Array.isArray(parsed.animals)) ? parsed.animals : [];
  const deletedHouses = (parsed && Array.isArray(parsed.deletedHouses)) ? parsed.deletedHouses : [];
  const deletedAnimals = (parsed && Array.isArray(parsed.deletedAnimals)) ? parsed.deletedAnimals : [];
  const lang = (parsed && parsed.lang && I18N[parsed.lang]) ? parsed.lang : detectInitialLang(tg);
  const theme = getSavedTheme();
  const homeFilter = (parsed && VALID_FILTERS.includes(parsed.homeFilter)) ? parsed.homeFilter : 'all';
  const animalCategoryFilter = (parsed && VALID_FILTERS.includes(parsed.animalCategoryFilter)) ? parsed.animalCategoryFilter : 'all';
  const animalHouseFilter = (parsed && typeof parsed.animalHouseFilter === 'string' && (parsed.animalHouseFilter === 'all' || houses.some(h => h.id === parsed.animalHouseFilter)))
    ? parsed.animalHouseFilter
    : 'all';
  const vetRegionFilter = (parsed && typeof parsed.vetRegionFilter === 'string' && (parsed.vetRegionFilter === 'all' || REGIONS.some(r => r.id === parsed.vetRegionFilter)))
    ? parsed.vetRegionFilter
    : 'all';

  return {
    lang,
    theme,
    homeFilter,
    animalHouseFilter,
    animalCategoryFilter,
    houseSearch: '',
    animalSearch: '',
    vetRegionFilter,
    houses,
    animals,
    deletedHouses,
    deletedAnimals,
    lastSyncAt: (parsed && parsed.lastSyncAt) ? parsed.lastSyncAt : null,
    pendingSync: Boolean(parsed && parsed.pendingSync),
    profileUpdatedAt: (parsed && parsed.profileUpdatedAt) ? parsed.profileUpdatedAt : nowIso(),
    cachedTgProfile: (parsed && parsed.cachedTgProfile) ? parsed.cachedTgProfile : null
  };
}

function saveAppState(state, markPending = false) {
  if (markPending) state.pendingSync = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      lang: state.lang,
      theme: state.theme,
      homeFilter: state.homeFilter,
      animalHouseFilter: state.animalHouseFilter,
      animalCategoryFilter: state.animalCategoryFilter,
      vetRegionFilter: state.vetRegionFilter,
      houses: state.houses,
      animals: state.animals,
      deletedHouses: state.deletedHouses,
      deletedAnimals: state.deletedAnimals,
      lastSyncAt: state.lastSyncAt,
      pendingSync: state.pendingSync,
      profileUpdatedAt: state.profileUpdatedAt,
      cachedTgProfile: state.cachedTgProfile
    }));
    localStorage.setItem(STORAGE_KEY + '_lang', state.lang);
    localStorage.setItem(THEME_KEY, state.theme === 'dark' ? 'dark' : 'light');
  } catch (_) {}
}
