// MyPet Uzbekistan — Multi-Page Local Application Controller
(function () {
  'use strict';

  const PAGE = document.body.dataset.page || 'home';

  // Telegram WebApp SDK (with graceful browser fallback)
  const tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  const isTelegramEnv = Boolean(tg && tg.initData && tg.initData.length > 0);
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor('#FFFFFF');
      if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor('#F4F9F6');
    } catch (_) {}
  }

  function haptic(type = 'light') {
    try {
      if (tg && tg.HapticFeedback) {
        if (type === 'success' || type === 'warning' || type === 'error') {
          tg.HapticFeedback.notificationOccurred(type);
        } else {
          tg.HapticFeedback.impactOccurred(type);
        }
      }
    } catch (_) {}
  }

  const state = loadAppState(tg);
  applyTheme(state.theme, tg);
  state.tab = PAGE;
  let coverageChart = null;

// ============================================================
// THEME, PERSISTENCE & ACCOUNT / TELEGRAM LOGIN
// ============================================================
function isLoggedIn() {
  const auth = window.MyPetAuth;
  if (auth && auth.getSession()) return true;
  if (state.cachedTgProfile && (state.cachedTgProfile.id || state.cachedTgProfile.telegram_id)) return true;
  return false;
}

function renderAuthGate() {
  const auth = window.MyPetAuth;
  const cfg = auth ? auth.getConfig() : { configured: false, bot: 'mypet_uz_bot' };

  const loginControl = (cfg.configured && isTelegramEnv)
    ? `<button type="button" data-action="tg-miniapp-login" class="tg-login-btn w-full py-3.5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2">
         <i data-lucide="send" class="w-4 h-4"></i>
         <span>${escapeHtml(t('tgLoginBtn'))}</span>
       </button>`
    : (cfg.configured && !isTelegramEnv)
      ? `<div id="tg-widget-slot" class="flex justify-center pt-1"></div>`
      : `<a href="https://t.me/${escapeHtml(cfg.bot)}" target="_blank" rel="noopener" class="tg-login-btn w-full py-3.5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2">
           <i data-lucide="send" class="w-4 h-4"></i>
           <span>${escapeHtml(t('tgLoginBtn'))}</span>
         </a>`;

  return `
    <div class="fade-in pt-4 pb-8">
      <section class="bg-white rounded-3xl border border-brand-200/80 overflow-hidden shadow-sm">
        <img src="./assets/images/hero-banner.png" alt="MyPet" class="hero-art max-h-56 object-center bg-[#F4F9F6]" />
        <div class="p-6 text-center space-y-4">
          <div class="space-y-1.5">
            <h2 class="text-xl font-extrabold text-slate-900">${escapeHtml(t('emptyWelcomeTitle'))}</h2>
            <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(t('tgAutoHint'))}</p>
          </div>
          ${loginControl}
        </div>
      </section>
    </div>
  `;
}

function persist(markPending = false) {
  saveAppState(state, markPending);
  if (markPending && window.MyPetAuth) {
    window.MyPetAuth.scheduleSync(state, (res) => {
      if (res && res.ok && state.tab === 'account') render();
    });
  }
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  state.profileUpdatedAt = nowIso();
  applyTheme(state.theme, tg);
  persist(true);
  render();
}

function mountTelegramLoginWidget() {
  const slot = document.getElementById('tg-widget-slot');
  if (!slot || isTelegramEnv) return;
  const cfg = window.MyPetAuth ? window.MyPetAuth.getConfig() : { bot: 'mypet_uz_bot', configured: false };
  if (!cfg.configured) return;
  slot.innerHTML = '';
  const sc = document.createElement('script');
  sc.async = true;
  sc.src = 'https://telegram.org/js/telegram-widget.js?22';
  sc.setAttribute('data-telegram-login', cfg.bot);
  sc.setAttribute('data-size', 'large');
  sc.setAttribute('data-radius', '14');
  sc.setAttribute('data-request-access', 'write');
  sc.setAttribute('data-onauth', 'onMyPetTelegramAuth(user)');
  slot.appendChild(sc);
}

window.onMyPetTelegramAuth = async function (user) {
  try {
    await window.MyPetAuth.loginWithWidget(user);
    state.cachedTgProfile = {
      id: user.id,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      username: user.username || '',
      photo_url: user.photo_url || ''
    };
    persist(false);
    await window.MyPetAuth.syncNow(state);
    showToast(t('tgConnectedBadge'));
    render();
  } catch (err) {
    showToast((err && err.message) ? err.message : t('syncFailToast'), 'error');
  }
};

function renderAccountPage() {
  const auth = window.MyPetAuth;
  const cfg = auth ? auth.getConfig() : { configured: false, bot: 'mypet_uz_bot' };
  const session = auth ? auth.getSession() : null;
  const cloudProfile = auth ? auth.getProfile() : null;
  const tgUnsafe = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user : null;

  const displayProfile = cloudProfile || tgUnsafe || state.cachedTgProfile;
  const fullName = displayProfile
    ? [displayProfile.first_name, displayProfile.last_name].filter(Boolean).join(' ')
    : '';
  const username = displayProfile && displayProfile.username ? '@' + displayProfile.username : '';
  const tgId = displayProfile ? (displayProfile.telegram_id || displayProfile.id || '') : '';
  const photoUrl = displayProfile && displayProfile.photo_url ? displayProfile.photo_url : '';
  const initials = fullName ? fullName.trim().slice(0, 1).toUpperCase() : 'MP';

  const online = navigator.onLine;
  const statusText = !online
    ? t('offlineText')
    : session
      ? (state.pendingSync ? t('pendingSyncText') : t('syncedText'))
      : t('localModeText');
  const statusBadgeCls = !online || state.pendingSync
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : session
      ? 'bg-brand-50 text-brand-700 border-brand-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';
  const lastSyncStr = state.lastSyncAt ? new Date(state.lastSyncAt).toLocaleString() : t('neverSynced');

  const avatarHtml = photoUrl
    ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(fullName)}" class="w-14 h-14 rounded-2xl object-cover border border-emerald-200 shrink-0" />`
    : `<div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white font-extrabold text-xl flex items-center justify-center shrink-0">${escapeHtml(initials)}</div>`;

  const profileCard = displayProfile ? `
    <section class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-3.5">
      <div class="flex items-center gap-3.5">
        ${avatarHtml}
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <h2 class="text-base font-extrabold text-slate-900 truncate">${escapeHtml(fullName || 'Telegram User')}</h2>
          </div>
          ${username ? `<p class="text-xs font-semibold text-brand-700 truncate">${escapeHtml(username)}</p>` : ''}
          ${tgId ? `<p class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(t('tgIdLabel'))}: ${escapeHtml(String(tgId))}</p>` : ''}
        </div>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-bold border ${statusBadgeCls} shrink-0">${escapeHtml(statusText)}</span>
      </div>

      <div class="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 rounded-2xl px-3.5 py-2.5">
        <span>${escapeHtml(t('lastSyncLabel'))}</span>
        <span class="font-bold text-slate-800">${escapeHtml(lastSyncStr)}</span>
      </div>

      ${session ? `
        <div class="grid grid-cols-2 gap-2">
          <button type="button" data-action="sync-now" class="py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 tap-scale">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('syncNowBtn'))}</span>
          </button>
          <button type="button" data-action="sign-out" class="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 tap-scale">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('signOutBtn'))}</span>
          </button>
        </div>
      ` : (cfg.configured && isTelegramEnv ? `
        <button type="button" data-action="tg-miniapp-login" class="tg-login-btn w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
          <i data-lucide="send" class="w-4 h-4"></i>
          <span>${escapeHtml(t('tgLoginBtn'))}</span>
        </button>
      ` : ``)}
    </section>
  ` : `
    <section class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-5 text-center space-y-3.5">
      <div class="w-14 h-14 rounded-2xl bg-[#229ED9]/15 text-[#229ED9] mx-auto flex items-center justify-center">
        <i data-lucide="send" class="w-7 h-7"></i>
      </div>
      <div>
        <h2 class="text-base font-extrabold text-slate-900">${escapeHtml(t('tgNotConnected'))}</h2>
        <p class="text-xs text-slate-500 mt-1">${escapeHtml(t('tgAutoHint'))}</p>
      </div>

      ${cfg.configured && !isTelegramEnv ? `
        <div id="tg-widget-slot" class="flex justify-center pt-1"></div>
      ` : `
        <a href="https://t.me/${escapeHtml(cfg.bot)}" target="_blank" rel="noopener" class="tg-login-btn w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2">
          <i data-lucide="send" class="w-4 h-4"></i>
          <span>${escapeHtml(t('tgLoginBtn'))}</span>
        </a>

      `}
    </section>
  `;

  return `
    <div class="space-y-4 fade-in">
      ${profileCard}
      ${renderVet()}
    </div>
  `;
}

