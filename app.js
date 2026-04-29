// app.js - Life OS UI coordinator

const BUILTIN_DAY_KEYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];
const BUILTIN_DAY_LABELS = {
  sat: 'Saturday',
  sun: 'Sunday',
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday'
};
const BUILTIN_DAY_AR = {
  sat: 'السبت',
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
  fri: 'الجمعة'
};
const BUILTIN_SWIM_DAYS = new Set(['sat', 'mon', 'wed']);
const STREAK_DEFS = [
  { id: 'streak-3', icon: '✨', title: 'Spark', subtitle: '3 productive days', threshold: 3 },
  { id: 'streak-7', icon: '🔥', title: 'On Fire', subtitle: '7 day streak', threshold: 7 },
  { id: 'streak-14', icon: '⚡', title: 'Momentum', subtitle: '14 day streak', threshold: 14 },
  { id: 'streak-30', icon: '🏆', title: 'Legend Month', subtitle: '30 day streak', threshold: 30 },
  { id: 'perfect-week', icon: '✅', title: 'Perfect Week', subtitle: 'Clear one full built-in week' },
  { id: 'comeback', icon: '🚀', title: 'Comeback', subtitle: 'Return after a 3 day gap' }
];
const TIMER_MODES = {
  focus: 25 * 60,
  break: 5 * 60
};

let focusSeconds = TIMER_MODES.focus;
let focusRunning = false;
let timerInterval = null;
let stopwatchSeconds = 0;
let isStopwatch = false;
let initialFocusSeconds = 1500; // Track the start time of the current session

let alarmActive = false;
let alarmAudio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
alarmAudio.loop = true;

function stopAlarm() {
  alarmActive = false;
  alarmAudio.pause();
  alarmAudio.currentTime = 0;
  const widget = document.getElementById('focusWidget');
  if (widget) widget.classList.remove('alarm-active');
  updateFocusDisplay();
}

window.stopAlarm = stopAlarm;

function openTimerEdit() {
  if (focusRunning) return;
  const h = Math.floor(focusSeconds / 3600);
  const m = Math.floor((focusSeconds % 3600) / 60);
  const s = focusSeconds % 60;
  document.getElementById('editHH').value = String(h).padStart(2, '0');
  document.getElementById('editMM').value = String(m).padStart(2, '0');
  document.getElementById('editSS').value = String(s).padStart(2, '0');
  document.getElementById('editTimerModal').classList.add('active');
  
  // Autofocus the minute field for faster editing
  setTimeout(() => {
    document.getElementById('editMM').focus();
    document.getElementById('editMM').select();
  }, 100);
}

function closeTimerEdit() {
  document.getElementById('editTimerModal').classList.remove('active');
}

function saveTimerEdit() {
  const h = parseInt(document.getElementById('editHH').value) || 0;
  const m = parseInt(document.getElementById('editMM').value) || 0;
  const s = parseInt(document.getElementById('editSS').value) || 0;
  focusSeconds = (h * 3600) + (m * 60) + s;
  initialFocusSeconds = focusSeconds; // Reset total for the new session
  window.st.focusSeconds = focusSeconds;
  persistAppState();
  updateFocusDisplay();
  closeTimerEdit();
}

window.openTimerEdit = openTimerEdit;
window.closeTimerEdit = closeTimerEdit;
window.saveTimerEdit = saveTimerEdit;

function percentValue(done, total) {
  return total ? Math.round((done / total) * 100) : 0;
}

