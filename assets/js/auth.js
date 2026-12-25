// MyPet Uzbekistan — Telegram Login + Supabase Offline-First Sync
window.MyPetAuth = (function () {
  let client = null;
  let session = null;
  let profile = null;
  let syncing = false;
  let debounceTimer = null;

  function getConfig() {
    const cfg = window.MYPET_CONFIG || {};
    const url = String(cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = String(cfg.SUPABASE_ANON_KEY || '').trim();
    const bot = String(cfg.BOT_USERNAME || 'mypet_uz_bot').trim().replace(/^@/, '');
    return {
      url,
      key,
      bot,
      configured: Boolean(url && key && url.startsWith('https://'))
    };
  }

  function init() {
    const cfg = getConfig();
    if (!cfg.configured || !window.supabase || typeof window.supabase.createClient !== 'function') {
      return null;
    }
    if (!client) {
      client = window.supabase.createClient(cfg.url, cfg.key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false
        }
      });
    }
    return client;
  }

  async function restoreSession() {
    const sb = init();
    if (!sb) return null;
    try {
      const { data } = await sb.auth.getSession();
      session = data && data.session ? data.session : null;
      if (session && session.user) {
        const { data: prof } = await sb
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle();
        if (prof) profile = prof;
      }
      return session;
    } catch (_) {
      return session;
    }
  }

  async function loginWithTelegramPayload(payload) {
    const cfg = getConfig();
    const sb = init();
    if (!cfg.configured || !sb) {
      throw new Error('SUPABASE_NOT_CONFIGURED');
    }
    const endpoint = `${cfg.url}/functions/v1/telegram-auth`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': cfg.key
      },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok || !json.session) {
      throw new Error(json.error || 'Telegram authentication failed');
    }
    await sb.auth.setSession({
      access_token: json.session.access_token,
      refresh_token: json.session.refresh_token
    });
    session = json.session;
    profile = json.profile || null;
    return { session, profile };
  }

  async function loginWithMiniApp(tg) {
    if (!tg || !tg.initData) throw new Error('NO_INIT_DATA');
    return loginWithTelegramPayload({ initData: tg.initData });
  }

  async function loginWithWidget(widgetUser) {
    return loginWithTelegramPayload({ widgetData: widgetUser });
  }

  async function signOut() {
    const sb = init();
    if (sb) {
      try { await sb.auth.signOut(); } catch (_) {}
    }
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
          toRemove.push(k);
        }
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    } catch (_) {}
    session = null;
    profile = null;
  }

  function houseToRow(h, userId) {
    return {
      id: h.id,
      user_id: userId,
      label: h.label || '',
      type: h.type || 'yard',
      region_id: h.regionId || 'tashkent_city',
      district: h.district || '',
      mahalla: h.mahalla || '',
      phone: h.phone || '',
      notes: h.notes || '',
      updated_at: h.updatedAt || nowIso(),
      deleted_at: h.deletedAt || null
    };
  }

  function rowToHouse(r) {
    return {
      id: r.id,
      label: r.label || '',
      type: r.type || 'yard',
      regionId: r.region_id || 'tashkent_city',
      district: r.district || '',
      mahalla: r.mahalla || '',
      phone: r.phone || '',
      notes: r.notes || '',
      updatedAt: r.updated_at || nowIso(),
      deletedAt: r.deleted_at || null
    };
  }

  function animalToRow(a, userId) {
    return {
      id: a.id,
      user_id: userId,
      house_id: a.houseId,
      species: a.species || 'dog',
      category: a.category || 'pet',
      name: a.name || '',
      total_count: Math.max(1, Number(a.totalCount) || 1),
      vaccinated_count: Math.max(0, Number(a.vaccinatedCount) || 0),
      vaccines: Array.isArray(a.vaccines) ? a.vaccines : [],
      tag_or_passport: a.tagOrPassport || '',
      last_vaccine_date: a.lastVaccineDate || '',
      next_vaccine_date: a.nextVaccineDate || '',
      sterilized: Boolean(a.sterilized),
      vet_name: a.vetName || '',
      notes: a.notes || '',
      updated_at: a.updatedAt || nowIso(),
      deleted_at: a.deletedAt || null
    };
  }

  function rowToAnimal(r) {
    return {
      id: r.id,
      houseId: r.house_id,
      species: r.species || 'dog',
      category: r.category || 'pet',
      name: r.name || '',
      totalCount: Math.max(1, Number(r.total_count) || 1),
      vaccinatedCount: Math.max(0, Number(r.vaccinated_count) || 0),
      vaccines: Array.isArray(r.vaccines) ? r.vaccines : [],
      tagOrPassport: r.tag_or_passport || '',
      lastVaccineDate: r.last_vaccine_date || '',
      nextVaccineDate: r.next_vaccine_date || '',
      sterilized: Boolean(r.sterilized),
      vetName: r.vet_name || '',
      notes: r.notes || '',
      updatedAt: r.updated_at || nowIso(),
      deletedAt: r.deleted_at || null
    };
  }

  function mergeLists(localActive, localDeleted, remoteRows, mapRow) {
    const map = new Map();
    for (const item of localActive) map.set(item.id, item);
    for (const del of localDeleted) {
      const existing = map.get(del.id);
      if (!existing || new Date(del.deletedAt) >= new Date(existing.updatedAt || 0)) {
        map.set(del.id, del);
      }
    }
    for (const r of remoteRows) {
      const rem = mapRow(r);
      const loc = map.get(rem.id);
      const remT = new Date(rem.deletedAt || rem.updatedAt || 0).getTime();
      const locT = loc ? new Date(loc.deletedAt || loc.updatedAt || 0).getTime() : -1;
      if (!loc || remT >= locT) map.set(rem.id, rem);
    }
    const active = [];
    const deleted = [];
    for (const item of map.values()) {
      if (item.deletedAt) deleted.push(item);
      else active.push(item);
    }
    return { active, deleted };
  }

  async function syncNow(state, onComplete) {
    const sb = init();
    if (!sb || !session || !session.user || !navigator.onLine || syncing) {
      return { ok: false, reason: 'skipped' };
    }
    syncing = true;
    try {
      const userId = session.user.id;

      // 1. Push profile preferences
      await sb.from('profiles').update({
        lang: state.lang,
        theme: state.theme,
        updated_at: state.profileUpdatedAt || nowIso()
      }).eq('id', userId);

      // 2. Push houses (active + soft-deleted)
      const houseRows = [
        ...state.houses.map(h => houseToRow(h, userId)),
        ...state.deletedHouses.map(d => houseToRow(d, userId))
      ];
      if (houseRows.length > 0) {
        const { error: hErr } = await sb.from('houses').upsert(houseRows, { onConflict: 'id' });
        if (hErr) throw hErr;
      }

      // 3. Push animals (active + soft-deleted)
      const validIds = new Set(houseRows.map(h => h.id));
      const animalRows = [
        ...state.animals.filter(a => validIds.has(a.houseId)).map(a => animalToRow(a, userId)),
        ...state.deletedAnimals.filter(d => validIds.has(d.houseId)).map(d => animalToRow(d, userId))
      ];
      if (animalRows.length > 0) {
        const { error: aErr } = await sb.from('animals').upsert(animalRows, { onConflict: 'id' });
        if (aErr) throw aErr;
      }

      // 4. Pull & merge remote
      const [profRes, hRes, aRes] = await Promise.all([
        sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
        sb.from('houses').select('*').eq('user_id', userId),
        sb.from('animals').select('*').eq('user_id', userId)
      ]);
      if (hRes.error) throw hRes.error;
      if (aRes.error) throw aRes.error;

      if (profRes.data) {
        profile = profRes.data;
        const remT = new Date(profRes.data.updated_at || 0).getTime();
        const locT = new Date(state.profileUpdatedAt || 0).getTime();
        if (remT > locT) {
          if (I18N[profRes.data.lang]) state.lang = profRes.data.lang;
          if (profRes.data.theme === 'dark' || profRes.data.theme === 'light') state.theme = profRes.data.theme;
          state.profileUpdatedAt = profRes.data.updated_at;
        }
      }

      const mh = mergeLists(state.houses, state.deletedHouses, hRes.data || [], rowToHouse);
      const ma = mergeLists(state.animals, state.deletedAnimals, aRes.data || [], rowToAnimal);
      state.houses = mh.active;
      state.deletedHouses = mh.deleted;
      state.animals = ma.active;
      state.deletedAnimals = ma.deleted;
      state.lastSyncAt = nowIso();
      state.pendingSync = false;
      saveAppState(state, false);

      if (typeof onComplete === 'function') onComplete({ ok: true });
      return { ok: true };
    } catch (err) {
      if (typeof onComplete === 'function') onComplete({ ok: false, error: err });
      return { ok: false, error: err };
    } finally {
      syncing = false;
    }
  }

  function scheduleSync(state, onComplete) {
    if (!session || !navigator.onLine || !getConfig().configured) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => syncNow(state, onComplete), 1500);
  }

  return {
    getConfig,
    restoreSession,
    loginWithMiniApp,
    loginWithWidget,
    signOut,
    syncNow,
    scheduleSync,
    getSession: () => session,
    getProfile: () => profile,
    isSyncing: () => syncing
  };
})();