// ============================================================
// HELPERS
// ============================================================
function t(key) {
  return I18N[state.lang][key] !== undefined ? I18N[state.lang][key] : (I18N.en[key] || key);
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function uid(prefix) {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function getRegion(id) {
  return REGIONS.find(r => r.id === id) || REGIONS[0];
}

function getSpecies(id) {
  return SPECIES.find(s => s.id === id) || SPECIES[0];
}

function getHouseType(id) {
  return HOUSE_TYPES.find(h => h.id === id) || HOUSE_TYPES[0];
}

function getHouse(id) {
  return state.houses.find(h => h.id === id) || null;
}

function daysFromToday(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  if (isNaN(target.getTime())) return null;
  return Math.round((target - today) / 86400000);
}

function getAnimalStatus(a) {
  const total = Math.max(1, Number(a.totalCount) || 1);
  const vac = Math.min(total, Math.max(0, Number(a.vaccinatedCount) || 0));
  if (vac >= total) return 'vaccinated';
  if (vac > 0) return 'partial';
  return 'unvaccinated';
}

function getStats(houseId = null) {
  const list = houseId ? state.animals.filter(a => a.houseId === houseId) : state.animals;
  let total = 0;
  let vaccinated = 0;
  for (const a of list) {
    const tc = Math.max(0, Number(a.totalCount) || 0);
    const vc = Math.min(tc, Math.max(0, Number(a.vaccinatedCount) || 0));
    total += tc;
    vaccinated += vc;
  }
  const unvaccinated = Math.max(0, total - vaccinated);
  const pct = total > 0 ? Math.round((vaccinated / total) * 100) : 0;
  return { total, vaccinated, unvaccinated, pct, records: list.length };
}

function showToast(msg, variant = 'success') {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  const color = variant === 'error'
    ? 'bg-rose-600 text-white'
    : variant === 'warn'
      ? 'bg-amber-500 text-white'
      : 'bg-brand-700 text-white';
  el.className = `${color} px-4 py-2.5 rounded-2xl shadow-lg text-xs font-semibold flex items-center gap-2 fade-in`;
  el.innerHTML = `<span>${escapeHtml(msg)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2300);
}

function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(t('copiedToast'));
    }).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(t('copiedToast'));
  } catch (_) {}
  ta.remove();
}

// ============================================================
// REPORT GENERATION (Telegram / Copy / CSV / JSON)
// ============================================================
function buildTextReport() {
  const stats = getStats();
  const lines = [];
  lines.push(`🐾 MyPet Uzbekistan — ${t('heroTitle')}: ${stats.pct}%`);
  lines.push(`${t('housesLabel')}: ${state.houses.length} | ${t('animalsLabel')}: ${stats.total} | ${t('vaccinatedLabel')}: ${stats.vaccinated} | ${t('unvaccinatedLabel')}: ${stats.unvaccinated}`);
  lines.push('');
  for (const h of state.houses) {
    const hs = getStats(h.id);
    const reg = getRegion(h.regionId);
    lines.push(`🏠 ${h.label} (${reg[state.lang]}${h.district ? ', ' + h.district : ''})`);
    if (h.mahalla) lines.push(`   ${h.mahalla}`);
    const hAnimals = state.animals.filter(a => a.houseId === h.id);
    if (hAnimals.length === 0) {
      lines.push(`   —`);
    } else {
      for (const a of hAnimals) {
        const sp = getSpecies(a.species);
        const vacNames = (a.vaccines || []).map(v => VACCINES[v] ? VACCINES[v][state.lang] : v).join(', ');
        const tag = a.tagOrPassport ? ` [${a.tagOrPassport}]` : '';
        const next = a.nextVaccineDate ? ` | Next: ${a.nextVaccineDate}` : '';
        lines.push(`   ${sp.emoji} ${a.name}: ${a.vaccinatedCount}/${a.totalCount} ${t('vaccinatedLabel').toLowerCase()}${tag}${vacNames ? ' (' + vacNames + ')' : ''}${next}`);
      }
    }
    lines.push(`   → ${hs.vaccinated}/${hs.total} (${hs.pct}%)`);
    lines.push('');
  }
  return lines.join('\n').trim();
}

function buildCsv() {
  const headers = ['House', 'Region', 'District', 'Mahalla', 'Phone', 'Species', 'Category', 'Name', 'Total', 'Vaccinated', 'Unvaccinated', 'Tag_Passport', 'Vaccines', 'Sterilized', 'Last_Vaccine', 'Next_Due', 'Vet'];
  const csvEsc = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const rows = [headers.map(csvEsc).join(',')];
  for (const a of state.animals) {
    const h = getHouse(a.houseId);
    const reg = h ? getRegion(h.regionId)[state.lang] : '';
    const sp = getSpecies(a.species)[state.lang];
    const tc = Number(a.totalCount) || 0;
    const vc = Math.min(tc, Number(a.vaccinatedCount) || 0);
    const vacList = (a.vaccines || []).map(v => VACCINES[v] ? VACCINES[v][state.lang] : v).join('; ');
    rows.push([
      h ? h.label : '',
      reg,
      h ? h.district : '',
      h ? h.mahalla : '',
      h ? h.phone : '',
      sp,
      a.category,
      a.name,
      tc,
      vc,
      Math.max(0, tc - vc),
      a.tagOrPassport || '',
      vacList,
      a.sterilized ? 'Yes' : 'No',
      a.lastVaccineDate || '',
      a.nextVaccineDate || '',
      a.vetName || ''
    ].map(csvEsc).join(','));
  }
  return '\uFEFF' + rows.join('\n');
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================
// RENDER HEADER & NAV
// ============================================================
function updateChrome() {
  document.documentElement.lang = state.lang;
  document.getElementById('header-subtitle').textContent = t('subtitle');
  const tb = document.getElementById('theme-toggle-btn');
  if (tb) tb.innerHTML = state.theme === 'dark'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  document.querySelectorAll('.lang-btn').forEach(btn => {
    const active = btn.dataset.lang === state.lang;
    btn.className = active
      ? 'lang-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white text-brand-700 shadow-sm transition-all'
      : 'lang-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-700 transition-all';
  });

  const navLabels = {
    home: t('navHome'),
    houses: t('navHouses'),
    animals: t('navAnimals'),
    account: t('navAccount')
  };
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const active = btn.dataset.tab === state.tab;
    btn.className = active
      ? 'nav-btn flex flex-col items-center justify-center py-1.5 rounded-xl bg-brand-50 text-brand-700 transition-colors'
      : 'nav-btn flex flex-col items-center justify-center py-1.5 rounded-xl text-slate-400 hover:text-slate-600 transition-colors';
    const lbl = btn.querySelector('.nav-label');
    if (lbl) lbl.textContent = navLabels[btn.dataset.tab] || '';
  });

  const loggedIn = isLoggedIn();
  const fab = document.getElementById('fab-add');
  const bottomNav = document.querySelector('.bottom-nav');
  if (bottomNav) {
    bottomNav.classList.toggle('hidden', !loggedIn);
  }
  if (fab) {
    if (!loggedIn || state.tab === 'account' || state.tab === 'vet') {
      fab.classList.add('hidden');
    } else {
      fab.classList.remove('hidden');
    }
  }
}

// ============================================================
// VIEW 1: HOME DASHBOARD
// ============================================================
function renderHome() {
  const stats = getStats();
  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  const greeting = tgUser && tgUser.first_name
    ? `${t('heroGreetingTg')}, ${escapeHtml(tgUser.first_name)}!`
    : t('heroTitle');

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (stats.pct / 100) * circumference;

  // Reminders sorted by urgency (overdue / unvac / nearest date)
  const reminders = state.animals
    .map(a => ({ a, status: getAnimalStatus(a), diff: daysFromToday(a.nextVaccineDate) }))
    .filter(x => x.status !== 'vaccinated' || (x.diff !== null && x.diff <= 30))
    .sort((x, y) => {
      const dx = x.diff === null ? 9999 : x.diff;
      const dy = y.diff === null ? 9999 : y.diff;
      if (x.status !== 'vaccinated' && y.status === 'vaccinated') return -1;
      if (y.status !== 'vaccinated' && x.status === 'vaccinated') return 1;
      return dx - dy;
    });

  const filteredReminders = reminders.filter(({ a, status }) => {
    if (state.homeFilter === 'pet') return a.category === 'pet';
    if (state.homeFilter === 'livestock') return a.category === 'livestock';
    if (state.homeFilter === 'needs') return status !== 'vaccinated';
    return true;
  });

  const chipClass = (f) => state.homeFilter === f
    ? 'px-3 py-1.5 rounded-full text-xs font-semibold bg-brand-600 text-white shadow-sm whitespace-nowrap transition-all'
    : 'px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap hover:border-brand-300 transition-all';

  const _auth = window.MyPetAuth;
  const _cfg = _auth ? _auth.getConfig() : { configured: false, bot: 'mypet_uz_bot' };
  const _isSignedIn = Boolean((_auth && _auth.getSession()) || state.cachedTgProfile);
  const welcomeTgBtn = !_isSignedIn ? (
    _cfg.configured && isTelegramEnv
      ? `<button type="button" data-action="tg-miniapp-login" class="tg-login-btn w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2">
           <i data-lucide="send" class="w-4 h-4"></i>
           <span>${escapeHtml(t('tgLoginBtn'))}</span>
         </button>`
      : (_cfg.configured && !isTelegramEnv)
        ? `<div id="tg-widget-slot" class="flex justify-center pt-1"></div>`
        : `<a href="https://t.me/${escapeHtml(_cfg.bot)}" target="_blank" rel="noopener" class="tg-login-btn w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2">
             <i data-lucide="send" class="w-4 h-4"></i>
             <span>${escapeHtml(t('tgLoginBtn'))}</span>
           </a>`
  ) : '';

  const welcomeCardHtml = state.houses.length === 0 ? `
    <section class="bg-white rounded-3xl border border-brand-200/80 overflow-hidden shadow-sm">
      <img src="./assets/images/hero-banner.png" alt="MyPet" class="hero-art max-h-44 object-center bg-[#F4F9F6]" />
      <div class="p-4 space-y-2.5">
        <div>
          <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(t('emptyWelcomeTitle'))}</h3>
          <p class="text-xs text-slate-600 leading-relaxed mt-0.5">${escapeHtml(t('emptyWelcomeBody'))}</p>
        </div>
        ${welcomeTgBtn}
        <button type="button" data-action="add-house" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm inline-flex items-center justify-center gap-1.5 tap-scale">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>${escapeHtml(t('addHouse'))}</span>
        </button>
      </div>
    </section>` : '';

  return `
    <div class="space-y-4 fade-in">
      ${welcomeCardHtml}

      <!-- Hero Emerald Card -->
      <section class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 p-5 text-white shadow-lg shadow-brand-700/20">
        <div class="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none"></div>
        <div class="absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-brand-400/20 pointer-events-none"></div>

        <div class="relative flex items-center justify-between gap-4">
          <div class="space-y-1">
            <p class="text-xs font-medium text-emerald-100">${greeting}</p>
            <h2 class="text-2xl font-extrabold tracking-tight leading-tight">${stats.vaccinated}<span class="text-emerald-200 text-lg font-semibold"> / ${stats.total}</span></h2>
            <p class="text-[11px] text-emerald-100/90">${escapeHtml(t('vaccinatedLabel'))} • ${stats.unvaccinated} ${escapeHtml(t('unvaccinatedLabel').toLowerCase())}</p>
          </div>

          <!-- Progress Ring -->
          <div class="relative w-[84px] h-[84px] shrink-0">
            <svg class="w-full h-full -rotate-90" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r="${radius}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="8"/>
              <circle cx="42" cy="42" r="${radius}" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"
                stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" class="ring-transition"/>
            </svg>
            <div class="absolute inset-0 flex items-center justify-center">
              <span class="text-lg font-extrabold tracking-tight">${stats.pct}%</span>
            </div>
          </div>
        </div>

        <!-- Quick KPIs -->
        <div class="relative grid grid-cols-3 gap-2 mt-4 pt-3.5 border-t border-white/15">
          <button type="button" data-goto="houses" class="text-left rounded-xl bg-white/10 hover:bg-white/15 px-2.5 py-2 transition-colors">
            <div class="text-base font-extrabold leading-none">${state.houses.length}</div>
            <div class="text-[10px] text-emerald-100 mt-1">${escapeHtml(t('housesLabel'))}</div>
          </button>
          <button type="button" data-goto="animals" class="text-left rounded-xl bg-white/10 hover:bg-white/15 px-2.5 py-2 transition-colors">
            <div class="text-base font-extrabold leading-none">${stats.total}</div>
            <div class="text-[10px] text-emerald-100 mt-1">${escapeHtml(t('animalsLabel'))}</div>
          </button>
          <button type="button" data-goto="animals-needs" class="text-left rounded-xl ${stats.unvaccinated > 0 ? 'bg-amber-400/25 hover:bg-amber-400/35' : 'bg-white/10 hover:bg-white/15'} px-2.5 py-2 transition-colors">
            <div class="text-base font-extrabold leading-none">${stats.unvaccinated}</div>
            <div class="text-[10px] text-emerald-100 mt-1">${escapeHtml(t('unvaccinatedLabel'))}</div>
          </button>
        </div>
      </section>

      <!-- House Vaccination Coverage Chart -->
      <section class="bg-white rounded-3xl p-4 border border-emerald-100/80 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <h3 class="text-sm font-bold text-slate-800">${escapeHtml(t('chartTitle'))}</h3>
          <div class="flex items-center gap-2.5 text-[10px] font-semibold text-slate-500">
            <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-brand-600"></span>${escapeHtml(t('chartLegendVac'))}</span>
            <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-amber-400"></span>${escapeHtml(t('chartLegendUnvac'))}</span>
          </div>
        </div>
        <div class="relative h-48 w-full">
          ${state.houses.length > 0 && stats.total > 0
            ? '<canvas id="coverage-chart"></canvas>'
            : `<div class="h-full flex items-center justify-center text-xs text-slate-400">${escapeHtml(t('noDataChart'))}</div>`}
        </div>
      </section>

      <!-- Filter Chips -->
      <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button type="button" data-home-filter="all" class="${chipClass('all')}">${escapeHtml(t('filterAll'))}</button>
        <button type="button" data-home-filter="pet" class="${chipClass('pet')}">${escapeHtml(t('filterPets'))}</button>
        <button type="button" data-home-filter="livestock" class="${chipClass('livestock')}">${escapeHtml(t('filterLivestock'))}</button>
        <button type="button" data-home-filter="needs" class="${chipClass('needs')}">${escapeHtml(t('filterNeedsVac'))}</button>
      </div>

      <!-- Upcoming & Overdue Reminders -->
      <section class="space-y-2.5">
        <div class="flex items-center justify-between px-0.5">
          <h3 class="text-sm font-bold text-slate-800">${escapeHtml(t('remindersTitle'))}</h3>
          <span class="text-[11px] font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full">${filteredReminders.length}</span>
        </div>

        ${filteredReminders.length === 0 ? `
          <div class="bg-white rounded-2xl border border-emerald-100 p-5 text-center space-y-1.5">
            <div class="w-10 h-10 rounded-full bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i>
            </div>
            <p class="text-xs font-medium text-slate-600">${escapeHtml(t('noReminders'))}</p>
          </div>
        ` : filteredReminders.map(({ a, status, diff }) => {
          const sp = getSpecies(a.species);
          const h = getHouse(a.houseId);
          let dueBadge = '';
          if (diff !== null) {
            if (diff < 0) {
              dueBadge = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200/70">${escapeHtml(t('overdue'))} (${Math.abs(diff)} ${escapeHtml(t('daysAgo'))})</span>`;
            } else if (diff <= 30) {
              dueBadge = `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70">${escapeHtml(t('dueSoon'))} (${diff} ${escapeHtml(t('daysLeft'))})</span>`;
            }
          }
          const statusBadge = status === 'unvaccinated'
            ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">${a.vaccinatedCount}/${a.totalCount} ${escapeHtml(t('vaccinatedLabel'))}</span>`
            : status === 'partial'
              ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">${a.vaccinatedCount}/${a.totalCount} ${escapeHtml(t('vaccinatedLabel'))}</span>`
              : `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">${a.vaccinatedCount}/${a.totalCount} ${escapeHtml(t('vaccinatedLabel'))}</span>`;

          return `
            <div class="bg-white rounded-2xl border border-slate-100 p-3.5 shadow-sm flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-brand-50 flex items-center justify-center text-2xl shrink-0">${sp.emoji}</div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <p class="text-sm font-bold text-slate-800 truncate">${escapeHtml(a.name)}</p>
                </div>
                <p class="text-[11px] text-slate-500 truncate">${h ? escapeHtml(h.label) : ''}</p>
                <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                  ${statusBadge}
                  ${dueBadge}
                </div>
              </div>
              <div class="flex flex-col gap-1.5 shrink-0">
                ${status !== 'vaccinated' ? `
                  <button type="button" data-action="quick-vac-all" data-id="${escapeHtml(a.id)}" class="px-2.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-bold tap-scale whitespace-nowrap">
                    ✓ ${escapeHtml(t('quickDoneAll'))}
                  </button>
                ` : ''}
                <button type="button" data-action="edit-animal" data-id="${escapeHtml(a.id)}" class="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-semibold">
                  ${escapeHtml(t('edit'))}
                </button>
              </div>
            </div>`;
        }).join('')}
      </section>
    </div>
  `;
}

function mountCoverageChart() {
  const canvas = document.getElementById('coverage-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (coverageChart) {
    coverageChart.destroy();
    coverageChart = null;
  }
  const labels = state.houses.map(h => h.label.length > 14 ? h.label.slice(0, 13) + '…' : h.label);
  const vacData = state.houses.map(h => getStats(h.id).vaccinated);
  const unvacData = state.houses.map(h => getStats(h.id).unvaccinated);

  coverageChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: t('chartLegendVac'),
          data: vacData,
          backgroundColor: '#059669',
          borderRadius: 6,
          barPercentage: 0.72
        },
        {
          label: t('chartLegendUnvac'),
          data: unvacData,
          backgroundColor: '#FBBF24',
          borderRadius: 6,
          barPercentage: 0.72
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#064E3B',
          cornerRadius: 8,
          padding: 8
        }
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          ticks: { color: state.theme === 'dark' ? '#CBD5E1' : '#475569', font: { size: 11, weight: 600 } }
        },
        y: {
          stacked: true,
          beginAtZero: true,
          ticks: { precision: 0, color: '#94A3B8', font: { size: 10 } },
          grid: { color: state.theme === 'dark' ? '#2B313B' : '#E2E8F0', drawBorder: false }
        }
      }
    }
  });
}

// ============================================================
// VIEW 2: HOUSES
// ============================================================
function renderHouses() {
  const q = state.houseSearch.trim().toLowerCase();
  const filtered = state.houses.filter(h => {
    if (!q) return true;
    const reg = getRegion(h.regionId)[state.lang].toLowerCase();
    return h.label.toLowerCase().includes(q)
      || (h.district || '').toLowerCase().includes(q)
      || (h.mahalla || '').toLowerCase().includes(q)
      || reg.includes(q);
  });

  return `
    <div class="space-y-3.5 fade-in">
      <div class="flex items-center gap-2">
        <div class="relative flex-1">
          <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
          <input
            type="text"
            id="house-search-input"
            value="${escapeHtml(state.houseSearch)}"
            placeholder="${escapeHtml(t('searchHouses'))}"
            class="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
        <button type="button" data-action="add-house" class="px-3.5 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 shrink-0 tap-scale">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>${escapeHtml(t('addHouse'))}</span>
        </button>
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white rounded-3xl border border-emerald-100 p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
            <i data-lucide="home" class="w-6 h-6"></i>
          </div>
          <p class="text-sm text-slate-600">${escapeHtml(t('noHouses'))}</p>
          <button type="button" data-action="add-house" class="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
            + ${escapeHtml(t('addHouse'))}
          </button>
        </div>
      ` : filtered.map(h => {
        const ht = getHouseType(h.type);
        const reg = getRegion(h.regionId);
        const hs = getStats(h.id);
        const barColor = hs.pct === 100 && hs.total > 0 ? 'bg-brand-500' : hs.pct >= 50 ? 'bg-amber-400' : 'bg-rose-400';

        return `
          <article class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-3 min-w-0">
                <div class="w-11 h-11 rounded-2xl bg-brand-50 flex items-center justify-center text-xl shrink-0">${ht.emoji}</div>
                <div class="min-w-0">
                  <h3 class="text-base font-bold text-slate-900 leading-snug truncate">${escapeHtml(h.label)}</h3>
                  <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-brand-700 mt-0.5">${escapeHtml(ht[state.lang])}</span>
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-action="edit-house" data-id="${escapeHtml(h.id)}" class="p-2 rounded-xl text-slate-400 hover:text-brand-700 hover:bg-brand-50 transition-colors" aria-label="${escapeHtml(t('edit'))}">
                  <i data-lucide="pencil" class="w-4 h-4"></i>
                </button>
                <button type="button" data-action="delete-house" data-id="${escapeHtml(h.id)}" class="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" aria-label="${escapeHtml(t('delete'))}">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            </div>

            <div class="space-y-1 text-xs text-slate-600">
              <div class="flex items-center gap-1.5">
                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-brand-600 shrink-0"></i>
                <span class="truncate">${escapeHtml(reg[state.lang])}${h.district ? ', ' + escapeHtml(h.district) : ''}</span>
              </div>
              ${h.mahalla ? `<div class="pl-5 text-[11px] text-slate-500 truncate">${escapeHtml(h.mahalla)}</div>` : ''}
              ${h.phone ? `
                <div class="flex items-center gap-1.5 pt-0.5">
                  <i data-lucide="phone" class="w-3.5 h-3.5 text-brand-600 shrink-0"></i>
                  <a href="tel:${escapeHtml(h.phone.replace(/\s+/g, ''))}" class="text-brand-700 font-semibold hover:underline">${escapeHtml(h.phone)}</a>
                </div>` : ''}
            </div>

            <!-- Coverage Bar -->
            <div class="bg-slate-50 rounded-2xl p-3 space-y-2">
              <div class="flex items-center justify-between text-[11px] font-semibold">
                <span class="text-slate-600">${escapeHtml(t('animalsLabel'))}: <strong class="text-slate-900">${hs.total}</strong></span>
                <span class="text-brand-700">${hs.vaccinated}/${hs.total} ${escapeHtml(t('vaccinatedLabel'))} (${hs.pct}%)</span>
              </div>
              <div class="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div class="h-full ${barColor} rounded-full transition-all duration-500" style="width:${hs.pct}%"></div>
              </div>
            </div>

            <button type="button" data-action="view-house-animals" data-id="${escapeHtml(h.id)}" class="w-full py-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors">
              <i data-lucide="paw-print" class="w-3.5 h-3.5"></i>
              <span>${escapeHtml(t('viewAnimals'))} (${hs.records})</span>
            </button>
          </article>`;
      }).join('')}
    </div>
  `;
}

// ============================================================
// VIEW 3: ANIMALS
// ============================================================
function renderAnimals() {
  const q = state.animalSearch.trim().toLowerCase();
  const filtered = state.animals.filter(a => {
    if (state.animalHouseFilter !== 'all' && a.houseId !== state.animalHouseFilter) return false;
    const status = getAnimalStatus(a);
    if (state.animalCategoryFilter === 'pet' && a.category !== 'pet') return false;
    if (state.animalCategoryFilter === 'livestock' && a.category !== 'livestock') return false;
    if (state.animalCategoryFilter === 'needs' && status === 'vaccinated') return false;
    if (q) {
      const h = getHouse(a.houseId);
      const sp = getSpecies(a.species)[state.lang].toLowerCase();
      return a.name.toLowerCase().includes(q)
        || sp.includes(q)
        || (a.tagOrPassport || '').toLowerCase().includes(q)
        || (h && h.label.toLowerCase().includes(q));
    }
    return true;
  });

  const chipClass = (f) => state.animalCategoryFilter === f
    ? 'px-3 py-1.5 rounded-full text-xs font-semibold bg-brand-600 text-white shadow-sm whitespace-nowrap transition-all'
    : 'px-3 py-1.5 rounded-full text-xs font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap hover:border-brand-300 transition-all';

  return `
    <div class="space-y-3 fade-in">
      <!-- Search & House selector -->
      <div class="grid grid-cols-1 gap-2">
        <div class="relative">
          <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
          <input
            type="text"
            id="animal-search-input"
            value="${escapeHtml(state.animalSearch)}"
            placeholder="${escapeHtml(t('searchAnimals'))}"
            class="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
        <div class="flex items-center gap-2">
          <select id="animal-house-select" class="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
            <option value="all">${escapeHtml(t('allHouses'))} (${state.houses.length})</option>
            ${state.houses.map(h => `<option value="${escapeHtml(h.id)}" ${state.animalHouseFilter === h.id ? 'selected' : ''}>${escapeHtml(h.label)}</option>`).join('')}
          </select>
          <button type="button" data-action="add-animal" class="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm flex items-center gap-1 shrink-0 tap-scale">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>${escapeHtml(t('addAnimal'))}</span>
          </button>
        </div>
      </div>

      <!-- Category Filters -->
      <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button type="button" data-animal-filter="all" class="${chipClass('all')}">${escapeHtml(t('filterAll'))}</button>
        <button type="button" data-animal-filter="pet" class="${chipClass('pet')}">${escapeHtml(t('filterPets'))}</button>
        <button type="button" data-animal-filter="livestock" class="${chipClass('livestock')}">${escapeHtml(t('filterLivestock'))}</button>
        <button type="button" data-animal-filter="needs" class="${chipClass('needs')}">${escapeHtml(t('filterNeedsVac'))}</button>
      </div>

      <!-- Animal Cards -->
      ${filtered.length === 0 ? `
        <div class="bg-white rounded-3xl border border-emerald-100 p-8 text-center space-y-3">
          <div class="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 mx-auto flex items-center justify-center">
            <i data-lucide="paw-print" class="w-6 h-6"></i>
          </div>
          <p class="text-sm text-slate-600">${escapeHtml(t('noAnimals'))}</p>
          <button type="button" data-action="add-animal" class="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
            + ${escapeHtml(t('addAnimal'))}
          </button>
        </div>
      ` : filtered.map(a => {
        const sp = getSpecies(a.species);
        const h = getHouse(a.houseId);
        const status = getAnimalStatus(a);
        const badgeCls = status === 'vaccinated'
          ? 'bg-brand-50 text-brand-700 border-brand-200'
          : status === 'partial'
            ? 'bg-amber-50 text-amber-700 border-amber-200'
            : 'bg-rose-50 text-rose-600 border-rose-200';
        const statusText = status === 'vaccinated'
          ? t('statusVaccinated')
          : status === 'partial'
            ? t('statusPartial')
            : t('statusNotVaccinated');
        const diff = daysFromToday(a.nextVaccineDate);

        return `
          <article class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-3 min-w-0">
                <div class="w-12 h-12 rounded-2xl bg-brand-50 flex items-center justify-center text-2xl shrink-0">${sp.emoji}</div>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-slate-900 leading-snug truncate">${escapeHtml(a.name)}</h3>
                  <p class="text-[11px] text-slate-500 truncate">${escapeHtml(sp[state.lang])} • ${h ? escapeHtml(h.label) : '—'}</p>
                  <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}">${escapeHtml(statusText)}</span>
                    ${a.tagOrPassport ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">${escapeHtml(t('tagPrefix'))} ${escapeHtml(a.tagOrPassport)}</span>` : ''}
                    ${a.sterilized ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">✓ ${escapeHtml(t('sterilizedBadge'))}</span>` : ''}
                  </div>
                </div>
              </div>
              <div class="flex items-center gap-0.5 shrink-0">
                <button type="button" data-action="edit-animal" data-id="${escapeHtml(a.id)}" class="p-2 rounded-xl text-slate-400 hover:text-brand-700 hover:bg-brand-50" aria-label="${escapeHtml(t('edit'))}">
                  <i data-lucide="pencil" class="w-4 h-4"></i>
                </button>
                <button type="button" data-action="delete-animal" data-id="${escapeHtml(a.id)}" class="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50" aria-label="${escapeHtml(t('delete'))}">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
              </div>
            </div>

            <!-- Quick Quantity & Vaccinated Steppers -->
            <div class="grid grid-cols-2 gap-2">
              <div class="bg-slate-50 rounded-2xl p-2.5 flex items-center justify-between">
                <span class="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">${escapeHtml(t('animalsLabel'))}</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" data-action="step-total" data-id="${escapeHtml(a.id)}" data-delta="-1" class="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center tap-scale">−</button>
                  <span class="text-sm font-extrabold text-slate-900 min-w-[20px] text-center">${a.totalCount}</span>
                  <button type="button" data-action="step-total" data-id="${escapeHtml(a.id)}" data-delta="1" class="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center tap-scale">+</button>
                </div>
              </div>
              <div class="bg-brand-50/70 rounded-2xl p-2.5 flex items-center justify-between">
                <span class="text-[10px] font-semibold text-brand-700 uppercase tracking-wide">${escapeHtml(t('vaccinatedLabel'))}</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" data-action="step-vac" data-id="${escapeHtml(a.id)}" data-delta="-1" class="w-7 h-7 rounded-lg bg-white border border-brand-200 text-brand-700 font-bold text-sm flex items-center justify-center tap-scale">−</button>
                  <span class="text-sm font-extrabold text-brand-800 min-w-[20px] text-center">${a.vaccinatedCount}</span>
                  <button type="button" data-action="step-vac" data-id="${escapeHtml(a.id)}" data-delta="1" class="w-7 h-7 rounded-lg bg-brand-600 text-white font-bold text-sm flex items-center justify-center tap-scale">+</button>
                </div>
              </div>
            </div>

            <!-- Vaccine tags & Next date -->
            ${((a.vaccines && a.vaccines.length > 0) || a.nextVaccineDate) ? `
              <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                <div class="flex flex-wrap gap-1">
                  ${(a.vaccines || []).map(v => {
                    const vObj = VACCINES[v];
                    return vObj ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 text-[10px] font-medium">💉 ${escapeHtml(vObj[state.lang])}</span>` : '';
                  }).join('')}
                </div>
                ${a.nextVaccineDate ? `
                  <span class="text-[10px] font-semibold ${diff !== null && diff < 0 ? 'text-rose-600' : diff !== null && diff <= 30 ? 'text-amber-600' : 'text-slate-500'}">
                    📅 ${escapeHtml(a.nextVaccineDate)}
                  </span>` : ''}
              </div>` : ''}
          </article>`;
      }).join('')}
    </div>
  `;
}

// ============================================================
// VIEW 4: VET DIRECTORY, GUIDE & TELEGRAM EXPORT
// ============================================================
function renderVet() {
  const regionsList = state.vetRegionFilter === 'all'
    ? REGIONS
    : REGIONS.filter(r => r.id === state.vetRegionFilter);

  return `
    <div class="space-y-4 fade-in">
      <!-- Official National Hotline Card -->
      <section class="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white shadow-md space-y-3">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <i data-lucide="shield-check" class="w-5 h-5"></i>
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-medium text-emerald-100">${escapeHtml(t('vetNationalTitle'))}</p>
            <h3 class="text-sm font-bold leading-snug mt-0.5">${escapeHtml(t('vetNationalOrg'))}</h3>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <a href="tel:+998712021200" class="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white text-brand-800 text-xs font-bold tap-scale">
            <i data-lucide="phone-call" class="w-3.5 h-3.5"></i>
            <span>71 202-12-00</span>
          </a>
          <a href="https://t.me/vetlegnewsbot" target="_blank" rel="noopener" class="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold tap-scale">
            <i data-lucide="send" class="w-3.5 h-3.5"></i>
            <span>@vetlegnewsbot</span>
          </a>
        </div>
        <div class="flex items-center justify-between text-[10px] text-emerald-100/90 pt-1">
          <span>info@vetgov.uz</span>
          <span>101 • 102 • 103 (${escapeHtml(t('emergencyTitle'))})</span>
        </div>
      </section>

      <!-- Telegram & Data Management -->
      <section class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-2.5">
        <h3 class="text-sm font-bold text-slate-800 flex items-center gap-2">
          <i data-lucide="database" class="w-4 h-4 text-brand-600"></i>
          <span>${escapeHtml(t('syncTitle'))}</span>
        </h3>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" data-action="copy-report" class="py-2.5 px-3 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('copyReportBtn'))}</span>
          </button>
          <button type="button" data-action="export-csv" class="py-2.5 px-3 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i data-lucide="file-spreadsheet" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('exportCsvBtn'))}</span>
          </button>
          <button type="button" data-action="export-json" class="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('exportJsonBtn'))}</span>
          </button>
          <button type="button" data-action="import-json" class="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5">
            <i data-lucide="upload" class="w-3.5 h-3.5"></i>
            <span>${escapeHtml(t('importJsonBtn'))}</span>
          </button>
        </div>
        <p class="text-[10px] text-slate-500 flex items-center gap-1.5 pt-1">
          <i data-lucide="hard-drive" class="w-3.5 h-3.5 text-brand-600 shrink-0"></i>
          <span>${escapeHtml(t('localSavedNote'))}</span>
        </p>
        <div class="pt-1 border-t border-slate-100">
          <button type="button" data-action="clear-all" class="w-full py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-[11px] font-semibold transition-colors">
            ${escapeHtml(t('clearAllBtn'))}
          </button>
        </div>
      </section>

      <!-- Uzbekistan Vaccination Guide -->
      <section class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-2.5">
        <h3 class="text-sm font-bold text-slate-800 flex items-center gap-2">
          <i data-lucide="syringe" class="w-4 h-4 text-brand-600"></i>
          <span>${escapeHtml(t('vetGuideTitle'))}</span>
        </h3>
        <div class="space-y-2">
          ${t('vetGuideItems').map(item => `
            <div class="rounded-2xl bg-brand-50/50 border border-emerald-100 px-3 py-2.5">
              <div class="text-xs font-bold text-brand-800">${escapeHtml(item.title)}</div>
              <div class="text-[11px] text-slate-600 mt-0.5 leading-snug">${escapeHtml(item.desc)}</div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Regional Veterinary Departments -->
      <section class="bg-white rounded-3xl border border-emerald-100/80 shadow-sm p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-800">${escapeHtml(t('vetRegionalTitle'))}</h3>
        </div>
        <select id="vet-region-select" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
          <option value="all">${escapeHtml(t('filterAll'))} (14)</option>
          ${REGIONS.map(r => `<option value="${escapeHtml(r.id)}" ${state.vetRegionFilter === r.id ? 'selected' : ''}>${escapeHtml(r[state.lang])}</option>`).join('')}
        </select>
        <div class="divide-y divide-slate-100">
          ${regionsList.map(r => `
            <div class="py-2.5 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs font-bold text-slate-800 truncate">${escapeHtml(r[state.lang])}</p>
                <p class="text-[10px] text-slate-400 truncate">${escapeHtml(r.email)}</p>
              </div>
              <a href="tel:${escapeHtml(r.phone.replace(/\s+/g, ''))}" class="px-2.5 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-bold whitespace-nowrap shrink-0">
                ${escapeHtml(r.phone)}
              </a>
            </div>
          `).join('')}
        </div>
        <p class="text-[10px] text-slate-400">${escapeHtml(t('sourceNote'))}</p>
      </section>

      <!-- Developer Credit -->
      <div class="pt-1 pb-2 text-center text-[11px] text-slate-500">
        <span>Developed by:</span>
        <a href="https://t.me/ebzrvf" target="_blank" rel="noopener noreferrer" class="font-bold text-brand-600 hover:text-brand-700 no-underline">@ebzrvf</a>
      </div>
    </div>
  `;
}

// ============================================================
// MAIN RENDER LOOP
// ============================================================
function render() {
  updateChrome();
  const main = document.getElementById('main-content');
  if (!isLoggedIn()) {
    main.className = 'flex-1 px-4 pt-4 pb-8 space-y-4';
    main.innerHTML = renderAuthGate();
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
    mountTelegramLoginWidget();
    return;
  }

  main.className = 'flex-1 px-4 pt-4 pb-28 space-y-4';
  if (state.tab === 'home') main.innerHTML = renderHome();
  else if (state.tab === 'houses') main.innerHTML = renderHouses();
  else if (state.tab === 'animals') main.innerHTML = renderAnimals();
  else if (state.tab === 'account') main.innerHTML = renderAccountPage();

  if (typeof lucide !== 'undefined' && lucide.createIcons) {
    lucide.createIcons();
  }
  if (state.tab === 'home') {
    mountCoverageChart();
    mountTelegramLoginWidget();
  }
  if (state.tab === 'account') {
    mountTelegramLoginWidget();
  }
  bindViewInputs();
}

function bindViewInputs() {
  const hs = document.getElementById('house-search-input');
  if (hs) {
    hs.addEventListener('input', e => {
      const pos = e.target.selectionStart;
      state.houseSearch = e.target.value;
      render();
      const again = document.getElementById('house-search-input');
      if (again) {
        again.focus();
        try { again.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
  }
  const as = document.getElementById('animal-search-input');
  if (as) {
    as.addEventListener('input', e => {
      const pos = e.target.selectionStart;
      state.animalSearch = e.target.value;
      render();
      const again = document.getElementById('animal-search-input');
      if (again) {
        again.focus();
        try { again.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
  }
  const ah = document.getElementById('animal-house-select');
  if (ah) {
    ah.addEventListener('change', e => {
      state.animalHouseFilter = e.target.value;
      saveAppState(state);
      render();
    });
  }
  const vr = document.getElementById('vet-region-select');
  if (vr) {
    vr.addEventListener('change', e => {
      state.vetRegionFilter = e.target.value;
      saveAppState(state);
      render();
    });
  }
}

// ============================================================
// MODALS (In-page, zero native alert/confirm/prompt)
// ============================================================
function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop absolute inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4" data-modal-close-backdrop="true">
      <div class="sheet-anim bg-white w-full max-w-[480px] max-h-[90dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        ${html}
      </div>
    </div>`;
  root.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
}

function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.innerHTML = '';
  document.body.style.overflow = '';
}

function openConfirmModal({ title, body, danger = true, onConfirm }) {
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-start justify-between gap-2">
        <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(title)}</h3>
        <button type="button" data-action="close-modal" class="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(body)}</p>
      <div class="grid grid-cols-2 gap-2.5 pt-1">
        <button type="button" data-action="close-modal" class="py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold">${escapeHtml(t('cancel'))}</button>
        <button type="button" id="confirm-modal-ok" class="py-2.5 rounded-2xl ${danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'} text-white text-xs font-bold">${escapeHtml(t('confirmBtn'))}</button>
      </div>
    </div>
  `);
  document.getElementById('confirm-modal-ok').addEventListener('click', () => {
    closeModal();
    onConfirm();
  });
}

// ============================================================
// FORM VALIDATION HELPERS (UZBEKISTAN PHONE, COUNTS, DATES)
// ============================================================
function valMsg(key) {
  const dict = {
    phoneLetters: {
      uz: "Telefon raqamida harflar bo'lishi mumkin emas — faqat raqamlar (+998 ...)",
      ru: "В номере телефона нельзя вводить буквы — только цифры (+998 ...)",
      en: "Phone number cannot contain letters — digits only (+998 ...)"
    },
    phoneInvalidUz: {
      uz: "O'zbekiston raqamini kiriting: +998 90 123 45 67",
      ru: "Введите номер Узбекистана: +998 90 123 45 67",
      en: "Enter a valid Uzbekistan number: +998 90 123 45 67"
    },
    vacGtTotal: {
      uz: "Emlanganlar soni jami sondan ko'p bo'lishi mumkin emas",
      ru: "Привитых не может быть больше общего количества",
      en: "Vaccinated count cannot exceed total count"
    },
    invalidDateRange: {
      uz: "Keyingi emlash sanasi oxirgisidan oldin bo'lishi mumkin emas",
      ru: "Дата следующей прививки не может быть раньше последней",
      en: "Next vaccination date cannot be earlier than the last date"
    },
    houseLabelLen: {
      uz: "Uy raqami yoki nomini kiriting (1–80 belgi)",
      ru: "Введите номер или название дома (1–80 символов)",
      en: "Enter a house number or name (1–80 chars)"
    },
    animalNameLen: {
      uz: "Hayvon nomini kiriting (1–80 belgi)",
      ru: "Введите имя или название животного (1–80 символов)",
      en: "Enter an animal name (1–80 chars)"
    }
  };
  const row = dict[key];
  return row ? (row[state.lang] || row.ru) : key;
}

function validateUzPhone(raw) {
  const value = String(raw || '').trim();
  if (!value) return { ok: true, formatted: '' };
  if (/[^0-9+\s()\-]/.test(value)) {
    return { ok: false, error: valMsg('phoneLetters') };
  }
  const digits = value.replace(/\D/g, '');
  let local = '';
  if (digits.length === 12 && digits.startsWith('998')) {
    local = digits.slice(3);
  } else if (digits.length === 9 && !value.startsWith('+')) {
    local = digits;
  } else {
    return { ok: false, error: valMsg('phoneInvalidUz') };
  }
  if (!/^[2-9]\d{8}$/.test(local)) {
    return { ok: false, error: valMsg('phoneInvalidUz') };
  }
  const formatted = `+998 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  return { ok: true, formatted };
}

function setFieldError(inputEl, errEl, msg) {
  if (!inputEl || !errEl) return;
  if (msg) {
    inputEl.classList.add('border-rose-400', 'ring-2', 'ring-rose-500/20');
    inputEl.classList.remove('border-slate-200');
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
  } else {
    inputEl.classList.remove('border-rose-400', 'ring-2', 'ring-rose-500/20');
    inputEl.classList.add('border-slate-200');
    errEl.textContent = '';
    errEl.classList.add('hidden');
  }
}

function openHouseModal(houseId = null) {
  const existing = houseId ? getHouse(houseId) : null;
  const h = existing || {
    label: '',
    type: 'yard',
    regionId: 'tashkent_city',
    district: '',
    mahalla: '',
    phone: '',
    notes: ''
  };

  openModal(`
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
      <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(existing ? t('editHouse') : t('addHouse'))}</h3>
      <button type="button" data-action="close-modal" class="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
        <i data-lucide="x" class="w-5 h-5"></i>
      </button>
    </div>
    <form id="house-form" novalidate class="p-5 overflow-y-auto space-y-3.5">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('houseLabelField'))}</label>
        <input type="text" id="house-label-input" name="label" maxlength="80" value="${escapeHtml(h.label)}" placeholder="${escapeHtml(t('houseLabelPlaceholder'))}" required
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        <p id="house-label-err" class="hidden text-[10px] font-semibold text-rose-600 mt-1"></p>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">${escapeHtml(t('houseTypeField'))}</label>
        <div class="grid grid-cols-2 gap-2" id="house-type-grid">
          ${HOUSE_TYPES.map(ht => `
            <label class="cursor-pointer">
              <input type="radio" name="type" value="${ht.id}" ${h.type === ht.id ? 'checked' : ''} class="peer sr-only" />
              <div class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-800 transition-all">
                <span>${ht.emoji}</span><span class="truncate">${escapeHtml(ht[state.lang])}</span>
              </div>
            </label>
          `).join('')}
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('regionField'))}</label>
        <select name="regionId" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
          ${REGIONS.map(r => `<option value="${r.id}" ${h.regionId === r.id ? 'selected' : ''}>${escapeHtml(r[state.lang])}</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('districtField'))}</label>
          <input type="text" name="district" maxlength="60" value="${escapeHtml(h.district)}" placeholder="${escapeHtml(t('districtPlaceholder'))}"
            class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('phoneField'))}</label>
          <input type="tel" id="house-phone-input" name="phone" inputmode="tel" maxlength="19" autocomplete="tel" value="${escapeHtml(h.phone)}" placeholder="+998 90 123 45 67"
            class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          <p id="house-phone-err" class="hidden text-[10px] font-semibold text-rose-600 mt-1 leading-tight"></p>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('mahallaField'))}</label>
        <input type="text" name="mahalla" maxlength="80" value="${escapeHtml(h.mahalla)}" placeholder="${escapeHtml(t('mahallaPlaceholder'))}"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('notesField'))}</label>
        <textarea name="notes" maxlength="300" rows="2" placeholder="${escapeHtml(t('notesPlaceholder'))}"
          class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">${escapeHtml(h.notes)}</textarea>
      </div>

      <div class="grid grid-cols-2 gap-2.5 pt-2">
        <button type="button" data-action="close-modal" class="py-3 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm">${escapeHtml(t('save'))}</button>
      </div>
    </form>
  `);

  const houseLabelEl = document.getElementById('house-label-input');
  const houseLabelErr = document.getElementById('house-label-err');
  const housePhoneEl = document.getElementById('house-phone-input');
  const housePhoneErr = document.getElementById('house-phone-err');

  houseLabelEl.addEventListener('input', () => {
    if (houseLabelEl.value.trim()) setFieldError(houseLabelEl, houseLabelErr, '');
  });

  housePhoneEl.addEventListener('input', () => {
    const val = housePhoneEl.value;
    if (!val.trim()) {
      setFieldError(housePhoneEl, housePhoneErr, '');
    } else if (/[^0-9+\s()\-]/.test(val)) {
      setFieldError(housePhoneEl, housePhoneErr, valMsg('phoneLetters'));
    } else {
      setFieldError(housePhoneEl, housePhoneErr, '');
    }
  });

  housePhoneEl.addEventListener('blur', () => {
    const check = validateUzPhone(housePhoneEl.value);
    if (!check.ok) {
      setFieldError(housePhoneEl, housePhoneErr, check.error);
    } else {
      setFieldError(housePhoneEl, housePhoneErr, '');
      if (check.formatted) housePhoneEl.value = check.formatted;
    }
  });

  document.getElementById('house-form').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const label = String(fd.get('label') || '').trim();
    if (!label || label.length > 80) {
      const msg = valMsg('houseLabelLen');
      setFieldError(houseLabelEl, houseLabelErr, msg);
      houseLabelEl.focus();
      showToast(msg, 'error');
      return;
    }
    setFieldError(houseLabelEl, houseLabelErr, '');

    const phoneCheck = validateUzPhone(fd.get('phone'));
    if (!phoneCheck.ok) {
      setFieldError(housePhoneEl, housePhoneErr, phoneCheck.error);
      housePhoneEl.focus();
      showToast(phoneCheck.error, 'error');
      return;
    }
    setFieldError(housePhoneEl, housePhoneErr, '');

    const payload = {
      id: existing ? existing.id : uid('h'),
      label,
      type: String(fd.get('type') || 'yard'),
      regionId: String(fd.get('regionId') || 'tashkent_city'),
      district: String(fd.get('district') || '').trim(),
      mahalla: String(fd.get('mahalla') || '').trim(),
      phone: phoneCheck.formatted,
      notes: String(fd.get('notes') || '').trim(),
      updatedAt: nowIso(),
      deletedAt: null
    };
    if (existing) {
      const idx = state.houses.findIndex(x => x.id === existing.id);
      if (idx !== -1) state.houses[idx] = payload;
    } else {
      state.houses.push(payload);
    }
    persist(true);
    closeModal();
    showToast(t('savedToast'));
    render();
  });
}

function openAnimalModal(animalId = null) {
  if (state.houses.length === 0) {
    showToast(t('needHouseFirst'), 'warn');
    openHouseModal();
    return;
  }
  const existing = animalId ? state.animals.find(a => a.id === animalId) : null;
  const defaultHouseId = (state.animalHouseFilter !== 'all' && getHouse(state.animalHouseFilter))
    ? state.animalHouseFilter
    : state.houses[0].id;
  const a = existing || {
    houseId: defaultHouseId,
    species: 'dog',
    category: 'pet',
    name: '',
    totalCount: 1,
    vaccinatedCount: 0,
    vaccines: [],
    tagOrPassport: '',
    lastVaccineDate: '',
    nextVaccineDate: '',
    sterilized: false,
    vetName: '',
    notes: ''
  };

  let selectedSpecies = a.species;
  let selectedVaccines = new Set(a.vaccines || []);

  function renderVaccineCheckboxes() {
    const sp = getSpecies(selectedSpecies);
    const keys = Array.from(new Set([...sp.defaultVaccines, ...Object.keys(VACCINES)]));
    return keys.map(k => {
      const v = VACCINES[k];
      if (!v) return '';
      const checked = selectedVaccines.has(k);
      return `
        <label class="cursor-pointer">
          <input type="checkbox" class="vac-check sr-only" value="${k}" ${checked ? 'checked' : ''} />
          <div class="px-2.5 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-1 transition-all ${checked ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white text-slate-600'}">
            <span class="truncate">${escapeHtml(v[state.lang])}</span>
            ${v.badge === 'mandatory' ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold shrink-0">${escapeHtml(t('mandatoryTag'))}</span>` : ''}
          </div>
        </label>`;
    }).join('');
  }

  openModal(`
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
      <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(existing ? t('editAnimal') : t('addAnimal'))}</h3>
      <button type="button" data-action="close-modal" class="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
        <i data-lucide="x" class="w-5 h-5"></i>
      </button>
    </div>
    <form id="animal-form" novalidate class="p-5 overflow-y-auto space-y-3.5">
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('selectHouseField'))}</label>
        <select name="houseId" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
          ${state.houses.map(h => `<option value="${escapeHtml(h.id)}" ${a.houseId === h.id ? 'selected' : ''}>${escapeHtml(h.label)}</option>`).join('')}
        </select>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">${escapeHtml(t('speciesField'))}</label>
        <div class="grid grid-cols-3 gap-1.5" id="species-picker">
          ${SPECIES.map(sp => `
            <button type="button" data-pick-species="${sp.id}" class="species-btn px-2 py-2 rounded-xl border text-center transition-all ${sp.id === selectedSpecies ? 'border-brand-600 bg-brand-50 text-brand-800 shadow-sm' : 'border-slate-200 bg-white text-slate-600'}">
              <div class="text-lg leading-none">${sp.emoji}</div>
              <div class="text-[10px] font-semibold mt-1 truncate">${escapeHtml(sp[state.lang])}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('animalNameField'))}</label>
        <input type="text" id="animal-name-input" name="name" maxlength="80" value="${escapeHtml(a.name)}" placeholder="${escapeHtml(t('animalNamePlaceholder'))}" required
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        <p id="animal-name-err" class="hidden text-[10px] font-semibold text-rose-600 mt-1"></p>
      </div>

      <!-- Quantity & Vaccinated Count -->
      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('totalCountField'))}</label>
          <input type="number" id="input-total-count" name="totalCount" inputmode="numeric" step="1" min="1" max="9999" value="${a.totalCount}"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-bold text-brand-700 mb-1">${escapeHtml(t('vaccinatedCountField'))}</label>
          <input type="number" id="input-vac-count" name="vaccinatedCount" inputmode="numeric" step="1" min="0" max="9999" value="${a.vaccinatedCount}"
            class="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-brand-50/40 text-sm font-bold text-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
      </div>
      <div class="flex gap-2">
        <button type="button" id="btn-mark-all-vac" class="flex-1 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-bold">✓ ${escapeHtml(t('markAllVaccinated'))}</button>
        <button type="button" id="btn-mark-none-vac" class="flex-1 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold">${escapeHtml(t('markNoneVaccinated'))}</button>
      </div>

      <!-- Vaccines Checklist -->
      <div>
        <label class="block text-xs font-bold text-slate-700 mb-1.5">${escapeHtml(t('vaccinesField'))}</label>
        <div id="vaccines-grid" class="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
          ${renderVaccineCheckboxes()}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('lastVacDateField'))}</label>
          <input type="date" name="lastVaccineDate" value="${escapeHtml(a.lastVaccineDate)}"
            class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('nextVacDateField'))}</label>
          <input type="date" name="nextVaccineDate" value="${escapeHtml(a.nextVaccineDate)}"
            class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('tagPassportField'))}</label>
          <input type="text" name="tagOrPassport" maxlength="40" value="${escapeHtml(a.tagOrPassport)}" placeholder="${escapeHtml(t('tagPassportPlaceholder'))}"
            class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">${escapeHtml(t('vetNameField'))}</label>
          <input type="text" name="vetName" maxlength="80" value="${escapeHtml(a.vetName)}" placeholder="${escapeHtml(t('vetNamePlaceholder'))}"
            class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
        </div>
      </div>

      <label class="flex items-center gap-2.5 cursor-pointer py-1">
        <input type="checkbox" name="sterilized" ${a.sterilized ? 'checked' : ''} class="w-4 h-4 accent-emerald-600 rounded" />
        <span class="text-xs font-semibold text-slate-700">${escapeHtml(t('sterilizedField'))}</span>
      </label>

      <div class="grid grid-cols-2 gap-2.5 pt-2">
        <button type="button" data-action="close-modal" class="py-3 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold">${escapeHtml(t('cancel'))}</button>
        <button type="submit" class="py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm">${escapeHtml(t('save'))}</button>
      </div>
    </form>
  `);

  const totalInput = document.getElementById('input-total-count');
  const vacInput = document.getElementById('input-vac-count');
  const vacGrid = document.getElementById('vaccines-grid');

  function bindVacChecks() {
    vacGrid.querySelectorAll('.vac-check').forEach(chk => {
      chk.addEventListener('change', () => {
        if (chk.checked) selectedVaccines.add(chk.value);
        else selectedVaccines.delete(chk.value);
        vacGrid.innerHTML = renderVaccineCheckboxes();
        bindVacChecks();
      });
    });
  }
  bindVacChecks();

  document.getElementById('species-picker').addEventListener('click', e => {
    const btn = e.target.closest('.species-btn');
    if (!btn) return;
    selectedSpecies = btn.dataset.pickSpecies;
    document.querySelectorAll('.species-btn').forEach(b => {
      const active = b.dataset.pickSpecies === selectedSpecies;
      b.className = `species-btn px-2 py-2 rounded-xl border text-center transition-all ${active ? 'border-brand-600 bg-brand-50 text-brand-800 shadow-sm' : 'border-slate-200 bg-white text-slate-600'}`;
    });
    vacGrid.innerHTML = renderVaccineCheckboxes();
    bindVacChecks();
  });

  totalInput.addEventListener('input', () => {
    const max = Math.max(1, parseInt(totalInput.value, 10) || 1);
    const cur = parseInt(vacInput.value, 10) || 0;
    if (cur > max) vacInput.value = max;
  });

  document.getElementById('btn-mark-all-vac').addEventListener('click', () => {
    vacInput.value = Math.max(1, parseInt(totalInput.value, 10) || 1);
  });
  document.getElementById('btn-mark-none-vac').addEventListener('click', () => {
    vacInput.value = 0;
  });

  const animalNameEl = document.getElementById('animal-name-input');
  const animalNameErr = document.getElementById('animal-name-err');
  animalNameEl.addEventListener('input', () => {
    if (animalNameEl.value.trim()) setFieldError(animalNameEl, animalNameErr, '');
  });

  document.getElementById('animal-form').addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get('name') || '').trim();
    if (!name || name.length > 80) {
      const msg = valMsg('animalNameLen');
      setFieldError(animalNameEl, animalNameErr, msg);
      animalNameEl.focus();
      showToast(msg, 'error');
      return;
    }
    setFieldError(animalNameEl, animalNameErr, '');

    const totalRaw = Number(fd.get('totalCount'));
    const totalCount = Number.isFinite(totalRaw) ? Math.floor(totalRaw) : 0;
    if (totalCount < 1 || totalCount > 9999) {
      totalInput.focus();
      showToast(t('validationCount'), 'error');
      return;
    }

    const vacRaw = String(fd.get('vaccinatedCount') || '').trim();
    const vacNum = vacRaw === '' ? 0 : Number(vacRaw);
    if (!Number.isFinite(vacNum) || vacNum < 0 || vacNum > totalCount) {
      vacInput.focus();
      showToast(valMsg('vacGtTotal'), 'error');
      return;
    }
    const vaccinatedCount = Math.floor(vacNum);

    const lastVaccineDate = String(fd.get('lastVaccineDate') || '');
    const nextVaccineDate = String(fd.get('nextVaccineDate') || '');
    if (lastVaccineDate && nextVaccineDate && nextVaccineDate < lastVaccineDate) {
      showToast(valMsg('invalidDateRange'), 'error');
      return;
    }

    const sp = getSpecies(selectedSpecies);
    const payload = {
      id: existing ? existing.id : uid('a'),
      houseId: String(fd.get('houseId')),
      species: sp.id,
      category: sp.category,
      name,
      totalCount,
      vaccinatedCount,
      vaccines: Array.from(selectedVaccines),
      tagOrPassport: String(fd.get('tagOrPassport') || '').trim(),
      lastVaccineDate,
      nextVaccineDate,
      sterilized: Boolean(fd.get('sterilized')),
      vetName: String(fd.get('vetName') || '').trim(),
      notes: '',
      updatedAt: nowIso(),
      deletedAt: null
    };
    if (existing) {
      const idx = state.animals.findIndex(x => x.id === existing.id);
      if (idx !== -1) state.animals[idx] = payload;
    } else {
      state.animals.unshift(payload);
    }
    persist(true);
    closeModal();
    showToast(t('savedToast'));
    render();
  });
}

