const DAY_NAMES = {
  0: 'الأحد',
  1: 'الاثنين',
  2: 'الثلاثاء',
  3: 'الأربعاء',
  4: 'الخميس',
  5: 'الجمعة',
  6: 'السبت'
};

// Helpers removed: dayKeys and dayLabel (conflict with data.js)


const DAY_NAMES_SHORT = {
  0: 'أحد',
  1: 'اثن',
  2: 'ثلا',
  3: 'أرب',
  4: 'خمي',
  5: 'جمع',
  6: 'سبت'
};

const PLAN_TYPES = {
  SWIM: 'swim',
  BODY: 'body',
  B2: 'b2',
  CUSTOM: 'custom'
};

const TASK_TYPES = {
  SW: 'sw',
  BD: 'bd',
  B2: 'b2',
  B2P: 'b2p',
  B2S: 'b2s',
  RS: 'rs'
};

const DEFAULT_PLANS = {
  swim: {
    id: 'swim',
    name: 'Swimming',
    nameAr: 'السباحة',
    type: PLAN_TYPES.SWIM,
    icon: '🏊',
    color: '#60a5fa',
    colorGlow: '#60a5fa59',
    days: {}
  },
  body: {
    id: 'body',
    name: 'Body Correction',
    nameAr: 'تصحيح الجسم',
    type: PLAN_TYPES.BODY,
    icon: '💪',
    color: '#22c55e',
    colorGlow: '#4ade8059',
    days: {}
  },
  b2: {
    id: 'b2',
    name: 'German B2',
    nameAr: 'الألمانية B2',
    type: PLAN_TYPES.B2,
    icon: '📚',
    color: '#a78bfa',
    colorGlow: '#a78bfa59',
    days: {}
  }
};

function createDefaultPlan(planId, tasksByDay) {
  const plan = { ...DEFAULT_PLANS[planId] };
  
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const dayKey = `d${d.getFullYear()}-W${getWeekNumber(d)}-${d.getDay()}`;
    
    plan.days[dayKey] = {
      tasks: (tasksByDay[d.getDay()] || []).map((task, idx) => ({
        id: `${dayKey}-${planId}-${idx}`,
        title: task.title || task,
        type: task.type || TASK_TYPES.SW,
        done: false,
        completedAt: null,
        link: task.link || null,
        video: task.video || null,
        description: task.description || null
      })),
      skipped: false
    };
  }
  
  return plan;
}

function getWeekNumber(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function formatDate(date) {
  return date.toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function timeAgo(timestamp) {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  if (hours < 24) return `منذ ${hours} ساعة`;
  if (days < 7) return `منذ ${days} يوم`;
  return formatDate(new Date(timestamp));
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function throttle(func, limit) {
  let inThrottle;
  return function executedFunction(...args) {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

globalThis.ls = globalThis.ls || {
  get: (key, fallback) => {
    try {
      const val = localStorage.getItem(key);
      return val ? JSON.parse(val) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('LocalStorage save failed', e);
    }
  }
};

Object.assign(globalThis, {
  // ls is already assigned above
  DAY_NAMES,
  DAY_NAMES_SHORT,
  PLAN_TYPES,
  TASK_TYPES,
  DEFAULT_PLANS,
  createDefaultPlan,
  getWeekNumber,
  formatDate,
  timeAgo,
  debounce,
  throttle
});