function inlineJsString(value) {
  return JSON.stringify(String(value ?? '')).replace(/"/g, '&quot;');
}

function clampWeekNumber(value) {
  return Math.max(1, Math.min(12, Number(value) || 1));
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDateKey(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return null;
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  parsed.setHours(0, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function shiftDateKey(dateKey, delta) {
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return dateKey;
  parsed.setDate(parsed.getDate() + delta);
  return localDateKey(parsed);
}

function dateKeyDiff(fromKey, toKey) {
  const fromDate = parseLocalDateKey(fromKey);
  const toDate = parseLocalDateKey(toKey);
  if (!fromDate || !toDate) return 0;
  return Math.round((toDate - fromDate) / 86400000);
}

function isBeforeDateKey(a, b) {
  return dateKeyDiff(a, b) > 0;
}

function builtInDayIndex(dayKey) {
  return BUILTIN_DAY_KEYS.indexOf(dayKey);
}

function actualWeekdayFromDateKey(dateKey, format = 'short') {
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return '';
  return parsed.toLocaleDateString('en-US', { weekday: format });
}

function actualMonthDayFromDateKey(dateKey) {
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return '';
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function normalizeWeekDateKey(rawKey, fallbackKey, dayIndex) {
  if (rawKey && parseLocalDateKey(rawKey)) return rawKey;
  return shiftDateKey(fallbackKey, -Math.max(0, Math.min(6, dayIndex || 0)));
}

function createBaseAppState() {
  if (typeof makeBaseState === 'function') {
    try {
      return makeBaseState();
    } catch (error) {
      console.warn('makeBaseState failed, falling back to manual state', error);
    }
  }

  return {
    swimDone: Object.fromEntries((SWIM || []).map(item => [item.id, false])),
    bodyDone: Object.fromEntries((BODY || []).map(item => [item.id, 0])),
    bodyDayLog: {},
    activeWeek: 1,
    b2Slots: {},
    swimSess: {},
    __meta: { lastModifiedAt: new Date().toISOString() }
  };
}

function extendAppState(rawState) {
  const base = createBaseAppState();
  const sourceState = rawState && typeof rawState === 'object' ? rawState : {};
  let normalized;

  if (rawState && typeof normalizeState === 'function') {
    const legacyNormalized = normalizeState(rawState);
    normalized = {
      ...legacyNormalized,
      ...sourceState,
      swimDone: legacyNormalized.swimDone,
      bodyDone: legacyNormalized.bodyDone,
      bodyDayLog: legacyNormalized.bodyDayLog,
      b2Slots: legacyNormalized.b2Slots,
      swimSess: legacyNormalized.swimSess,
      activeWeek: legacyNormalized.activeWeek,
      __meta: {
        ...(legacyNormalized.__meta || {}),
        ...(sourceState.__meta || {})
      }
    };
  } else {
    normalized = { ...base, ...sourceState };
  }

  normalized.activityLog = normalized.activityLog && typeof normalized.activityLog === 'object'
    ? normalized.activityLog
    : {};
  normalized.achievements = normalized.achievements && typeof normalized.achievements === 'object'
    ? normalized.achievements
    : {};
  normalized.weekPreview = Number.isFinite(Number(normalized.weekPreview))
    ? clampWeekNumber(normalized.weekPreview)
    : null;
  normalized.focusPrefs = normalized.focusPrefs && typeof normalized.focusPrefs === 'object'
    ? normalized.focusPrefs
    : {};
  normalized.focusPrefs.mode = normalized.focusPrefs.mode || 'focus';
  normalized.focusPrefs.customMinutes = Math.max(1, Number(normalized.focusPrefs.customMinutes) || 45);
  normalized.focusPrefs.lastMode = normalized.focusPrefs.lastMode || normalized.focusPrefs.mode;

  const todayKey = localDateKey();
  const currentWeek = clampWeekNumber(
    normalized.scheduleState?.currentWeek || normalized.activeWeek || 1
  );
  const dayIndex = Math.max(0, Math.min(6, Number(normalized.scheduleState?.dayIndex) || 0));

  normalized.scheduleState = {
    currentWeek,
    dayIndex,
    lastProcessedDateKey: normalized.scheduleState?.lastProcessedDateKey || todayKey,
    weekStartDateKey: normalizeWeekDateKey(
      normalized.scheduleState?.weekStartDateKey,
      todayKey,
      dayIndex
    )
  };

  normalized.activeWeek = currentWeek;
  normalized.__meta = normalized.__meta && typeof normalized.__meta === 'object'
    ? normalized.__meta
    : {};
  if (!normalized.__meta.lastModifiedAt) {
    normalized.__meta.lastModifiedAt = new Date().toISOString();
  }

  return normalized;
}

function syncSharedState(nextState) {
  const normalized = extendAppState(nextState);
  window.st = normalized;
  try {
    st = normalized;
  } catch (error) {
    console.debug('Shared lexical state was not writable', error);
  }
  return normalized;
}

window.syncSharedState = syncSharedState;

function bootstrapState() {
  let candidate = null;

  if (typeof ls !== 'undefined' && typeof LS_KEY !== 'undefined') {
    candidate = ls.get(LS_KEY, null);
  }

  if (!candidate) {
    try {
      candidate = typeof migrateState === 'function' ? migrateState() : createBaseAppState();
    } catch (error) {
      console.warn('migrateState failed, using base app state', error);
      candidate = createBaseAppState();
    }
  }

  return syncSharedState(candidate);
}

bootstrapState();

if (typeof window.closeModal !== 'function') {
  window.closeModal = function closeModal() {
    const modalContainer = document.getElementById('modal-container');
    if (modalContainer) modalContainer.innerHTML = '';
  };
}

function touchAppState() {
  if (!window.st.__meta || typeof window.st.__meta !== 'object') {
    window.st.__meta = {};
  }
  window.st.__meta.lastModifiedAt = new Date().toISOString();
}

function persistAppState() {
  touchAppState();
  syncSharedState(window.st);
  if (typeof ls !== 'undefined' && typeof LS_KEY !== 'undefined') {
    ls.set(LS_KEY, window.st);
  }
  if (typeof SyncManager !== 'undefined') {
    SyncManager.triggerSync();
  }
}

function getTodayDateKey() {
  return localDateKey();
}

window.getTodayDateKey = getTodayDateKey;

function getSortedActivityKeys() {
  return Object.keys(window.st.activityLog || {}).sort();
}

function hasActivityOnDateKey(dateKey) {
  return !!window.st.activityLog?.[dateKey];
}

window.hasActivityOnDateKey = hasActivityOnDateKey;

function findPreviousActiveDate(currentKey) {
  const keys = getSortedActivityKeys();
  for (let index = keys.length - 1; index >= 0; index -= 1) {
    if (keys[index] < currentKey) return keys[index];
  }
  return null;
}

function calculateCurrentStreak() {
  const todayKey = getTodayDateKey();
  let cursorKey = hasActivityOnDateKey(todayKey) ? todayKey : shiftDateKey(todayKey, -1);

  if (!hasActivityOnDateKey(cursorKey)) return 0;

  let streak = 0;
  while (hasActivityOnDateKey(cursorKey)) {
    streak += 1;
    cursorKey = shiftDateKey(cursorKey, -1);
  }
  return streak;
}

function calculateLongestStreak() {
  const keys = getSortedActivityKeys();
  let longest = 0;
  let current = 0;
  let previousKey = null;

  keys.forEach((dateKey) => {
    if (previousKey && dateKeyDiff(previousKey, dateKey) === 1) {
      current += 1;
    } else {
      current = 1;
    }

    longest = Math.max(longest, current);
    previousKey = dateKey;
  });

  return longest;
}

function findStreakMilestoneDate(threshold) {
  const keys = getSortedActivityKeys();
  let current = 0;
  let previousKey = null;

  for (const dateKey of keys) {
    if (previousKey && dateKeyDiff(previousKey, dateKey) === 1) {
      current += 1;
    } else {
      current = 1;
    }

    if (current >= threshold) return dateKey;
    previousKey = dateKey;
  }

  return null;
}

function findComebackDate() {
  const keys = getSortedActivityKeys();
  for (let index = 1; index < keys.length; index += 1) {
    if (dateKeyDiff(keys[index - 1], keys[index]) >= 4) {
      return keys[index];
    }
  }
  return null;
}

function getChapterForWeek(week) {
  return Array.isArray(SPEKTRUM_CHAPTERS)
    ? SPEKTRUM_CHAPTERS[clampWeekNumber(week) - 1]
    : null;
}

function splitChapterPagesAcrossWeek(week) {
  const chapter = getChapterForWeek(week);
  if (!chapter) return {};

  const totalPages = chapter.p1 - chapter.p0 + 1;
  const baseCount = Math.floor(totalPages / BUILTIN_DAY_KEYS.length);
  const remainder = totalPages % BUILTIN_DAY_KEYS.length;
  const plan = {};
  let currentPage = chapter.p0;

  BUILTIN_DAY_KEYS.forEach((dayKey, index) => {
    const count = baseCount + (index < remainder ? 1 : 0);
    const endPage = currentPage + count - 1;
    plan[dayKey] = count > 0
      ? { from: currentPage, to: endPage, str: `S.${currentPage}-${endPage}` }
      : null;
    currentPage = endPage + 1;
  });

  return plan;
}

function builtInB2PageKey(week, dayKey) {
  return `w${week}_${dayKey}_pages`;
}

function builtInB2SpeakMonKey(week) {
  return `w${week}_mon_sprechen`;
}

function builtInB2SpeakThuKey(week) {
  return `w${week}_thu_sprechen`;
}

function builtInBodyDayKey(week, dayKey, bodyId) {
  return `bd_w${week}_${dayKey}_${bodyId}`;
}

function builtInNumericFallbackKey(week, dayKey, suffix = 'pages') {
  const index = builtInDayIndex(dayKey);
  if (index < 0) return null;
  return suffix === 'body'
    ? `bd_w${week}_${index}`
    : `w${week}_${index}_pages`;
}

function isB2SlotDoneForWeek(slotKey, week, dayKey) {
  return !!window.st.b2Slots?.[slotKey];
}

function isBodySlotDoneForWeek(week, dayKey, bodyId) {
  return !!window.st.bodyDayLog?.[builtInBodyDayKey(week, dayKey, bodyId)];
}

function getAllBuiltInB2Keys(week) {
  const keys = BUILTIN_DAY_KEYS.map((dayKey) => builtInB2PageKey(week, dayKey));
  keys.push(builtInB2SpeakMonKey(week), builtInB2SpeakThuKey(week));
  return keys;
}

function getBuiltInTasksForWeekDay(week, dayKey) {
  const normalizedWeek = clampWeekNumber(week);
  const bodyWeek = Array.isArray(BODY_PLAN) ? BODY_PLAN[normalizedWeek - 1] || {} : {};
  const pagePlan = splitChapterPagesAcrossWeek(normalizedWeek);
  const chapter = getChapterForWeek(normalizedWeek);
  const tasks = [];

  if (BUILTIN_SWIM_DAYS.has(dayKey)) {
    tasks.push({
      kind: 'sw',
      id: `swim_${dayKey}`,
      label: 'Swimming session',
      jumpType: 'swim',
      jumpId: SWIM_DAYS?.[dayKey] || null,
      swimDay: dayKey
    });
  }

  if (pagePlan[dayKey] && chapter) {
    tasks.push({
      kind: 'b2p',
      id: builtInB2PageKey(normalizedWeek, dayKey),
      label: `${pagePlan[dayKey].str} · ${chapter.t}`,
      slotKey: builtInB2PageKey(normalizedWeek, dayKey)
    });
  }

  if (dayKey === 'mon' && chapter) {
    tasks.push({
      kind: 'b2s',
      id: builtInB2SpeakMonKey(normalizedWeek),
      label: `Speaking (Mon) · Kap. ${chapter.k}`,
      slotKey: builtInB2SpeakMonKey(normalizedWeek)
    });
  }

  if (dayKey === 'thu' && chapter) {
    tasks.push({
      kind: 'b2s',
      id: builtInB2SpeakThuKey(normalizedWeek),
      label: `Speaking (Thu) · Kap. ${chapter.k}`,
      slotKey: builtInB2SpeakThuKey(normalizedWeek)
    });
  }

  (bodyWeek[dayKey] || []).forEach((bodyId) => {
    tasks.push({
      kind: 'bd',
      id: bodyId,
      label: getBodyExerciseName(bodyId),
      jumpType: 'body',
      jumpId: bodyId
    });
  });

  return tasks;
}

function isBuiltInTaskCompleted(task, week, dayKey) {
  if (!task) return false;

  if (task.kind === 'sw') {
    return !!window.st.swimSess?.[`w${week}_${task.swimDay || dayKey}`];
  }

  if (task.kind === 'bd') {
    return isBodySlotDoneForWeek(week, dayKey, task.id);
  }

  if (task.kind === 'b2p' || task.kind === 'b2s') {
    return isB2SlotDoneForWeek(task.slotKey || task.id, week, dayKey);
  }

  return false;
}

function getBodyExerciseName(bodyId) {
  const exercise = Array.isArray(BODY) ? BODY.find((item) => item.id === bodyId) : null;
  return exercise ? `${exercise.ar} / ${exercise.de}` : bodyId;
}

function isBuiltInWeekComplete(week) {
  return BUILTIN_DAY_KEYS.every((dayKey) => {
    const tasks = getBuiltInTasksForWeekDay(week, dayKey);
    return tasks.every((task) => isBuiltInTaskCompleted(task, week, dayKey));
  });
}

function findPerfectWeek() {
  for (let week = 1; week <= 12; week += 1) {
    if (isBuiltInWeekComplete(week)) return week;
  }
  return null;
}

function syncAchievements() {
  const current = window.st.achievements || {};
  const longest = calculateLongestStreak();

  STREAK_DEFS.forEach((definition) => {
    if (definition.threshold && longest >= definition.threshold && !current[definition.id]) {
      current[definition.id] = {
        earned: true,
        awardedAt: findStreakMilestoneDate(definition.threshold) || getTodayDateKey()
      };
    }
  });

  const perfectWeek = findPerfectWeek();
  if (perfectWeek && !current['perfect-week']) {
    current['perfect-week'] = {
      earned: true,
      awardedAt: getTodayDateKey(),
      week: perfectWeek
    };
  }

  const comebackDate = findComebackDate();
  if (comebackDate && !current.comeback) {
    current.comeback = {
      earned: true,
      awardedAt: comebackDate
    };
  }

  window.st.achievements = current;
}

function logActivityForDateKey(dateKey = getTodayDateKey(), shouldPersist = true) {
  window.st.activityLog = window.st.activityLog || {};
  const wasAlreadyActive = !!window.st.activityLog[dateKey];

  if (!wasAlreadyActive) {
    window.st.activityLog[dateKey] = true;
    syncAchievements();
  }

  updateTopBarActions();

  if (shouldPersist) {
    persistAppState();
  }

  return !wasAlreadyActive;
}

window.logActivityForDateKey = logActivityForDateKey;

function processBuiltInDailyRollovers(referenceDate = new Date()) {
  const todayKey = localDateKey(referenceDate);
  const scheduleState = window.st.scheduleState;

  if (!scheduleState.lastProcessedDateKey) {
    scheduleState.lastProcessedDateKey = todayKey;
    scheduleState.weekStartDateKey = normalizeWeekDateKey(
      scheduleState.weekStartDateKey,
      todayKey,
      scheduleState.dayIndex
    );
    window.st.activeWeek = scheduleState.currentWeek;
    return false;
  }

  let changed = false;

  while (isBeforeDateKey(scheduleState.lastProcessedDateKey, todayKey)) {
    const processedKey = scheduleState.lastProcessedDateKey;
    const nextKey = shiftDateKey(processedKey, 1);
    const hadActivity = hasActivityOnDateKey(processedKey);

    if (hadActivity) {
      scheduleState.dayIndex += 1;
      if (scheduleState.dayIndex > 6) {
        scheduleState.dayIndex = 0;
        scheduleState.currentWeek = clampWeekNumber(scheduleState.currentWeek + 1);
        scheduleState.weekStartDateKey = nextKey;
      }
    } else {
      scheduleState.weekStartDateKey = nextKey;
    }

    scheduleState.lastProcessedDateKey = nextKey;
    changed = true;
  }

  window.st.activeWeek = scheduleState.currentWeek;
  return changed;
}

function processAppDailyState() {
  const scheduleChanged = processBuiltInDailyRollovers();
  const shiftedCustomPlans = typeof PlanMgr !== 'undefined'
    && typeof PlanMgr.shiftMissedTasksForward === 'function'
    ? PlanMgr.shiftMissedTasksForward(new Date())
    : [];

  syncAchievements();

  if (scheduleChanged || (Array.isArray(shiftedCustomPlans) && shiftedCustomPlans.length > 0)) {
    persistAppState();
  }
}

function getCurrentWeekStartKey() {
  return window.st.scheduleState.weekStartDateKey;
}

function getCurrentLogicalWeek() {
  return clampWeekNumber(window.st.scheduleState.currentWeek);
}

function getRenderedWeek() {
  const preview = Number(window.st.weekPreview);
  if (!preview) return getCurrentLogicalWeek();
  return clampWeekNumber(preview);
}

function getWeekStartKeyForWeek(week) {
  const currentWeek = getCurrentLogicalWeek();
  const deltaWeeks = clampWeekNumber(week) - currentWeek;
  return shiftDateKey(getCurrentWeekStartKey(), deltaWeeks * 7);
}

function getWeekSlots(week = getRenderedWeek()) {
  const startKey = getWeekStartKeyForWeek(week);
  const todayKey = getTodayDateKey();

  return BUILTIN_DAY_KEYS.map((dayKey, index) => {
    const actualDateKey = shiftDateKey(startKey, index);
    return {
      week: clampWeekNumber(week),
      dayKey,
      logicalLabel: BUILTIN_DAY_LABELS[dayKey],
      logicalAr: BUILTIN_DAY_AR[dayKey],
      actualDateKey,
      actualWeekdayShort: actualWeekdayFromDateKey(actualDateKey, 'short'),
      actualWeekdayLong: actualWeekdayFromDateKey(actualDateKey, 'long'),
      actualMonthDay: actualMonthDayFromDateKey(actualDateKey),
      isToday: actualDateKey === todayKey,
      isPast: actualDateKey < todayKey,
      isFuture: actualDateKey > todayKey
    };
  });
}

function getCurrentFocusSlot() {
  const currentWeek = getCurrentLogicalWeek();
  const slots = getWeekSlots(currentWeek);
  const index = Math.max(0, Math.min(6, Number(window.st.scheduleState.dayIndex) || 0));
  return slots[index];
}

function getBuiltInTasksForToday() {
  const focusSlot = getCurrentFocusSlot();
  return getBuiltInTasksForWeekDay(focusSlot.week, focusSlot.dayKey);
}

window.getBuiltInTasksForToday = getBuiltInTasksForToday;
window.getCurrentFocusSlot = getCurrentFocusSlot;
window.isBuiltInTaskCompleted = isBuiltInTaskCompleted;

function b2ProgressGlobal() {
  let done = 0;
  let total = 0;

  for (let week = 1; week <= 12; week += 1) {
    getAllBuiltInB2Keys(week).forEach((slotKey) => {
      total += 1;
      if (window.st.b2Slots?.[slotKey]) {
        done += 1;
      }
    });
  }

  return { done, total, p: percentValue(done, total) };
}

window.b2ProgressGlobal = b2ProgressGlobal;

function weekFullyComplete(week) {
  return isBuiltInWeekComplete(week);
}

window.weekFullyComplete = weekFullyComplete;

function resolveBuiltInMount(targetId) {
  const candidates = [
    targetId,
    'plans-built-in-mount',
    'plans_content'
  ].filter(Boolean);

  for (const candidate of candidates) {
    const element = document.getElementById(candidate);
    if (element) return element;
  }

  return null;
}

function renderSafetyBadge(level) {
  if (level === 'ok') return `<span class="pill ok">Safe</span>`;
  if (level === 'warn') return `<span class="pill warn">Caution</span>`;
  return `<span class="pill danger">High Risk</span>`;
}

function swimImage(item) {
  return item.photo || item.img;
}

function renderSwim(targetId = 'plans-built-in-mount') {
  const container = resolveBuiltInMount(targetId);
  if (!container) return;

  const done = Object.values(window.st.swimDone || {}).filter(Boolean).length;
  container.innerHTML = `
    <div class="card glow">
      <h3 class="h3">Swimming</h3>
      <div class="meta" style="margin-top:6px">Completed drills: ${done}/${SWIM.length}</div>
    </div>
    ${SWIM.map((item) => `
      <div class="card acc glow" id="sw_${item.id}">
        <div class="acc-h" onclick="this.parentElement.classList.toggle('open')">
          <h4>${item.ar} / ${item.de} <span class="meta">(${item.en})</span></h4>
          <div class="row">
            ${item.locked ? `<span class="pill danger">Locked</span>` : ''}
            ${window.st.swimDone?.[item.id] ? `<span class="pill done">Done</span>` : ''}
          </div>
        </div>
        <div class="acc-b">
          <div class="media-grid">
            <div class="imgbox">
              <img src="${swimImage(item)}" alt="${item.en}" loading="lazy" onerror="this.onerror=null;this.src=${inlineJsString(item.img)}"/>
              <div class="cap">${item.cap}</div>
            </div>
            <div>
              <div class="row" style="margin-bottom:8px">
                ${renderSafetyBadge(item.s)}
                ${window.st.swimDone?.[item.id] ? `<span class="pill done">Done</span>` : ''}
              </div>
              <div class="meta">Pressure load: <b>${item.p}%</b></div>
              <div class="bar" style="height:6px">
                <div class="fill" style="width:${item.p}%;background:${item.p < 30 ? '#22c55e' : item.p < 60 ? '#fbbf24' : '#ef4444'}"></div>
              </div>
              <ul>${item.d.map((point) => `<li>${point}</li>`).join('')}</ul>
              <div class="row" style="margin-top:10px">
                ${item.locked ? '' : `
                  <button class="btn green" onclick="setSwim('${item.id}', true)">Mark Done</button>
                  <button class="btn" onclick="setSwim('${item.id}', false)">Reset</button>
                `}
                <a class="btn red" href="${yt(item.q)}" target="_blank" rel="noopener">Videos</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

function renderBody(targetId = 'plans-built-in-mount') {
  const container = resolveBuiltInMount(targetId);
  if (!container) return;

  const done = Object.values(window.st.bodyDone || {}).filter((value) => value > 0).length;
  const photosHtml = POSTURE_PHOTOS.map((photo, index) => `
    <div>
      <div class="posture-label">${photo.view}</div>
      <div class="annotate-wrap glow scroll-reveal" id="posture_${index}">
        <img src="${photo.src}" alt="${photo.view}" loading="lazy" />
        ${typeof renderAnnoSvg === 'function' ? renderAnnoSvg(photo) : ''}
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="card glow">
      <h3 class="h3">Body Correction</h3>
      <div class="meta" style="margin-top:6px">Sessions logged: ${done}/${BODY.length}</div>
    </div>
    <div class="card glow">
      <h3 class="h3">Posture Map</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:12px">
        ${photosHtml}
      </div>
    </div>
    ${BODY.map((item) => `
      <div class="card acc glow" id="body_${item.id}">
        <div class="acc-h" onclick="this.parentElement.classList.toggle('open')">
          <h4>${item.ar} / ${item.de} <span class="meta">(${item.en})</span></h4>
          <span class="pill ok">Logged: ${window.st.bodyDone?.[item.id] || 0}</span>
        </div>
        <div class="acc-b">
          <div class="media-grid">
            <div class="imgbox">
              <img src="${item.photo || item.img}" alt="${item.en}" loading="lazy" onerror="this.onerror=null;this.src=${inlineJsString(item.img)}"/>
              <div class="cap">Reference</div>
            </div>
            <div>
              <div class="tiny">Controlled breathing; stop if sharp pain.</div>
              <div class="row" style="margin-top:10px">
                <button class="btn green" onclick="setBody('${item.id}', 1)">+1 Session</button>
                <button class="btn" onclick="setBody('${item.id}', -1)">Undo</button>
                <button class="btn" onclick="resetBody('${item.id}')">Reset</button>
                <a class="btn blue" href="${yt(`${item.en} proper form`)}" target="_blank" rel="noopener">Video</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `).join('')}
  `;

  if (typeof setupReveal === 'function') {
    requestAnimationFrame(setupReveal);
  }
}

function renderB2(targetId = 'plans-built-in-mount') {
  const container = resolveBuiltInMount(targetId);
  if (!container) return;

  const week = getCurrentLogicalWeek();
  const chapter = getChapterForWeek(week);
  const pagePlan = splitChapterPagesAcrossWeek(week);
  const chapterComplete = weekFullyComplete(week);

  let html = `
    <div class="card glow ${chapterComplete ? 'chapter-complete' : ''}">
      <h3 class="h3">Spektrum B2 · Kapitel ${chapter.k}: ${chapter.t}</h3>
      <p class="tiny">Seiten <b>${chapter.p0}-${chapter.p1}</b>. Speaking prompts below.</p>
      <div class="row" style="margin-top:10px">
        <button class="btn" onclick="resetWeekB2(${week})">Reset chapter week (B2 only)</button>
      </div>
    </div>
  `;

  BUILTIN_DAY_KEYS.forEach((dayKey) => {
    const chunk = pagePlan[dayKey];
    if (!chunk) return;
    const slotKey = builtInB2PageKey(week, dayKey);
    const done = isB2SlotDoneForWeek(slotKey, week, dayKey);
    html += `
      <div class="card glow">
        <h3 class="h3" style="font-size:15px">${BUILTIN_DAY_LABELS[dayKey]} · ${chunk.str}</h3>
        <div class="b2-task-row ${done ? 'done' : ''}">
          <input type="checkbox" ${done ? 'checked' : ''} onchange="toggleB2Slot('${slotKey}')"/>
          <label style="flex:1">Buch: Seiten <b>${chunk.from}-${chunk.to}</b> bearbeiten.</label>
        </div>
      </div>
    `;
  });

  const mondaySpeaking = builtInB2SpeakMonKey(week);
  const thursdaySpeaking = builtInB2SpeakThuKey(week);
  html += `
    <div class="card glow">
      <h3 class="h3">Speaking · Monday</h3>
      <div class="b2-task-row ${window.st.b2Slots?.[mondaySpeaking] ? 'done' : ''}">
        <input type="checkbox" ${window.st.b2Slots?.[mondaySpeaking] ? 'checked' : ''} onchange="toggleB2Slot('${mondaySpeaking}')"/>
        <label style="flex:1">Speaking round one.</label>
      </div>
      <ul>${chapter.spMon.map((prompt) => `<li>${prompt}</li>`).join('')}</ul>
    </div>
    <div class="card glow">
      <h3 class="h3">Speaking · Thursday</h3>
      <div class="b2-task-row ${window.st.b2Slots?.[thursdaySpeaking] ? 'done' : ''}">
        <input type="checkbox" ${window.st.b2Slots?.[thursdaySpeaking] ? 'checked' : ''} onchange="toggleB2Slot('${thursdaySpeaking}')"/>
        <label style="flex:1">Speaking round two.</label>
      </div>
      <ul>${chapter.spThu.map((prompt) => `<li>${prompt}</li>`).join('')}</ul>
    </div>
  `;

  container.innerHTML = html;
}

function jumpSwim(swimId) {
  setTab('plans');
  if (typeof openMyPlansSection === 'function') {
    openMyPlansSection('swim');
  }
  setTimeout(() => {
    const element = document.getElementById(`sw_${swimId}`);
    if (element) {
      element.classList.add('open');
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 120);
}

function jumpBody(bodyId) {
  setTab('plans');
  if (typeof openMyPlansSection === 'function') {
    openMyPlansSection('body');
  }
  setTimeout(() => {
    const element = document.getElementById(`body_${bodyId}`);
    if (element) {
      element.classList.add('open');
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, 120);
}

function jumpB2Tab() {
  setTab('plans');
  if (typeof openMyPlansSection === 'function') {
    openMyPlansSection('b2');
  }
}

function getOverviewTaskPayload(task) {
  return encodeURIComponent(JSON.stringify({
    kind: task.kind,
    id: task.id,
    slotKey: task.slotKey || '',
    swimDay: task.swimDay || '',
    jumpType: task.jumpType || '',
    jumpId: task.jumpId || ''
  }));
}

function buildOverviewTaskCard(task, week, dayKey, isReadOnly) {
  const completed = isBuiltInTaskCompleted(task, week, dayKey);
  const className = `task-card ${task.kind} ${completed ? 'task-done' : ''}`;
  const title = isReadOnly
    ? 'Preview only'
    : 'Click to toggle · Shift+click to open the related plan';
  const interaction = isReadOnly
    ? ''
    : `onclick="onOverviewTask(event, ${week}, '${dayKey}', '${getOverviewTaskPayload(task)}')"`;

  return `
    <div class="${className}" ${interaction} title="${title}">
      <b>${task.kind === 'sw' ? '🏊' : task.kind === 'bd' ? '💪' : '📘'}</b>
      <span>${task.label}</span>
    </div>
  `;
}

function renderVelocityBars(week) {
  return getWeekSlots(week).map((slot) => {
    const tasks = getBuiltInTasksForWeekDay(week, slot.dayKey);
    const done = tasks.filter((task) => isBuiltInTaskCompleted(task, week, slot.dayKey)).length;
    const total = tasks.length;
    const percent = percentValue(done, total);

    return `
      <div class="bar-item">
        <div class="bar-perc">${percent}%</div>
        <div class="bar-fill" style="height:${Math.max(6, percent * 1.5)}px"></div>
        <div class="bar-label">${slot.actualWeekdayShort}</div>
      </div>
    `;
  }).join('');
}

function renderFocusTasks() {
  const focusSlot = getCurrentFocusSlot();
  const tasks = getBuiltInTasksForWeekDay(focusSlot.week, focusSlot.dayKey);
  const done = tasks.filter((task) => isBuiltInTaskCompleted(task, focusSlot.week, focusSlot.dayKey)).length;

  return `
    <div class="chart-card current-focus-card">
      <div class="chart-header">
        <div>
          <h3>Current Focus</h3>
          <p class="meta">${focusSlot.actualWeekdayLong}, ${focusSlot.actualMonthDay}</p>
        </div>
        <div class="focus-pill">Day ${builtInDayIndex(focusSlot.dayKey) + 1}</div>
      </div>
      <div class="focus-progress">
        <div class="focus-progress-fill" style="width:${percentValue(done, tasks.length)}%"></div>
      </div>
      <div class="meta" style="margin-top:10px">${done}/${tasks.length} tasks cleared today</div>
      <div class="focus-task-list">
        ${tasks.map((task) => buildOverviewTaskCard(task, focusSlot.week, focusSlot.dayKey, false)).join('')}
      </div>
    </div>
  `;
}

function renderWeekBoard(week) {
  const isPreview = week !== getCurrentLogicalWeek();
  return getWeekSlots(week).map((slot) => {
    const tasks = getBuiltInTasksForWeekDay(week, slot.dayKey);
    const allDone = tasks.length > 0 && tasks.every((task) => isBuiltInTaskCompleted(task, week, slot.dayKey));

    return `
      <div class="day-col ${allDone ? 'day-complete' : ''} ${slot.isToday && !isPreview ? 'is-current' : ''}">
        <div class="day-big-check" aria-hidden="true">✓</div>
        <div class="week-day-meta">
          <div class="day-title-line">
            <h5>${slot.actualWeekdayShort}</h5>
            <span class="day-date-chip">${slot.actualMonthDay}</span>
          </div>
          <span class="day-logical-badge">Day ${builtInDayIndex(slot.dayKey) + 1}</span>
        </div>
        ${tasks.map((task) => buildOverviewTaskCard(task, week, slot.dayKey, isPreview)).join('')}
      </div>
    `;
  }).join('');
}

function renderOverview() {
  processAppDailyState();

  const week = getRenderedWeek();
  const chapter = getChapterForWeek(week);
  const isPreview = week !== getCurrentLogicalWeek();
  const weekComplete = weekFullyComplete(week);
  const focusSlot = getCurrentFocusSlot();
  const stats = {
    currentStreak: calculateCurrentStreak(),
    longestStreak: calculateLongestStreak(),
    todayActive: hasActivityOnDateKey(getTodayDateKey())
  };
  const container = document.getElementById('overview');
  if (!container || !chapter) return;

  container.innerHTML = `
    <div class="dashboard-new-layout">
      <div class="chart-card weekly-velocity-card">
        <div class="chart-header">
          <div>
            <h3>Weekly Velocity</h3>
            <p class="meta">${isPreview ? 'Previewing a different week.' : 'The week only advances after a productive day.'}</p>
          </div>
          <div class="week-tools">
            <span class="week-badge">${isPreview ? 'Preview' : 'Week'} ${week}</span>
            <button class="icon-btn week-browser-trigger" type="button" onclick="showWeekBrowser()" title="Browse weeks" style="background: rgba(255,255,255,0.15); color: #fff; border: 1px solid rgba(255,255,255,0.3); font-weight: 900; font-size: 16px;">!</button>
          </div>
        </div>
        <div class="bar-chart weekly-velocity-chart">
          ${renderVelocityBars(week)}
        </div>
      </div>

      ${renderFocusTasks()}

      <div class="card glow overview-hero ${weekComplete ? 'chapter-complete' : ''}">
        <div class="overview-hero-head" style="justify-content: center; text-align: center; width: 100%; padding: 12px 0;">
          <h2 style="font-family: 'Syne', sans-serif; font-size: 34px; font-weight: 900; letter-spacing: 1px; color: var(--text-primary); margin: 0; line-height: 1.2;">
            ${chapter.t} ${weekComplete ? '<span style="font-size: 24px; vertical-align: middle;">✅</span>' : ''}
          </h2>
        </div>
        ${isPreview ? `<div class="preview-note">Preview mode is read-only. Press <b>!</b> and choose the current week to go back.</div>` : ''}
      </div>

      <div class="card glow overview-board" style="flex-grow: 1; display: flex; flex-direction: column;">
        <div class="overview-board-head" style="position: relative; display: flex; justify-content: flex-end; margin-bottom: 12px;">
          <button class="icon-btn" onclick="alert('${isPreview ? 'Preview mode: Read-only' : 'Tip: Hold SHIFT and click any task to jump to its full plan'}')" style="background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 50%; width: 34px; height: 34px; font-size: 18px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.2s;" title="Show Rule">💡</button>
        </div>
        <div class="week-schedule-wrapper" style="flex-grow: 1; overflow-x: auto; overflow-y: hidden;">
          <div class="week-grid" style="height: 100%; min-height: 380px;">
            ${renderWeekBoard(week)}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderHeader() {
  const greetingEl = document.getElementById('userGreeting');
  const dateEl = document.getElementById('currentDate');

  if (greetingEl) {
    greetingEl.textContent = 'Welcome back, Abdalrahman! 🌿';
  }

  if (dateEl) {
    dateEl.textContent = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
  }

  updateTopBarActions();
}

function updateTopBarActions() {
  const streakBtn = document.getElementById('streakTrigger');
  const streakCount = document.getElementById('streakMiniCount');
  const todayActive = hasActivityOnDateKey(getTodayDateKey());
  const currentStreak = calculateCurrentStreak();

  if (streakBtn) {
    streakBtn.classList.toggle('active', todayActive);
    streakBtn.classList.toggle('muted', !todayActive);
  }

  if (streakCount) {
    streakCount.textContent = String(currentStreak);
  }
}

function updateKPI() {
  syncAchievements();
  renderHeader();

  if (document.getElementById('overview')?.classList.contains('active')) {
    renderOverview();
  }

  if (document.querySelector('.streak-modal')) {
    showStreakCenter();
  }
}

window.updateKPI = updateKPI;

function rerenderPlansIfActive() {
  const plansPanel = document.getElementById('plans');
  if (!plansPanel || !plansPanel.classList.contains('active')) return;
  if (typeof renderPlansPanel === 'function') {
    renderPlansPanel(globalThis.__lifeOsPlansView || 'overview');
  }
}

function afterStateMutation() {
  syncAchievements();
  persistAppState();
  renderHeader();
  if (document.getElementById('overview')?.classList.contains('active')) {
    renderOverview();
  }
  rerenderPlansIfActive();
  if (document.querySelector('.streak-modal')) {
    showStreakCenter();
  }
}

window.refreshAfterMutation = afterStateMutation;

function setTab(tabId) {
  document.querySelectorAll('.nav-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.tab === tabId);
  });

  document.querySelectorAll('.panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });

  if (tabId === 'overview') renderOverview();
  if (tabId === 'plans' && typeof renderPlansPanel === 'function') {
    renderPlansPanel(globalThis.__lifeOsPlansView || 'overview');
  }
}

function renderWeeklySchedule() {
  if (typeof renderPlansPanel === 'function') {
    renderPlansPanel(globalThis.__lifeOsPlansView || 'overview');
  }
}

window.renderWeeklySchedule = renderWeeklySchedule;

window.onOverviewTask = function onOverviewTask(event, week, dayKey, payloadEncoded) {
  const payload = JSON.parse(decodeURIComponent(payloadEncoded));
  const isPreview = getRenderedWeek() !== getCurrentLogicalWeek();
  if (isPreview) return;

  if (event && event.shiftKey) {
    if (payload.jumpType === 'swim' && payload.jumpId) jumpSwim(payload.jumpId);
    if (payload.jumpType === 'body' && payload.jumpId) jumpBody(payload.jumpId);
    if (payload.kind === 'b2p' || payload.kind === 'b2s') jumpB2Tab();
    return;
  }

  const targetWeek = clampWeekNumber(week);
  const todayKey = getTodayDateKey();
  const task = {
    kind: payload.kind,
    id: payload.id,
    slotKey: payload.slotKey || payload.id,
    swimDay: payload.swimDay || dayKey
  };

  const wasDone = isBuiltInTaskCompleted(task, targetWeek, dayKey);

  if (task.kind === 'sw') {
    const key = `w${targetWeek}_${task.swimDay}`;
    window.st.swimSess[key] = !window.st.swimSess?.[key];
  } else if (task.kind === 'bd') {
    const key = builtInBodyDayKey(targetWeek, dayKey, task.id);
    window.st.bodyDayLog[key] = !window.st.bodyDayLog?.[key];
  } else if (task.kind === 'b2p' || task.kind === 'b2s') {
    window.st.b2Slots[task.slotKey] = !window.st.b2Slots?.[task.slotKey];
  }

  const isDoneNow = isBuiltInTaskCompleted(task, targetWeek, dayKey);
  if (!wasDone && isDoneNow) {
    logActivityForDateKey(todayKey, false);
  }

  afterStateMutation();
};

function setSwim(id, value) {
  window.st.swimDone[id] = !!value;
  if (value) {
    logActivityForDateKey(getTodayDateKey(), false);
  }
  afterStateMutation();
}

function setBody(id, delta) {
  const current = window.st.bodyDone?.[id] || 0;
  window.st.bodyDone[id] = Math.max(0, current + delta);
  if (delta > 0) {
    logActivityForDateKey(getTodayDateKey(), false);
  }
  afterStateMutation();
}

function resetBody(id) {
  window.st.bodyDone[id] = 0;
  afterStateMutation();
}

function toggleB2Slot(slotKey) {
  window.st.b2Slots[slotKey] = !window.st.b2Slots?.[slotKey];
  if (window.st.b2Slots[slotKey]) {
    logActivityForDateKey(getTodayDateKey(), false);
  }
  afterStateMutation();
}

function resetWeekB2(week) {
  getAllBuiltInB2Keys(clampWeekNumber(week)).forEach((slotKey) => {
    delete window.st.b2Slots[slotKey];
  });
  afterStateMutation();
}

function changeWeek(delta) {
  const nextWeek = clampWeekNumber(getRenderedWeek() + delta);
  window.st.weekPreview = nextWeek === getCurrentLogicalWeek() ? null : nextWeek;
  persistAppState();
  renderOverview();
}

function calculateStats() {
  const currentWeek = getCurrentLogicalWeek();
  const focusSlot = getCurrentFocusSlot();
  const focusTasks = getBuiltInTasksForWeekDay(currentWeek, focusSlot.dayKey);
  const builtInDone = BUILTIN_DAY_KEYS.reduce((sum, dayKey) => {
    return sum + getBuiltInTasksForWeekDay(currentWeek, dayKey)
      .filter((task) => isBuiltInTaskCompleted(task, currentWeek, dayKey))
      .length;
  }, 0);
  const builtInTotal = BUILTIN_DAY_KEYS.reduce((sum, dayKey) => {
    return sum + getBuiltInTasksForWeekDay(currentWeek, dayKey).length;
  }, 0);

  return {
    totalTasks: builtInTotal,
    pendingToday: focusTasks.filter((task) => !isBuiltInTaskCompleted(task, currentWeek, focusSlot.dayKey)).length,
    efficiency: percentValue(builtInDone, builtInTotal)
  };
}

window.calculateStats = calculateStats;

function getAchievementProgress(definition) {
  const longest = calculateLongestStreak();
  if (definition.threshold) {
    return `${Math.min(longest, definition.threshold)}/${definition.threshold} days`;
  }
  if (definition.id === 'perfect-week') {
    const perfectWeek = findPerfectWeek();
    return perfectWeek ? `Week ${perfectWeek} complete` : 'No full week yet';
  }
  if (definition.id === 'comeback') {
    return findComebackDate() ? 'Earned' : 'Need one return after a 3 day gap';
  }
  return '';
}

function renderActivityCalendar() {
  const todayKey = getTodayDateKey();
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const cells = [];
  const today = parseLocalDateKey(todayKey);

  for (let index = 27; index >= 0; index -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - index);
    const dateKey = localDateKey(date);
    const active = hasActivityOnDateKey(dateKey);
    cells.push(`
      <div class="cal-cell ${active ? 'active' : ''} ${dateKey === todayKey ? 'today' : ''}" title="${dateKey}">
        <span class="day-num">${date.getDate()}</span>
        ${active ? '<span class="fire-dot">🔥</span>' : ''}
      </div>
    `);
  }

  return `
    <div class="calendar-grid-main">
      ${labels.map((label) => `<div class="weekday-label">${label}</div>`).join('')}
      ${cells.join('')}
    </div>
  `;
}

function showStreakCenter() {
  syncAchievements();
  const container = document.getElementById('modal-container');
  if (!container) return;

  const currentStreak = calculateCurrentStreak();
  const longestStreak = calculateLongestStreak();
  const activeDays = getSortedActivityKeys().length;
  const achievementsHtml = STREAK_DEFS.map((definition) => {
    const earned = !!window.st.achievements?.[definition.id];
    return `
      <div class="achievement-card ${earned ? 'earned' : 'locked'}">
        <div class="achievement-icon">${definition.icon}</div>
        <div class="achievement-copy">
          <h4>${definition.title}</h4>
          <p>${definition.subtitle}</p>
          <span>${earned ? `Unlocked ${window.st.achievements[definition.id].awardedAt}` : getAchievementProgress(definition)}</span>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal modal-wide streak-modal">
      <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:16px">
        <div>
          <h3 style="margin:0">🔥 Streak Center</h3>
          <p class="meta" style="margin-top:8px">Daily momentum, calendar, and rewards in one place.</p>
        </div>
        <button class="btn" onclick="closeModal()">Close</button>
      </div>

      <div class="streak-hero glass-card">
        <span class="streak-fire-big">🔥</span>
        <div class="streak-count-hero">${currentStreak}</div>
        <div class="streak-label-hero">DAY STREAK</div>
      </div>

      <div class="streak-stats-grid">
        <div class="streak-stat-card">
          <strong>${longestStreak}</strong>
          <span>Longest streak</span>
        </div>
        <div class="streak-stat-card">
          <strong>${activeDays}</strong>
          <span>Active days</span>
        </div>
        <div class="streak-stat-card">
          <strong>${findPerfectWeek() || '-'}</strong>
          <span>Perfect week</span>
        </div>
      </div>

      <div class="streak-calendar-card glass-card">
        <div class="calendar-header">
          <h3>Last 28 Days</h3>
          <p class="text-muted">Lights up when you complete at least one task locally that day.</p>
        </div>
        ${renderActivityCalendar()}
      </div>

      <div class="glass-card achievements-panel">
        <div class="calendar-header">
          <h3>Achievements</h3>
          <p class="text-muted">A wider Duolingo-style reward track for your momentum.</p>
        </div>
        <div class="achievements-grid">
          ${achievementsHtml}
        </div>
      </div>
    </div>
  `;
}

window.showStreakCenter = showStreakCenter;
window.renderStreak = showStreakCenter;

function setWeekPreview(week) {
  const normalized = clampWeekNumber(week);
  window.st.weekPreview = normalized === getCurrentLogicalWeek() ? null : normalized;
  persistAppState();
  closeModal();
  renderOverview();
}

function clearWeekPreview() {
  window.st.weekPreview = null;
  persistAppState();
  closeModal();
  renderOverview();
}

function showWeekBrowser() {
  const container = document.getElementById('modal-container');
  if (!container) return;

  const currentWeek = getCurrentLogicalWeek();
  const renderedWeek = getRenderedWeek();
  const weekCards = Array.from({ length: 12 }, (_, index) => {
    const week = index + 1;
    const completed = weekFullyComplete(week);
    const isCurrent = week === currentWeek;
    const isPreview = week === renderedWeek && renderedWeek !== currentWeek;
    const isFuture = week > currentWeek;

    return `
      <button
        type="button"
        class="week-browser-card ${completed ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${isFuture ? 'future' : ''}"
        onclick="setWeekPreview(${week})"
      >
        <strong>Week ${week}</strong>
        <span>${completed ? 'Completed' : isCurrent ? 'Current' : isFuture ? 'Upcoming' : 'View'}</span>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal week-browser-modal">
      <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:16px">
        <div>
          <h3 style="margin:0">! Week Browser</h3>
          <p class="meta" style="margin-top:8px">Preview any built-in week without changing the real progress.</p>
        </div>
        <button class="btn" onclick="closeModal()">Close</button>
      </div>
      <div class="week-browser-grid">
        ${weekCards}
      </div>
      ${window.st.weekPreview ? `
        <div class="row" style="justify-content:flex-end;margin-top:16px">
          <button class="btn" onclick="clearWeekPreview()">Back to current week</button>
        </div>
      ` : ''}
    </div>
  `;
}

window.showWeekBrowser = showWeekBrowser;
window.setWeekPreview = setWeekPreview;
window.clearWeekPreview = clearWeekPreview;

function setTimerMode(mode) {
  clearInterval(timerInterval);
  focusRunning = false;
  const startButton = document.getElementById('startTimer');
  if (startButton) startButton.textContent = '▶';

  window.st.focusPrefs = window.st.focusPrefs || {};
  window.st.focusPrefs.lastMode = mode;

  if (mode === 'stopwatch') {
    isStopwatch = true;
    stopwatchSeconds = 0;
  } else if (mode === 'break') {
    isStopwatch = false;
    focusSeconds = TIMER_MODES.break;
  } else if (mode === 'custom') {
    isStopwatch = false;
    focusSeconds = Math.max(1, Number(window.st.focusPrefs.customMinutes) || 45) * 60;
  } else {
    isStopwatch = false;
    focusSeconds = TIMER_MODES.focus;
    mode = 'focus';
  }

  window.st.focusPrefs.mode = mode;
  initialFocusSeconds = focusSeconds; // Set reference for color scaling
  
  // Clean reset: stop any active interval and refresh
  if (timerInterval) clearInterval(timerInterval);
  focusRunning = false;
  const startBtn = document.getElementById('startTimer');
  if (startBtn) startBtn.textContent = '▶';
  
  persistAppState();
  updateFocusDisplay();
  updateFocusModeButtons();
}

function applyCustomTime() {
  const input = document.getElementById('customMin');
  const minutes = Math.max(1, Number(input?.value) || 0);
  if (!minutes) return;

  window.st.focusPrefs = window.st.focusPrefs || {};
  window.st.focusPrefs.customMinutes = minutes;
  setTimerMode('custom');
}

function updateFocusDisplay() {
  const display = document.getElementById('timerDisplay');
  const label = document.getElementById('timerLabel');
  const stateChip = document.getElementById('timerStateChip');
  const ring = document.getElementById('timerRing');
  
  const mode = window.st.focusPrefs?.mode || 'focus';
  const seconds = isStopwatch ? stopwatchSeconds : focusSeconds;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (display) {
    display.textContent = `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  }

  // Update Progress Ring
  if (ring) {
    const total = isStopwatch ? 60 : (initialFocusSeconds || 1500);
    const perc = isStopwatch ? (seconds % 60) / 60 : (seconds / total);
    const offset = 276.46 * (1 - perc);
    ring.style.strokeDashoffset = offset;
    
    // Dynamic Colors (iPhone Battery Style)
    const widget = document.getElementById('focusWidget');
    if (isStopwatch) {
      ring.style.stroke = '#94a3b8'; // Cool slate/blue for stopwatch
      ring.classList.remove('timer-warning');
      if (widget) widget.classList.remove('low-time-reveal');
    } else if (mode === 'break') {
      ring.style.stroke = '#22c55e'; // Always green for break
      ring.classList.remove('timer-warning');
      if (widget) widget.classList.remove('low-time-reveal');
    } else {
      if (perc > 0.5) {
        ring.style.stroke = '#22c55e'; // Green
        ring.classList.remove('timer-warning');
        if (widget) widget.classList.remove('low-time-reveal');
      } else if (perc > 0.2) {
        ring.style.stroke = '#fbbf24'; // Yellow/Amber
        ring.classList.remove('timer-warning');
        if (widget) widget.classList.remove('low-time-reveal');
      } else {
        ring.style.stroke = '#ef4444'; // Red
        ring.classList.add('timer-warning'); // Start pulsing
        if (widget) widget.classList.add('low-time-reveal'); // Force reveal ghost
      }
    }
  }

  const labelText = mode === 'custom'
    ? `Custom ${window.st.focusPrefs?.customMinutes || 45}m`
    : mode === 'break'
      ? 'Break Session'
      : mode === 'stopwatch'
        ? 'Stopwatch'
        : 'Focus Session';

  if (label) label.textContent = labelText;
  if (stateChip) stateChip.textContent = mode === 'custom' ? 'Custom' : mode === 'break' ? 'Break' : mode === 'stopwatch' ? 'Watch' : 'Focus';

  const widget = document.getElementById('focusWidget');
  const sidebar = document.querySelector('.sidebar');
  if (widget && sidebar && typeof focusRunning !== 'undefined') {
    // Sync initial seconds if not set
    if (!initialFocusSeconds || initialFocusSeconds === 0) initialFocusSeconds = focusSeconds;
    
    // Always minimal mode when sidebar is collapsed (floating)
    if (sidebar.classList.contains('collapsed')) {
      widget.classList.add('minimal-mode');
    } else {
      widget.classList.remove('minimal-mode');
    }
  }
}

function updateFocusModeButtons() {
  const mode = window.st.focusPrefs?.mode || 'focus';
  document.querySelectorAll('.focus-mode-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.timerMode === mode);
  });

  const input = document.getElementById('customMin');
  if (input && !input.value) {
    input.value = window.st.focusPrefs?.customMinutes || 45;
  }
}

function initializeFocusTimer() {
  window.st.focusPrefs = window.st.focusPrefs || {};
  window.st.focusPrefs.mode = window.st.focusPrefs.mode || 'focus';
  window.st.focusPrefs.customMinutes = Math.max(1, Number(window.st.focusPrefs.customMinutes) || 45);

  document.querySelectorAll('.focus-mode-btn').forEach((button) => {
    button.onclick = () => setTimerMode(button.dataset.timerMode);
  });

  const chip = document.getElementById('timerStateChip');
  if (chip) {
    chip.onclick = () => {
      const modes = ['focus', 'break', 'stopwatch'];
      const current = window.st.focusPrefs?.mode || 'focus';
      const next = modes[(modes.indexOf(current) + 1) % modes.length];
      setTimerMode(next);
    };
  }

  const display = document.getElementById('timerDisplay');
  if (display) {
    display.onclick = (e) => {
      e.stopPropagation();
      if (alarmActive) {
        window.stopAlarm();
        return;
      }
      if (focusRunning) {
        window.toggleTimer();
      } else {
        openTimerEdit();
      }
      updateFocusDisplay();
    };
  }

  const startButton = document.getElementById('startTimer');
  const resetButton = document.getElementById('resetTimer');

  window.toggleTimer = () => {
    focusRunning = !focusRunning;
    if (startButton) startButton.textContent = focusRunning ? '⏸' : '▶';

    if (focusRunning) {
      timerInterval = setInterval(() => {
        if (isStopwatch) {
          stopwatchSeconds += 1;
        } else if (focusSeconds > 0) {
          focusSeconds -= 1;
        } else {
          clearInterval(timerInterval);
          focusRunning = false;
          if (startButton) startButton.textContent = '▶';
          
          // Trigger Persistent Alarm
          alarmActive = true;
          alarmAudio.play();
          const widget = document.getElementById('focusWidget');
          if (widget) widget.classList.add('alarm-active');
        }
        updateFocusDisplay();
      }, 1000);
    } else {
      clearInterval(timerInterval);
    }
  };

  if (startButton) {
    startButton.onclick = window.toggleTimer;
  }

  if (resetButton) {
    resetButton.onclick = () => {
      clearInterval(timerInterval);
      focusRunning = false;
      if (startButton) startButton.textContent = '▶';

      const mode = window.st.focusPrefs?.mode || 'focus';
      if (mode === 'stopwatch') {
        stopwatchSeconds = 0;
      } else if (mode === 'break') {
        focusSeconds = TIMER_MODES.break;
      } else if (mode === 'custom') {
        focusSeconds = Math.max(1, Number(window.st.focusPrefs?.customMinutes) || 45) * 60;
      } else {
        focusSeconds = TIMER_MODES.focus;
      }

      updateFocusDisplay();
    };
  }

  setTimerMode(window.st.focusPrefs.mode || 'focus');
}

function playDoneSound() {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(660, audioContext.currentTime + 0.2);
    gainNode.gain.setValueAtTime(0.25, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.8);
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.8);
  } catch (error) {
    console.warn('Audio feedback failed', error);
  }
}

window.setTimerMode = setTimerMode;
window.applyCustomTime = applyCustomTime;

function resetAllProgress() {
  if (!confirm('Reset all progress, streaks, logical days, achievements, and focus preferences?')) return;

  localStorage.clear();
  const freshState = syncSharedState(extendAppState(createBaseAppState()));
  freshState.activityLog = {};
  freshState.achievements = {};
  freshState.weekPreview = null;
  freshState.focusPrefs = { mode: 'focus', customMinutes: 45, lastMode: 'focus' };
  freshState.scheduleState = {
    currentWeek: 1,
    dayIndex: 0,
    lastProcessedDateKey: getTodayDateKey(),
    weekStartDateKey: getTodayDateKey()
  };
  freshState.activeWeek = 1;
  persistAppState();
  location.reload();
}

window.resetAllProgress = resetAllProgress;
window.resetAllAppData = resetAllProgress;

window.renderHeader = renderHeader;
window.renderOverview = renderOverview;
window.renderSwim = renderSwim;
window.renderBody = renderBody;
window.renderB2 = renderB2;
window.setSwim = setSwim;
window.setBody = setBody;
window.resetBody = resetBody;
window.toggleB2Slot = toggleB2Slot;
window.resetWeekB2 = resetWeekB2;
window.changeWeek = changeWeek;
window.jumpSwim = jumpSwim;
window.jumpBody = jumpBody;
window.jumpB2Tab = jumpB2Tab;
window.setTab = setTab;

document.addEventListener('DOMContentLoaded', () => {
  processAppDailyState();
  renderHeader();
  renderOverview();
  initializeFocusTimer();

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.onclick = () => setTab(item.dataset.tab);
  });

  // Sidebar Toggle & Floating Timer Logic
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebar = document.querySelector('.sidebar');
  const focusWidget = document.getElementById('focusWidget');
  const sidebarFocusTimer = document.querySelector('.sidebar-focus-timer');
  let isDragging = false, startX, startY, initialX, initialY;

  if (sidebarToggle && sidebar && focusWidget && sidebarFocusTimer) {
    sidebarToggle.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      document.querySelector('.app-shell').classList.toggle('sidebar-collapsed');
      
      if (sidebar.classList.contains('collapsed')) {
        // Switch to floating widget
        focusWidget.classList.remove('mini');
        focusWidget.classList.add('floating-widget');
        document.body.appendChild(focusWidget);
        
        // Set default floating position
        focusWidget.style.top = '100px';
        focusWidget.style.left = (window.innerWidth - 360) + 'px';
      } else {
        // Return to sidebar
        focusWidget.classList.remove('floating-widget');
        focusWidget.classList.add('mini');
        focusWidget.style.position = '';
        focusWidget.style.top = '';
        focusWidget.style.left = '';
        focusWidget.style.transform = '';
        sidebarFocusTimer.appendChild(focusWidget);
      }
      updateFocusDisplay(); // Ensure minimal mode/transparency applies immediately
    });

    // Drag logic for floating widget
    focusWidget.addEventListener('mousedown', (e) => {
      if (!focusWidget.classList.contains('floating-widget') || alarmActive) return;
      
      // Ignore if clicking interactive elements inside the widget
      const targetTag = e.target.tagName.toLowerCase();
      if (targetTag === 'button' || targetTag === 'input' || e.target.closest('button')) return;

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      initialX = focusWidget.offsetLeft;
      initialY = focusWidget.offsetTop;
      
      focusWidget.style.animation = 'none';
      focusWidget.style.transition = 'none';
      document.body.classList.add('dragging');
    });

    // Toggle timer on click if in minimal mode
    let lastClickX = 0;
    let lastClickY = 0;

    focusWidget.addEventListener('mousedown', (e) => {
      lastClickX = e.clientX;
      lastClickY = e.clientY;
    });

    // The click logic is now handled directly by timerDisplay.onclick
    // for better reliability in floating mode.
    focusWidget.addEventListener('click', (e) => {
      if (alarmActive) {
        window.stopAlarm();
        return;
      }
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      
      // Use translate3d for smoother movement
      requestAnimationFrame(() => {
        focusWidget.style.left = `${initialX + dx}px`;
        focusWidget.style.top = `${initialY + dy}px`;
      });
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        focusWidget.style.transition = '';
        document.body.classList.remove('dragging');
      }
    });
  }
});