function openReportPreviewModal(reportText) {
  openModal(`
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
      <h3 class="text-base font-extrabold text-slate-900">${escapeHtml(t('reportModalTitle'))}</h3>
      <button type="button" data-action="close-modal" class="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100">
        <i data-lucide="x" class="w-5 h-5"></i>
      </button>
    </div>
    <div class="p-5 overflow-y-auto space-y-3">
      <p class="text-[11px] text-slate-500 bg-brand-50 border border-brand-100 rounded-xl p-2.5">${escapeHtml(t('reportPreviewNote'))}</p>
      <pre class="text-[11px] leading-relaxed font-mono bg-slate-50 border border-slate-200 rounded-2xl p-3.5 whitespace-pre-wrap break-words text-slate-700 max-h-64 overflow-y-auto">${escapeHtml(reportText)}</pre>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="modal-copy-report" class="py-2.5 rounded-2xl bg-brand-600 text-white text-xs font-bold">${escapeHtml(t('copyReportBtn'))}</button>
        <button type="button" data-action="close-modal" class="py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold">${escapeHtml(t('cancel'))}</button>
      </div>
    </div>
  `);
  document.getElementById('modal-copy-report').addEventListener('click', () => copyToClipboard(reportText));
}

// ============================================================
// GLOBAL EVENT DELEGATION
// ============================================================

  // Instant haptic feedback on touch/press ONLY for the 4 bottom navigation buttons
  document.addEventListener('pointerdown', e => {
    const navLink = e.target.closest('.nav-btn');
    if (!navLink) return;
    try {
      if (tg && tg.HapticFeedback && typeof tg.HapticFeedback.impactOccurred === 'function') {
        tg.HapticFeedback.impactOccurred('medium');
      } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
    } catch (_) {}
  }, { passive: true });

