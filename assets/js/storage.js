// MyPet Uzbekistan — Local Storage Persistence
// Every change (language, filters, houses, animals, vaccine counts)
// is saved automatically in localStorage on this device.

const STORAGE_KEY = 'mypet_uz_prod_v1';
const VALID_FILTERS = ['all', 'pet', 'livestock', 'needs'];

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

function loadAppState(tg) {
  let parsed = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) parsed = JSON.parse(raw);
  } catch (_) {}

  const houses = (parsed && Array.isArray(parsed.houses)) ? parsed.houses : [];
  const animals = (parsed && Array.isArray(parsed.animals)) ? parsed.animals : [];
  const lang = (parsed && parsed.lang && I18N[parsed.lang]) ? parsed.lang : detectInitialLang(tg);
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
    homeFilter,
    animalHouseFilter,
    animalCategoryFilter,
    houseSearch: '',
    animalSearch: '',
    vetRegionFilter,
    houses,
    animals
  };
}

function saveAppState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      lang: state.lang,
      homeFilter: state.homeFilter,
      animalHouseFilter: state.animalHouseFilter,
      animalCategoryFilter: state.animalCategoryFilter,
      vetRegionFilter: state.vetRegionFilter,
      houses: state.houses,
      animals: state.animals
    }));
    localStorage.setItem(STORAGE_KEY + '_lang', state.lang);
  } catch (_) {}
}
