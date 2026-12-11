(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const money = (n, dec = false) => {
    const v = Math.round(n * (dec ? 100 : 1)) / (dec ? 100 : 1);
    return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 });
  };
  const ord = (n) => {
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---------------- Sticky "My card" settings ---------------- */
  const STORE_KEY = 'firstCardBlueprint.myCard.v1';
  const STICKY = ['limit', 'spend', 'apr', 'intro'];
  const DEFAULTS = { limit: 1000, spend: 80, apr: 24.99, intro: 0 };
  const LIMITS = { limit: [200, 20000], spend: [0, 20000], apr: [10, 34.99], intro: [0, 15] };
  // Browser memory is provided by storage-local.js on the hosted (Vercel) build only.
  // The preview build has no adapter, so values live in memory plus the settings code/link.
  const adapter = (window.FCBStore && window.FCBStore.available) ? window.FCBStore : null;
  const persistAvailable = !!adapter;
  const clampK = (k, v) => Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  function sanitize(raw) {
    const out = { ...DEFAULTS };
    if (!raw || typeof raw !== 'object') return out;
    STICKY.forEach((k) => {
      const v = Number(raw[k]);
      if (raw[k] !== undefined && raw[k] !== null && raw[k] !== '' && Number.isFinite(v)) out[k] = clampK(k, v);
    });
    out.intro = Math.round(out.intro);
    return out;
  }
  // Settings code format: limit-spend-apr-intro, e.g. 1000-80-24.99-0
  function encodeCode(o) {
    return [Math.round(o.limit), Math.round(o.spend), Number(o.apr.toFixed(2)), Math.round(o.intro)].join('-');
  }
  function decodeCode(str) {
    if (!str) return null;
    const parts = String(str).trim().replace(/[$%,\s]/g, '').split(/[-_/]/).filter(Boolean);
    if (parts.length !== 4 || parts.some((x) => !Number.isFinite(Number(x)))) return null;
    return sanitize({ limit: parts[0], spend: parts[1], apr: parts[2], intro: parts[3] });
  }
  let loadedFrom = null; // 'link' | 'storage' | null
  function loadSaved() {
    let fromUrl = null;
    try { fromUrl = decodeCode(new URLSearchParams(window.location.search).get('card')); } catch (e) { /* ignore */ }
    if (fromUrl) { loadedFrom = 'link'; return fromUrl; }
    if (adapter) {
      try {
        const raw = adapter.read();
        if (raw) { loadedFrom = 'storage'; return sanitize(raw); }
      } catch (e) { /* ignore corrupt data */ }
    }
    return { ...DEFAULTS };
  }
  let saved = loadSaved();
  const hasSaved = () => STICKY.some((k) => saved[k] !== DEFAULTS[k]);
  function persist() {
    updateShareBox();
    if (!adapter) return;
    try {
      if (hasSaved()) adapter.write(saved);
      else adapter.clear();
    } catch (e) { /* quota or blocked */ }
  }
  if (loadedFrom === 'link') persist();

  /* ---------------- Settings code / link ---------------- */
  let isTopLevel = true;
  try { isTopLevel = window.top === window.self; } catch (e) { isTopLevel = false; }
  function settingsLink() {
    try {
      const u = new URL(window.location.href);
      u.search = '';
      u.hash = '';
      u.searchParams.set('card', encodeCode(saved));
      return u.toString() + '#simulator';
    } catch (e) { return ''; }
  }
  function updateShareBox() {
    const code = $('settingsCode'), link = $('settingsLink');
    if (code && document.activeElement !== code) code.value = encodeCode(saved);
    if (link) link.value = settingsLink();
  }
  async function copyText(input) {
    const val = input.value;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(val); return true; }
    } catch (e) { /* fall through */ }
    try {
      input.focus(); input.select();
      return document.execCommand('copy');
    } catch (e) { return false; }
  }
  function initShareBox() {
    const linkRow = $('linkRow');
    if (!isTopLevel && linkRow) linkRow.hidden = true;
    updateShareBox();
    const msg = (t, ok) => { const m = $('codeMsg'); m.textContent = t; m.className = 'save-status' + (ok ? ' saved' : ''); };
    $('copyLink').addEventListener('click', async () => {
      const ok = await copyText($('settingsLink'));
      msg(ok ? 'Link copied. Bookmark it or save it somewhere handy.' : 'Select the link and copy it by hand.', ok);
    });
    $('copyCode').addEventListener('click', async () => {
      const ok = await copyText($('settingsCode'));
      msg(ok ? 'Code copied. Paste it here next time to bring your numbers back.' : 'Select the code and copy it by hand.', ok);
    });
    $('loadCode').addEventListener('click', () => {
      const parsed = decodeCode($('settingsCode').value);
      if (!parsed) { msg("That code doesn't look right. It should be four numbers like 1000-80-24.99-0 (limit, spending, APR, intro months).", false); return; }
      saved = parsed;
      persist();
      applyPreset('mine');
      $('settingsCode').value = encodeCode(saved);
      msg('Loaded your numbers from the code.', true);
      updateSaveStatus(true);
    });
  }

  /* ---------------- Utilization mini tool ---------------- */
  function initUtil() {
    const lim = $('utilLimit'), bal = $('utilBal');
    lim.value = saved.limit;
    const update = () => {
      const L = Math.max(100, Number(lim.value) || 100);
      bal.max = L;
      if (Number(bal.value) > L) bal.value = L;
      bal.step = L >= 5000 ? 50 : 10;
      const b = Number(bal.value);
      const pct = (b / L) * 100;
      $('utilBalOut').textContent = money(b);
      $('utilPctOut').textContent = Math.round(pct) + '%';
      $('u10').textContent = money(Math.floor(L * 0.1) - 1 < 0 ? 0 : Math.ceil(L * 0.1) - 1);
      $('u30').textContent = money(Math.ceil(L * 0.3) - 1);
      $('utilMarker').style.left = Math.min(100, pct) + '%';
      const v = $('utilVerdict');
      if (b === 0) { v.className = 'verdict ok'; v.textContent = 'Fine, but a small reported balance usually scores a touch better than $0.'; }
      else if (pct < 10) { v.className = 'verdict good'; v.textContent = 'Great zone. This is where top scores live.'; }
      else if (pct < 30) { v.className = 'verdict ok'; v.textContent = 'Good zone. Under 30% is the commonly suggested line.'; }
      else if (pct < 50) { v.className = 'verdict warn'; v.textContent = 'Over 30%. Your score likely takes a dip this month.'; }
      else { v.className = 'verdict bad'; v.textContent = 'High. Pay before the statement closes to shrink what gets reported.'; }
    };
    lim.addEventListener('input', update);
    bal.addEventListener('input', update);
    update();
  }

  /* ---------------- Statement timing timeline ---------------- */
  function initTimeline() {
    let payMode = 'due';
    const closeEl = $('tlClose'), spendEl = $('tlSpend');
    document.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', () => {
      payMode = b.dataset.pay;
      document.querySelectorAll('[data-pay]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', x === b); });
      draw();
    }));
    closeEl.addEventListener('input', draw);
    spendEl.addEventListener('input', draw);

    function draw() {
      const C = Number(closeEl.value), S = Number(spendEl.value);
      $('tlCloseOut').textContent = ord(C);
      $('tlSpendOut').textContent = money(S);
      const due = ((C + 25 - 1) % 30) + 1;
      const startDay = (C % 30) + 1;
      const reported = payMode === 'early' ? Math.min(S, Math.max(10, Math.round(S * 0.06 / 5) * 5)) : S;
      const earlyPay = S - reported;

      const W = 760, H = 210, x0 = 30, x1 = 730;
      const total = 55; // days shown: 30-day cycle + 25 to due date
      const X = (d) => x0 + (d / total) * (x1 - x0);
      const green = css('--primary'), red = css('--c-red'), gold = css('--c-gold'), blue = css('--c-blue'), txt = css('--text'), muted = css('--muted'), bg = css('--bg-alt');
      const purchases = [3, 8, 12, 17, 22, 27];
      let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Billing cycle timeline">`;
      svg += `<rect x="${x0}" y="92" width="${X(30) - x0}" height="16" rx="8" fill="${bg}"/>`;
      svg += `<rect x="${X(30)}" y="92" width="${x1 - X(30)}" height="16" rx="8" fill="${bg}" opacity=".6"/>`;
      svg += `<text x="${x0}" y="80" font-size="13" fill="${muted}" font-weight="700">Billing cycle starts · ${ord(startDay)}</text>`;
      purchases.forEach((d, i) => {
        svg += `<circle cx="${X(d)}" cy="100" r="6" fill="${blue}"/>`;
        if (i === 0) svg += `<text x="${X(d)}" y="132" font-size="12" fill="${blue}" text-anchor="middle">purchases</text>`;
      });
      if (payMode === 'early') {
        svg += `<line x1="${X(26)}" y1="60" x2="${X(26)}" y2="108" stroke="${green}" stroke-width="2.5"/>`;
        svg += `<text x="${X(26)}" y="52" font-size="12" fill="${green}" text-anchor="end" font-weight="700">You pay ${money(earlyPay)} early</text>`;
      }
      // closing
      svg += `<line x1="${X(30)}" y1="40" x2="${X(30)}" y2="150" stroke="${txt}" stroke-width="3"/>`;
      svg += `<text x="${X(30)}" y="30" font-size="13" fill="${txt}" text-anchor="middle" font-weight="700">Statement closes · ${ord(C)}</text>`;
      svg += `<rect x="${X(30) - 92}" y="156" width="184" height="44" rx="10" fill="${payMode === 'early' ? '#e2f0e6' : (S >= 300 ? '#f6ddd6' : '#f7ead0')}"/>`;
      svg += `<text x="${X(30)}" y="174" font-size="12" fill="${muted}" text-anchor="middle">Sent to credit bureaus</text>`;
      svg += `<text x="${X(30)}" y="192" font-size="15" fill="${txt}" text-anchor="middle" font-weight="800">${money(reported)} reported</text>`;
      // due date
      svg += `<line x1="${X(55)}" y1="60" x2="${X(55)}" y2="140" stroke="${gold}" stroke-width="3"/>`;
      svg += `<text x="${X(55)}" y="52" font-size="13" fill="${txt}" text-anchor="end" font-weight="700">Due · ${ord(due)}</text>`;
      svg += `<text x="${X(55)}" y="158" font-size="12" fill="${muted}" text-anchor="end">Pay ${money(reported)} by here</text>`;
      svg += `<text x="${X(42)}" y="132" font-size="12" fill="${muted}" text-anchor="middle">grace period, no interest if paid in full</text>`;
      svg += `</svg>`;
      $('timeline').innerHTML = svg;

      const pctOn1k = Math.round((reported / 1000) * 100);
      $('tlResult').innerHTML = payMode === 'early'
        ? `You spent <strong>${money(S)}</strong>, but paid most of it before the snapshot. Only <strong>${money(reported)}</strong> gets reported (${pctOn1k}% on a $1,000 limit). You still pay zero interest.`
        : `You spent <strong>${money(S)}</strong> and paid on the due date. That's perfectly healthy, but the full <strong>${money(reported)}</strong> is what gets reported (${pctOn1k}% on a $1,000 limit). Paying in full on time means zero interest either way.`;
    }
    draw();
  }

  /* ---------------- Simulator ---------------- */
  const BEHAVIORS = [
    ['full', 'Pay statement in full'],
    ['early', 'Pay most before closing, rest in full'],
    ['fixed', 'Pay a set amount'],
    ['half', 'Pay half the statement'],
    ['min', 'Pay the minimum only'],
    ['late', 'Miss the payment (30+ days late)'],
    ['none', "Don't use the card this month"],
  ];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const LATE_FEE = 30;
  const PENALTY_APR = 29.99;

  const PRESETS = {
    steady: {
      desc: 'Uses the card for about $80 a month and pays the full statement every time. Low utilization, zero interest. This is the target.',
      cfg: { limit: 1000, spend: 80, close: 15, apr: 24.99, intro: 0, introType: 'true0', big: 0, bigMonth: 1, bigDay: 10, fixed: 150 },
      b: Array(12).fill('full'),
    },
    myth: {
      desc: 'Same $80 a month, but only paying the minimum because someone said carrying a balance builds credit. Watch interest pile up and the score fall behind the dashed line.',
      cfg: { limit: 1000, spend: 80, close: 15, apr: 24.99, intro: 0, introType: 'true0', big: 0, bigMonth: 1, bigDay: 10, fixed: 150 },
      b: Array(12).fill('min'),
    },
    introSmart: {
      desc: 'A planned $1,100 laptop on a 12-month 0% offer, paid off with a set $160 each month. Utilization runs high for a while, but the debt is gone before the promo ends and no interest is paid.',
      cfg: { limit: 2000, spend: 60, close: 15, apr: 24.99, intro: 12, introType: 'true0', big: 1100, bigMonth: 1, bigDay: 10, fixed: 160 },
      b: Array(12).fill('fixed'),
    },
    introTrap: {
      desc: 'A $1,500 purchase on a 6-month 0% offer, with only minimum payments. When month 6 ends, regular interest starts on everything still owed. Switch the offer type to "Deferred interest" to see the back-interest hit.',
      cfg: { limit: 2000, spend: 100, close: 15, apr: 24.99, intro: 6, introType: 'true0', big: 1500, bigMonth: 1, bigDay: 10, fixed: 150 },
      b: Array(12).fill('min'),
    },
    slip: {
      desc: 'The steady builder, except one payment in April slips past 30 days. One mistake leaves a mark that outlasts the whole year.',
      cfg: { limit: 1000, spend: 80, close: 15, apr: 24.99, intro: 0, introType: 'true0', big: 0, bigMonth: 1, bigDay: 10, fixed: 150 },
      b: ['full', 'full', 'full', 'late', 'full', 'full', 'full', 'full', 'full', 'full', 'full', 'full'],
    },
    maxed: {
      desc: 'Spends $350 a month on a $500 limit and pays in full every time. No interest, but 70% utilization gets reported. Try switching months to "Pay most before closing" and watch the score jump.',
      cfg: { limit: 500, spend: 350, close: 15, apr: 24.99, intro: 0, introType: 'true0', big: 0, bigMonth: 1, bigDay: 10, fixed: 150 },
      b: Array(12).fill('full'),
    },
  };

  let cfg = { ...PRESETS.steady.cfg };
  let behaviors = [...PRESETS.steady.b];
  let scoreChart, moneyChart;

  function utilPoints(u) {
    if (u <= 0) return 8;
    if (u < 0.10) return 22;
    if (u < 0.30) return 10;
    if (u < 0.50) return -18;
    if (u < 0.75) return -40;
    if (u < 0.90) return -60;
    return -80;
  }

  function estimateScore(m, util, lates) {
    if (m < 6) return null;
    let s = 680 + (m - 6) * 3; // age of account
    s -= (12 - m); // new account / inquiry fades
    s += utilPoints(util);
    let worst = 0;
    lates.forEach((r) => {
      const age = m - r.m;
      const hit = (r.sev === 60 ? 115 : 85) - 2 * age;
      worst = Math.max(worst, hit);
    });
    s -= worst;
    return Math.max(300, Math.min(850, Math.round(s)));
  }

  function simulate(c, beh) {
    const L = Math.max(100, c.limit);
    const bigLand = c.big > 0 ? (c.bigDay <= c.close ? c.bigMonth : c.bigMonth + 1) : 0;
    let carried = 0, grace = true, lateStreak = 0, promoRevoked = false, penalty = false;
    let shadow = 0, pendingFee = 0, totalInterest = 0, totalFees = 0;
    const lates = [];
    const rows = [];
    let promoEndDebt = null;

    for (let m = 1; m <= 12; m++) {
      const b = beh[m - 1];
      const notes = [];
      const wasPromo = c.intro >= m && !promoRevoked;
      const apr = penalty ? PENALTY_APR : c.apr;
      const r = apr / 100 / 12;
      const rStd = c.apr / 100 / 12;

      let spend = b === 'none' ? 0 : c.spend;
      if (m === bigLand) { spend += c.big; notes.push({ t: `${money(c.big)} big purchase posts`, k: 'info' }); }

      const interestCarried = carried * (wasPromo ? rStd : r);
      const room = L - (carried + (wasPromo ? 0 : interestCarried) + pendingFee);
      const spendActual = Math.max(0, Math.min(spend, room));
      const declined = spend - spendActual;
      if (declined > 0.5) notes.push({ t: `${money(declined)} declined: hit your limit`, k: 'bad' });
      const interestNew = grace ? 0 : spendActual * (wasPromo ? rStd : r) * 0.5;

      let charged = 0;
      if (wasPromo) {
        if (c.introType === 'deferred') shadow += interestCarried + interestNew;
      } else {
        charged = interestCarried + interestNew;
        if (!grace && interestNew > 0.005 && spendActual > 0) notes.push({ t: 'No grace period: new buys charged interest', k: 'warn' });
      }
      const fees = pendingFee; pendingFee = 0;
      let stmt = carried + spendActual + charged + fees;

      // payment
      const minimum = stmt <= 0 ? 0 : Math.min(stmt, Math.max(25, stmt * 0.01 + charged + fees));
      let reported = stmt, pay = 0;
      switch (b) {
        case 'early':
          reported = Math.min(stmt, Math.max(0, Math.round(L * 0.04)));
          if (stmt > 0 && reported < stmt) notes.push({ t: `Paid ${money(stmt - reported)} before closing`, k: 'good' });
          pay = stmt; break;
        case 'full': case 'none': pay = stmt; break;
        case 'fixed': pay = Math.min(stmt, Math.max(c.fixed, minimum)); break;
        case 'half': pay = Math.min(stmt, Math.max(minimum, stmt / 2)); break;
        case 'min': pay = minimum; break;
        case 'late': pay = 0; break;
      }

      let after = Math.max(0, stmt - pay);
      if (b === 'late' && stmt > 0.5) {
        lateStreak++;
        pendingFee += LATE_FEE;
        const sev = lateStreak >= 2 ? 60 : 30;
        lates.push({ m, sev });
        notes.push({ t: `${sev}-day late reported + ${money(LATE_FEE)} fee`, k: 'bad' });
        if (lateStreak >= 2) {
          if (!penalty) notes.push({ t: `Penalty APR ${PENALTY_APR}% kicks in`, k: 'bad' });
          if (wasPromo) notes.push({ t: '0% intro revoked (60+ days late)', k: 'bad' });
          promoRevoked = true; penalty = true;
        }
      } else {
        if (b === 'late') notes.push({ t: 'Nothing was due, so nothing was late', k: 'info' });
        lateStreak = 0;
      }

      // promo ending
      const promoEndsNow = wasPromo && (m === c.intro || promoRevoked);
      if (promoEndsNow) {
        promoEndDebt = after;
        if (c.introType === 'deferred') {
          if (after > 0.5 && shadow > 0.005) {
            after += shadow; totalInterest += shadow;
            notes.push({ t: `Deferred interest ${money(shadow)} added back`, k: 'bad' });
          } else if (shadow > 0.005) {
            notes.push({ t: `Paid off in time: ${money(shadow)} deferred interest waived`, k: 'good' });
          }
          shadow = 0;
        }
        if (after > 0.5) notes.push({ t: `Promo over with ${money(after)} owed: regular APR next`, k: 'warn' });
        else if (!promoRevoked) notes.push({ t: 'Promo over, balance cleared', k: 'good' });
      }

      if (charged > 0.005) notes.push({ t: `${money(charged, true)} interest`, k: 'warn' });
      totalInterest += charged; totalFees += fees;
      grace = after <= 0.005;
      carried = after;

      const util = reported / L;
      const score = estimateScore(m, util, lates);
      if (m === 6) notes.push({ t: 'First FICO score can appear', k: 'info' });
      rows.push({ m, b, stmt, reported, util, pay, cost: charged + fees + (promoEndsNow && c.introType === 'deferred' && after > 0 ? 0 : 0), interest: charged, fees, after, score, notes, promo: wasPromo });
    }

    const maxUtil = Math.max(...rows.map((r) => r.util));
    return { rows, totalInterest, totalFees, debt: carried, lates, maxUtil, bigLand, promoEndDebt };
  }

  /* ---- UI wiring ---- */
  const ctrl = {
    limit: $('sLimit'), spend: $('sSpend'), close: $('sClose'), apr: $('sApr'), intro: $('sIntro'),
    big: $('sBig'), bigMonth: $('sBigMonth'), bigDay: $('sBigDay'), fixed: $('sFixed'),
  };

  function buildStatic() {
    ctrl.bigMonth.innerHTML = MONTHS.map((mn, i) => `<option value="${i + 1}">${i + 1} · ${mn}</option>`).join('');
    const tbody = $('simBody');
    tbody.innerHTML = MONTHS.map((mn, i) => `
      <tr data-m="${i + 1}">
        <td><strong>${i + 1}</strong></td>
        <td><select aria-label="What you do in month ${i + 1}" data-idx="${i}">${BEHAVIORS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></td>
        <td class="num" data-c="stmt"></td>
        <td class="num" data-c="util"></td>
        <td class="num" data-c="pay"></td>
        <td class="num" data-c="cost"></td>
        <td class="num" data-c="after"></td>
        <td class="num" data-c="score"></td>
        <td class="what" data-c="what"></td>
      </tr>`).join('');
    tbody.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => {
      behaviors[Number(s.dataset.idx)] = s.value;
      clearPresetActive();
      run();
    }));

    Object.entries(ctrl).forEach(([k, el]) => el.addEventListener('input', () => {
      const v = Number(el.value);
      cfg[k] = isNaN(v) ? 0 : v;
      if (STICKY.includes(k) && el.value !== '' && Number.isFinite(v)) {
        saved[k] = clampK(k, v);
        if (k === 'intro') saved.intro = Math.round(saved.intro);
        persist();
        updateSaveStatus(true);
      }
      clearPresetActive();
      run();
    }));
    $('resetDefaults').addEventListener('click', () => {
      saved = { ...DEFAULTS };
      persist();
      applyPreset('mine');
      updateSaveStatus(false, 'Back to the starting defaults. Your saved numbers were cleared.');
    });
    document.querySelectorAll('[data-intro]').forEach((b) => b.addEventListener('click', () => {
      cfg.introType = b.dataset.intro;
      syncIntroType();
      clearPresetActive();
      run();
    }));
    document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => applyPreset(b.dataset.preset)));
  }

  function clearPresetActive() {
    document.querySelectorAll('.preset').forEach((p) => p.classList.remove('active'));
    $('presetDesc').textContent = 'Custom plan. Pick a preset above any time to reset.';
  }

  function syncIntroType() {
    document.querySelectorAll('[data-intro]').forEach((x) => {
      const on = x.dataset.intro === cfg.introType;
      x.classList.toggle('active', on); x.setAttribute('aria-checked', on);
    });
  }

  function updateSaveStatus(justSaved, msg) {
    const el = $('saveStatus');
    const summary = `${money(saved.limit)} limit, ${money(saved.spend)}/month, ${saved.apr.toFixed(2)}% APR, ${saved.intro ? saved.intro + '-month' : 'no'} 0% intro`;
    if (msg) { el.className = 'save-status'; el.textContent = msg; return; }
    if (!persistAvailable) {
      if (loadedFrom === 'link' && !justSaved) {
        el.className = 'save-status saved';
        el.textContent = `Loaded your numbers from your settings link: ${summary}.`;
      } else {
        el.className = 'save-status';
        el.textContent = "This page can't remember your numbers by itself here. Open \"Save or load my numbers\" below to keep a code that brings them back.";
      }
      return;
    }
    if (justSaved) {
      el.className = 'save-status saved';
      el.textContent = `Saved on this browser: ${summary}.`;
    } else if (loadedFrom === 'link') {
      el.className = 'save-status saved';
      el.textContent = `Loaded your numbers from your settings link and saved them on this browser: ${summary}.`;
    } else if (hasSaved()) {
      el.className = 'save-status saved';
      el.textContent = `Welcome back. Loaded your saved numbers: ${summary}.`;
    } else {
      el.className = 'save-status';
      el.textContent = 'Your limit, spending, APR, and intro months are remembered on this browser.';
    }
  }

  function applyPreset(key) {
    const p = key === 'mine'
      ? { desc: hasSaved()
          ? 'Your saved card numbers, paid in full every month. Change anything below to see what happens.'
          : (persistAvailable
            ? 'Your card, paid in full every month. Change your limit, spending, APR, or intro months and this browser will remember them next time.'
            : 'Your card, paid in full every month. Change your limit, spending, APR, or intro months, then save your code to bring them back next time.'),
          cfg: { ...PRESETS.steady.cfg, ...saved }, b: Array(12).fill('full') }
      : PRESETS[key];
    if (!p) return;
    cfg = { ...p.cfg }; behaviors = [...p.b];
    Object.entries(ctrl).forEach(([k, el]) => { el.value = cfg[k]; });
    syncIntroType();
    document.querySelectorAll('.preset').forEach((x) => x.classList.toggle('active', x.dataset.preset === key));
    $('presetDesc').textContent = p.desc;
    run();
  }

  function utilClass(u) { return u < 0.10 ? 'u-great' : u < 0.30 ? 'u-good' : u < 0.50 ? 'u-meh' : 'u-bad'; }

  function run() {
    // labels
    $('sCloseOut').textContent = ord(cfg.close);
    const due = ((cfg.close + 25 - 1) % 30) + 1;
    $('sDueHint').textContent = `Payment due around the ${ord(due)} of the next month (about 25 days later).`;
    $('sAprOut').textContent = cfg.apr.toFixed(2) + '%';
    $('sIntroOut').textContent = cfg.intro > 0 ? `${cfg.intro} month${cfg.intro > 1 ? 's' : ''}` : 'None';
    $('sBigDayOut').textContent = ord(cfg.bigDay);
    if (cfg.big > 0) {
      const lands = cfg.bigDay <= cfg.close ? cfg.bigMonth : cfg.bigMonth + 1;
      $('sBigHint').textContent = cfg.bigDay <= cfg.close
        ? `Bought on or before the ${ord(cfg.close)} closing date, so it lands on month ${cfg.bigMonth}'s statement right away.`
        : (lands > 12 ? 'Bought after the closing date, so it would show up after this 12-month window.' : `Bought after the ${ord(cfg.close)} closing date, so it doesn't show up until month ${lands}'s statement.`);
    } else $('sBigHint').textContent = 'Set an amount to model a laptop, car repair, or other one-time purchase.';

    const res = simulate(cfg, behaviors);
    const ideal = simulate(cfg, behaviors.map((b) => (b === 'none' ? 'none' : 'full')));

    // table
    res.rows.forEach((r, i) => {
      const tr = document.querySelector(`#simBody tr[data-m="${r.m}"]`);
      tr.classList.toggle('promo', r.promo);
      tr.querySelector('select').value = behaviors[i];
      const set = (c, h) => { tr.querySelector(`[data-c="${c}"]`).innerHTML = h; };
      set('stmt', r.reported < r.stmt - 0.5 ? `${money(r.reported)}<br><span class="hint">of ${money(r.stmt)} owed</span>` : money(r.stmt));
      set('util', `<span class="${utilClass(r.util)}">${Math.round(r.util * 100)}%</span>`);
      set('pay', money(r.pay));
      set('cost', r.interest + r.fees > 0.005 ? `<span class="u-bad">${money(r.interest + r.fees, true)}</span>` : '$0');
      set('after', r.after > 0.5 ? `<span class="u-bad">${money(r.after)}</span>` : '$0');
      set('score', r.score == null ? '<span class="hint">building</span>' : `<strong>${r.score}</strong>`);
      const chips = [];
      if (r.promo) chips.push('<span class="chip promo">0% promo</span>');
      set('what', chips.join('') + r.notes.map((n) => n.t).join(' · '));
    });

    // KPIs
    const fin = res.rows[11].score, idealFin = ideal.rows[11].score;
    $('kScore').textContent = fin;
    const diff = fin - idealFin;
    const ks = $('kScoreSub');
    if (diff === 0) { ks.textContent = 'Same as paying in full'; ks.className = 'kpi-sub up'; }
    else if (diff > 0) { ks.textContent = `${diff} pts above paying in full`; ks.className = 'kpi-sub up'; }
    else { ks.textContent = `${Math.abs(diff)} pts below paying in full`; ks.className = 'kpi-sub down'; }
    const cost = res.totalInterest + res.totalFees;
    $('kCost').textContent = money(cost, cost > 0 && cost < 100);
    $('kCostSub').textContent = cost > 0.005 ? `${money(res.totalInterest, true)} interest · ${money(res.totalFees)} fees` : 'Nothing. Credit built for free.';
    $('kCostSub').className = cost > 0.005 ? 'kpi-sub down' : 'kpi-sub up';
    $('kDebt').textContent = money(res.debt);
    $('kDebtSub').textContent = res.debt > 0.5 ? `Next month's interest ≈ ${money(res.debt * (res.lates.some((l) => l.sev === 60) ? PENALTY_APR : cfg.apr) / 1200, true)}` : 'Starting year 2 debt-free';
    $('kDebtSub').className = res.debt > 0.5 ? 'kpi-sub down' : 'kpi-sub up';
    $('kLate').textContent = res.lates.length;
    $('kLateSub').textContent = res.lates.length ? 'Stays on your report 7 years' : 'Spotless payment history';
    $('kLateSub').className = res.lates.length ? 'kpi-sub down' : 'kpi-sub up';

    drawCharts(res, ideal);
    writeInsights(res, ideal);
  }

  function drawCharts(res, ideal) {
    const labels = res.rows.map((r) => `M${r.m}`);
    const green = css('--primary'), muted = css('--c-muted'), blue = css('--c-blue'), red = css('--c-red'), grid = css('--divider'), text = css('--muted');
    const font = { family: "'Satoshi', system-ui, sans-serif", size: 12 };
    const scores = res.rows.map((r) => r.score);
    const idealScores = ideal.rows.map((r) => r.score);
    const all = [...scores, ...idealScores].filter((v) => v != null);
    const yMin = Math.floor((Math.min(...all) - 20) / 20) * 20;
    const yMax = Math.ceil((Math.max(...all) + 15) / 20) * 20;

    const baseOpts = {
      responsive: true, maintainAspectRatio: false, animation: { duration: 250 },
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { bodyFont: font, titleFont: font } },
    };

    if (!scoreChart) {
      scoreChart = new Chart($('scoreChart'), {
        type: 'line',
        data: { labels, datasets: [
          { label: 'Your plan', data: scores, borderColor: green, backgroundColor: green, borderWidth: 3, pointRadius: 4, tension: 0.25, spanGaps: false },
          { label: 'Same spending, paid in full', data: idealScores, borderColor: muted, borderDash: [6, 5], borderWidth: 2, pointRadius: 0, tension: 0.25 },
        ] },
        options: { ...baseOpts, scales: {
          x: { grid: { display: false }, ticks: { font, color: text, maxRotation: 0, autoSkipPadding: 6 } },
          y: { min: yMin, max: yMax, grid: { color: grid }, ticks: { font, color: text, stepSize: 20 } },
        } },
      });
    } else {
      scoreChart.data.datasets[0].data = scores;
      scoreChart.data.datasets[1].data = idealScores;
      scoreChart.options.scales.y.min = yMin; scoreChart.options.scales.y.max = yMax;
      scoreChart.update();
    }

    const utils = res.rows.map((r) => Math.round(r.util * 100));
    const debts = res.rows.map((r) => Math.round(r.after));
    const utilColors = res.rows.map((r) => r.util < 0.1 ? css('--c-green') : r.util < 0.3 ? '#8cc59f' : r.util < 0.5 ? css('--c-gold') : red);
    if (!moneyChart) {
      moneyChart = new Chart($('moneyChart'), {
        data: { labels, datasets: [
          { type: 'bar', label: 'Utilization %', data: utils, backgroundColor: utilColors, borderRadius: 4, yAxisID: 'y', order: 2 },
          { type: 'line', label: 'Debt carried ($)', data: debts, borderColor: red, backgroundColor: red, borderWidth: 2.5, pointRadius: 3, tension: 0.2, yAxisID: 'y1', order: 1 },
        ] },
        options: { ...baseOpts,
          plugins: { ...baseOpts.plugins, tooltip: { ...baseOpts.plugins.tooltip, callbacks: { label: (c) => c.datasetIndex === 0 ? ` Utilization: ${c.parsed.y}%` : ` Debt carried: ${money(c.parsed.y)}` } } },
          scales: {
            x: { grid: { display: false }, ticks: { font, color: text, maxRotation: 0, autoSkipPadding: 6 } },
            y: { min: 0, suggestedMax: 50, grid: { color: grid }, ticks: { font, color: text, callback: (v) => v + '%' } },
            y1: { position: 'right', min: 0, suggestedMax: 100, grid: { display: false }, ticks: { font, color: text, callback: (v) => '$' + v.toLocaleString() } },
          } },
      });
    } else {
      moneyChart.data.datasets[0].data = utils;
      moneyChart.data.datasets[0].backgroundColor = utilColors;
      moneyChart.data.datasets[1].data = debts;
      moneyChart.update();
    }
  }

  function writeInsights(res, ideal) {
    const out = [];
    const add = (k, label, html) => out.push(`<div class="insight"><b class="tag ${k}">${label}</b><span>${html}</span></div>`);
    const cost = res.totalInterest + res.totalFees;
    const fin = res.rows[11].score, idealFin = ideal.rows[11].score;
    const carriedMonths = res.rows.filter((r) => r.after > 0.5).length;

    if (res.lates.length) {
      const first = res.lates[0];
      add('bad', 'Late', `A late payment in month ${first.m} is the single most damaging thing in this plan. It costs about <strong>${Math.max(0, idealFin - fin)} points</strong> by month 12 versus paying on time, and it sticks around for seven years. Autopay for the minimum would have prevented it.`);
    }
    if (carriedMonths > 0 && !res.lates.length) {
      const extra = Math.max(0, idealFin - fin);
      add(cost > 0.005 ? 'bad' : 'warn', 'Myth check', cost > 0.005
        ? `You carried a balance in ${carriedMonths} of 12 months and paid <strong>${money(cost, true)}</strong> in interest and fees. Your score gained nothing from it${extra > 0 ? `, and actually ended <strong>${extra} points lower</strong> than paying in full because more of your limit was being reported as used` : ''}.`
        : `You carried a balance in ${carriedMonths} months but paid no interest thanks to the 0% offer. Your score still ended ${extra > 0 ? `<strong>${extra} points lower</strong>` : 'no higher'} than paying in full, because the balance counts as utilization no matter what the rate is.`);
    }
    if (cfg.intro > 0) {
      if (res.promoEndDebt != null && res.promoEndDebt > 0.5) {
        add('warn', '0% intro', `When the 0% period ended you still owed <strong>${money(res.promoEndDebt)}</strong>. From then on that balance builds interest at ${cfg.apr.toFixed(2)}%${cfg.introType === 'deferred' ? ', and because this was a deferred-interest offer, the interest that had been quietly building since the purchase was added on top' : ''}. To clear it in time you'd need about <strong>${money(Math.ceil(((cfg.big || cfg.spend * cfg.intro) / Math.max(1, cfg.intro - 1)) / 10) * 10)}/month</strong>.`);
      } else if (res.promoEndDebt != null) {
        add('good', '0% intro', 'You cleared the balance before the 0% period ended. That is exactly how to use an intro offer: a planned purchase, a payoff schedule, and zero interest.');
      } else if (res.lates.length >= 2) {
        add('bad', '0% intro', 'Two missed payments in a row made the account 60 days late, which can cancel the intro rate early.');
      }
    }
    if (res.maxUtil >= 0.3) {
      const worst = res.rows.reduce((a, b) => (b.util > a.util ? b : a));
      add('warn', 'Utilization', `Month ${worst.m} reported <strong>${Math.round(worst.util * 100)}%</strong> of your limit. ${carriedMonths ? 'Paying the balance down is the fix.' : 'You paid in full, so it cost no interest, but the statement snapshot was still high. Try "Pay most before closing" in that month and watch the score respond.'}`);
    } else if (!res.lates.length && carriedMonths === 0) {
      add('good', 'Utilization', `Your highest reported utilization was ${Math.round(res.maxUtil * 100)}%. ${res.maxUtil < 0.1 ? 'Under 10% every month: the sweet spot.' : 'Under 30% every month: solid. Under 10% would earn a little more.'}`);
    }
    if (res.bigLand && cfg.big > 0 && res.bigLand <= 12 && cfg.bigDay <= cfg.close && cfg.close - cfg.bigDay <= 7) {
      add('info', 'Timing', `Your big purchase on the ${ord(cfg.bigDay)} was only ${cfg.close - cfg.bigDay} day${cfg.close - cfg.bigDay === 1 ? '' : 's'} before the statement closed, so it was reported almost immediately. Buying it on the ${ord(Math.min(28, cfg.close + 1))} instead gives you nearly a month to pay before it shows up.`);
    }
    if (!res.lates.length && carriedMonths === 0 && cost < 0.005) {
      add('good', 'Result', `Score of about <strong>${fin}</strong> by month 12, a clean payment record, and <strong>$0</strong> paid in interest. This is credit built entirely for free.`);
    }
    $('insights').innerHTML = '<h3 style="font-size:var(--text-base);margin:0">What this plan teaches</h3>' + out.join('');
  }

  // Myth link inside myths section
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-preset]');
    if (a) { applyPreset(a.dataset.preset); }
  });

  initUtil();
  initTimeline();
  buildStatic();
  initShareBox();
  const start = () => { applyPreset('mine'); updateSaveStatus(false); };
  if (window.Chart) start();
  else window.addEventListener('load', start);
})();