document.addEventListener('click', e => {
  // Smooth delay ONLY for the 4 bottom navigation buttons so vibration completes before page load
  const navLink = e.target.closest('.nav-btn');
  if (navLink && navLink.getAttribute('href')) {
    const href = navLink.getAttribute('href');
    if (navLink.dataset.tab === state.tab) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      e.preventDefault();
      setTimeout(() => { window.location.href = href; }, 45);
    }
    return;
  }


  // Close modal on backdrop click
  if (e.target.dataset && e.target.dataset.modalCloseBackdrop === 'true') {
    closeModal();
    return;
  }

  // Language switch
  const langBtn = e.target.closest('.lang-btn');
  if (langBtn) {
    state.lang = langBtn.dataset.lang;
    state.profileUpdatedAt = nowIso();
    persist(true);
    render();
    return;
  }

  // Hero KPI jump (multi-page)
  const goto = e.target.closest('[data-goto]');
  if (goto) {
    const target = goto.dataset.goto;
    if (target === 'animals-needs') {
      state.animalCategoryFilter = 'needs';
      saveAppState(state);
      window.location.href = 'animals.html';
    } else if (target === 'houses') {
      window.location.href = 'houses.html';
    } else if (target === 'animals') {
      window.location.href = 'animals.html';
    }
    return;
  }

  // Home filter chips
  const hf = e.target.closest('[data-home-filter]');
  if (hf) {
    state.homeFilter = hf.dataset.homeFilter;
    saveAppState(state);
    render();
    return;
  }

  // Animal filter chips
  const af = e.target.closest('[data-animal-filter]');
  if (af) {
    state.animalCategoryFilter = af.dataset.animalFilter;
    saveAppState(state);
    render();
    return;
  }

  // Actions
  const actEl = e.target.closest('[data-action]');
  if (!actEl) return;
  const action = actEl.dataset.action;
  const id = actEl.dataset.id;
  const publicActions = ['toggle-theme', 'set-theme', 'close-modal', 'tg-miniapp-login'];
  if (!isLoggedIn() && !publicActions.includes(action)) {
    return;
  }

  if (action === 'close-modal') {
    closeModal();
  } else if (action === 'add-house') {
    openHouseModal(null);
  } else if (action === 'edit-house') {
    openHouseModal(id);
  } else if (action === 'delete-house') {
    openConfirmModal({
      title: t('confirmDeleteTitle'),
      body: t('confirmDeleteHouse'),
      onConfirm: () => {
        const ts = nowIso();
        const hObj = state.houses.find(h => h.id === id);
        if (hObj) state.deletedHouses.push({ ...hObj, updatedAt: ts, deletedAt: ts });
        state.animals.filter(a => a.houseId === id).forEach(a => state.deletedAnimals.push({ ...a, updatedAt: ts, deletedAt: ts }));
        state.houses = state.houses.filter(h => h.id !== id);
        state.animals = state.animals.filter(a => a.houseId !== id);
        if (state.animalHouseFilter === id) state.animalHouseFilter = 'all';
        persist(true);
        showToast(t('deletedToast'));
        render();
      }
    });
  } else if (action === 'view-house-animals') {
    state.animalHouseFilter = id;
    state.animalCategoryFilter = 'all';
    saveAppState(state);
    window.location.href = 'animals.html';
  } else if (action === 'add-animal') {
    openAnimalModal(null);
  } else if (action === 'edit-animal') {
    openAnimalModal(id);
  } else if (action === 'delete-animal') {
    openConfirmModal({
      title: t('confirmDeleteTitle'),
      body: t('confirmDeleteAnimal'),
      onConfirm: () => {
        const ts = nowIso();
        const aObj = state.animals.find(a => a.id === id);
        if (aObj) state.deletedAnimals.push({ ...aObj, updatedAt: ts, deletedAt: ts });
        state.animals = state.animals.filter(a => a.id !== id);
        persist(true);
        showToast(t('deletedToast'));
        render();
      }
    });
  } else if (action === 'quick-vac-all') {
    const item = state.animals.find(a => a.id === id);
    if (item) {
      item.vaccinatedCount = item.totalCount;
      item.lastVaccineDate = new Date().toISOString().slice(0, 10);
        saveAppState(state);
      showToast(t('savedToast'));
      render();
    }
  } else if (action === 'step-total') {
    const item = state.animals.find(a => a.id === id);
    const delta = parseInt(actEl.dataset.delta, 10) || 0;
    if (item) {
      item.totalCount = Math.max(1, (Number(item.totalCount) || 1) + delta);
      if (item.vaccinatedCount > item.totalCount) item.vaccinatedCount = item.totalCount;
        saveAppState(state);
      render();
    }
  } else if (action === 'step-vac') {
    const item = state.animals.find(a => a.id === id);
    const delta = parseInt(actEl.dataset.delta, 10) || 0;
    if (item) {
      item.vaccinatedCount = Math.min(item.totalCount, Math.max(0, (Number(item.vaccinatedCount) || 0) + delta));
        saveAppState(state);
      render();
    }
  } else if (action === 'copy-report') {
    copyToClipboard(buildTextReport());
  } else if (action === 'export-csv') {
    downloadFile(buildCsv(), 'mypet-uzbekistan-report.csv', 'text/csv;charset=utf-8');
    showToast(t('savedToast'));
  } else if (action === 'export-json') {
    downloadFile(JSON.stringify({ houses: state.houses, animals: state.animals }, null, 2), 'mypet-backup.json', 'application/json');
    showToast(t('savedToast'));
  } else if (action === 'import-json') {
    document.getElementById('import-json-input').click();
  } else if (action === 'toggle-theme') {
    toggleTheme();
  } else if (action === 'set-theme') {
    const next = actEl.dataset.theme === 'dark' ? 'dark' : 'light';
    if (state.theme !== next) {
      state.theme = next;
      state.profileUpdatedAt = nowIso();
      applyTheme(state.theme, tg);
      persist(true);
      render();
    }
  } else if (action === 'tg-miniapp-login') {
    window.MyPetAuth.loginWithMiniApp(tg).then(async (res) => {
      if (res && res.profile) {
        state.cachedTgProfile = {
          id: res.profile.telegram_id,
          first_name: res.profile.first_name || '',
          last_name: res.profile.last_name || '',
          username: res.profile.username || '',
          photo_url: res.profile.photo_url || ''
        };
        saveAppState(state, false);
      }
      await window.MyPetAuth.syncNow(state);
      showToast(t('tgConnectedBadge'));
      render();
    }).catch(err => showToast((err && err.message) ? err.message : t('syncFailToast'), 'error'));
  } else if (action === 'sync-now') {
    window.MyPetAuth.syncNow(state, (res) => {
      if (res && res.ok) showToast(t('syncDoneToast'));
      else showToast(t('syncFailToast'), 'error');
      render();
    });
  } else if (action === 'sign-out') {
    window.MyPetAuth.signOut().then(() => {
      state.cachedTgProfile = null;
      saveAppState(state, false);
      render();
    });
  } else if (action === 'clear-all') {
    openConfirmModal({
      title: t('confirmClearTitle'),
      body: t('confirmClearBody'),
      danger: true,
      onConfirm: () => {
        state.houses = [];
        state.animals = [];
            state.animalHouseFilter = 'all';
        saveAppState(state);
        showToast(t('clearSuccess'));
        render();
      }
    });
  }
});

// FAB quick add
document.getElementById('fab-add').addEventListener('click', () => {
  if (!isLoggedIn()) return;
  if (state.tab === 'houses') openHouseModal(null);
  else openAnimalModal(null);
});

// JSON Import handler
document.getElementById('import-json-input').addEventListener('change', e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || !Array.isArray(parsed.houses) || !Array.isArray(parsed.animals)) {
        throw new Error('Invalid');
      }
      state.houses = parsed.houses;
      state.animals = parsed.animals;
        state.animalHouseFilter = 'all';
      saveAppState(state);
      showToast(t('importSuccess'));
      render();
    } catch (_) {
      showToast(t('importError'), 'error');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
});

  // Initial render
  render();

  // Auto-sync when back online
  window.addEventListener('online', () => {
    if (window.MyPetAuth && window.MyPetAuth.getSession()) {
      window.MyPetAuth.syncNow(state, (res) => {
        if (res && res.ok && state.tab === 'account') render();
      });
    } else if (state.tab === 'account') {
      render();
    }
  });
  window.addEventListener('offline', () => {
    if (state.tab === 'account') render();
  });

  // Restore existing Supabase session ONLY (never auto-login without explicit button tap)
  if (window.MyPetAuth && window.MyPetAuth.getConfig().configured) {
    window.MyPetAuth.restoreSession().then(async sess => {
      if (sess && navigator.onLine) {
        await window.MyPetAuth.syncNow(state);
      }
      render();
    });
  }
})();
