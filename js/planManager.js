class PlanManager {
  static STORAGE_KEY = 'lifeos_plans_v2';
  static CATEGORIES_KEY = 'lifeos_categories';
  static SCHEDULER_KEY = 'lifeos_plan_scheduler_v1';
  static BUILTIN_PLAN_IDS = ['swim', 'body', 'b2'];

  static defaultCategories = [
    { id: 'self-improve', name: 'تحسين نفسي', icon: '🧠', color: '#a78bfa' },
    { id: 'health', name: 'صحة ولياقة', icon: '💪', color: '#22c55e' },
    { id: 'study', name: 'دراسة', icon: '📚', color: '#60a5fa' },
    { id: 'work', name: 'عمل', icon: '💼', color: '#f59e0b' },
    { id: 'habits', name: 'عادات', icon: '✨', color: '#fbbf24' },
    { id: 'other', name: 'أخرى', icon: '📌', color: '#71717a' }
  ];

  static defaultPlans = {};

  static isBuiltInPlan(planOrId) {
    const planId = typeof planOrId === 'string' ? planOrId : planOrId?.id;
    return this.BUILTIN_PLAN_IDS.includes(planId);
  }

  static sanitizePlans(plans) {
    const cleaned = {};
    Object.entries(plans || {}).forEach(([planId, plan]) => {
      if (!plan || typeof plan !== 'object' || this.isBuiltInPlan(planId)) return;
      cleaned[planId] = plan;
    });
    return cleaned;
  }

  static getCategories() {
    let cats = ls.get(this.CATEGORIES_KEY, null);
    if (!cats) {
      cats = this.defaultCategories;
      ls.set(this.CATEGORIES_KEY, cats);
    }
    return cats;
  }

  static getPlans() {
    let plans = ls.get(this.STORAGE_KEY, null);
    if (!plans) {
      plans = { ...this.defaultPlans };
    }

    let changed = !ls.get(this.STORAGE_KEY, null);
    this.BUILTIN_PLAN_IDS.forEach(planId => {
      if (plans[planId]) {
        delete plans[planId];
        changed = true;
      }
    });
    Object.values(plans).forEach(plan => {
      if (!plan || typeof plan !== 'object') return;

      const defaults = this.defaultWeeklySchedule();
      const currentSchedule = plan.schedule && typeof plan.schedule === 'object'
        ? plan.schedule
        : {};

      Object.entries(currentSchedule).forEach(([dayKey, day]) => {
        const baseDay = defaults[dayKey] || { name: '', tasks: [], active: true };
        defaults[dayKey] = {
          ...baseDay,
          ...(day || {}),
          tasks: Array.isArray(day?.tasks) ? day.tasks : baseDay.tasks
        };
      });

      const missingDayKeys = Object.keys(this.defaultWeeklySchedule()).some(dayKey => !(dayKey in currentSchedule));
      if (!plan.schedule || missingDayKeys) {
        plan.schedule = defaults;
        changed = true;
      }

      if (!Array.isArray(plan.tasks)) {
        plan.tasks = [];
        changed = true;
      }

      if (typeof plan.active === 'undefined') {
        plan.active = true;
        changed = true;
      }
    });

    if (changed) {
      ls.set(this.STORAGE_KEY, plans);
    }

    return plans;
  }

  static savePlans(plans) {
    ls.set(this.STORAGE_KEY, this.sanitizePlans(plans));
  }

  static getPlan(planId) {
    const plans = this.getPlans();
    return plans[planId];
  }

  static createPlan(planData) {
    const plans = this.getPlans();
    const id = planData.id || `plan_${Date.now()}`;
    
    const newPlan = {
      id,
      name: planData.name || 'خطة جديدة',
      nameAr: planData.nameAr || planData.name || 'خطة جديدة',
      category: planData.category || 'other',
      icon: planData.icon || '📌',
      color: planData.color || '#f59e0b',
      colorGlow: planData.colorGlow || '#f59e0b59',
      type: planData.type || 'custom',
      active: true,
      tasks: planData.tasks || [],
      schedule: planData.schedule || this.defaultWeeklySchedule(),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    plans[id] = newPlan;
    this.savePlans(plans);
    return newPlan;
  }

  static defaultWeeklySchedule() {
    return {
      0: { name: 'الأحد', tasks: [], active: true },
      1: { name: 'الاثنين', tasks: [], active: true },
      2: { name: 'الثلاثاء', tasks: [], active: true },
      3: { name: 'الأربعاء', tasks: [], active: true },
      4: { name: 'الخميس', tasks: [], active: true },
      5: { name: 'الجمعة', tasks: [], active: true },
      6: { name: 'السبت', tasks: [], active: true }
    };
  }

  static getSchedulerState() {
    return ls.get(this.SCHEDULER_KEY, {});
  }

  static saveSchedulerState(state) {
    ls.set(this.SCHEDULER_KEY, state);
  }

  static formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  static parseDateKey(value) {
    if (!value || typeof value !== 'string') return null;
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    parsed.setHours(0, 0, 0, 0);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  static ensureScheduleDay(plan, dayKey) {
    const names = {
      0: 'الأحد',
      1: 'الاثنين',
      2: 'الثلاثاء',
      3: 'الأربعاء',
      4: 'الخميس',
      5: 'الجمعة',
      6: 'السبت'
    };

    if (!plan.schedule || typeof plan.schedule !== 'object') {
      plan.schedule = this.defaultWeeklySchedule();
    }

    if (!plan.schedule[dayKey]) {
      plan.schedule[dayKey] = { name: names[dayKey] || '', tasks: [], active: true };
    }

    if (!Array.isArray(plan.schedule[dayKey].tasks)) {
      plan.schedule[dayKey].tasks = [];
    }

    return plan.schedule[dayKey];
  }

  static getGlobalActivityLog() {
    return (typeof window !== 'undefined' && window.st && typeof window.st.activityLog === 'object')
      ? window.st.activityLog
      : {};
  }

  static hadActivityOnDateKey(dateKey) {
    return !!this.getGlobalActivityLog()[dateKey];
  }

  static shiftMissedTasksForward(referenceDate = new Date()) {
    const today = new Date(referenceDate);
    today.setHours(0, 0, 0, 0);

    const schedulerState = this.getSchedulerState();
    const todayKey = this.formatDateKey(today);
    const lastProcessedDate = this.parseDateKey(schedulerState.lastProcessedDate);

    if (!lastProcessedDate) {
      this.saveSchedulerState({
        lastProcessedDate: todayKey,
        lastShiftSummary: [],
        lastShiftedAt: Date.now()
      });
      return [];
    }

    const diffDays = Math.floor((today - lastProcessedDate) / 86400000);
    if (diffDays <= 0) {
      return Array.isArray(schedulerState.lastShiftSummary) ? schedulerState.lastShiftSummary : [];
    }

    const plans = this.getPlans();
    const summary = [];
    let changed = false;
    let fromDate = new Date(lastProcessedDate);

    for (let step = 0; step < diffDays; step++) {
      const toDate = new Date(fromDate);
      toDate.setDate(fromDate.getDate() + 1);
      const fromDateKey = this.formatDateKey(fromDate);
      const hadActivity = this.hadActivityOnDateKey(fromDateKey);

      const fromDayKey = String(fromDate.getDay());
      const toDayKey = String(toDate.getDay());

      if (!hadActivity) {
        Object.values(plans).forEach(plan => {
          if (!plan?.active) return;

          const fromDay = this.ensureScheduleDay(plan, fromDayKey);
          const toDay = this.ensureScheduleDay(plan, toDayKey);
          const unfinished = fromDay.tasks.filter(task => !task.done);

          if (!unfinished.length) return;

          fromDay.tasks = fromDay.tasks.filter(task => task.done);

          const movedTasks = unfinished.map(task => ({
            ...task,
            carriedForward: true,
            carriedFromDate: fromDateKey,
            carriedToDate: this.formatDateKey(toDate),
            carryCount: (task.carryCount || 0) + 1,
            lastCarriedAt: Date.now()
          }));

          toDay.tasks = [...movedTasks, ...toDay.tasks];
          plan.updatedAt = Date.now();
          changed = true;

          summary.push({
            planId: plan.id,
            planName: plan.nameAr || plan.name || plan.id,
            count: movedTasks.length,
            fromDay: fromDay.name || fromDayKey,
            toDay: toDay.name || toDayKey,
            fromDate: fromDateKey,
            toDate: this.formatDateKey(toDate)
          });
        });
      }

      fromDate = toDate;
    }

    if (changed) {
      this.savePlans(plans);
    }

    this.saveSchedulerState({
      lastProcessedDate: todayKey,
      lastShiftSummary: summary,
      lastShiftedAt: Date.now()
    });

    return summary;
  }

  static getPendingMissedTasksCount(referenceDate = new Date()) {
    const today = new Date(referenceDate);
    today.setHours(0, 0, 0, 0);

    const schedulerState = this.getSchedulerState();
    const lastProcessedDate = this.parseDateKey(schedulerState.lastProcessedDate);

    if (!lastProcessedDate) return 0;

    const diffDays = Math.floor((today - lastProcessedDate) / 86400000);
    if (diffDays <= 0) return 0;

    const plans = this.getPlans();
    let totalUnfinished = 0;
    let fromDate = new Date(lastProcessedDate);

    for (let step = 0; step < diffDays; step++) {
      const fromDateKey = this.formatDateKey(fromDate);
      if (this.hadActivityOnDateKey(fromDateKey)) {
        fromDate.setDate(fromDate.getDate() + 1);
        continue;
      }

      const fromDayKey = String(fromDate.getDay());
      Object.values(plans).forEach(plan => {
        if (!plan?.active) return;
        const fromDay = plan.schedule && plan.schedule[fromDayKey];
        if (fromDay && Array.isArray(fromDay.tasks)) {
          totalUnfinished += fromDay.tasks.filter(task => !task.done).length;
        }
      });
      fromDate.setDate(fromDate.getDate() + 1);
    }

    return totalUnfinished;
  }

  static updatePlan(planId, updates) {
    const plans = this.getPlans();
    if (plans[planId]) {
      plans[planId] = { ...plans[planId], ...updates, updatedAt: Date.now() };
      this.savePlans(plans);
      return plans[planId];
    }
    return null;
  }

  static deletePlan(planId) {
    const plans = this.getPlans();
    if (plans[planId]) {
      delete plans[planId];
      this.savePlans(plans);
      return true;
    }
    return false;
  }

  static getPlansByCategory(categoryId) {
    const plans = this.getPlans();
    return Object.values(plans).filter(p => p.category === categoryId && p.active);
  }

  static getPlansByType(type) {
    const plans = this.getPlans();
    return Object.values(plans).filter(p => p.type === type && p.active);
  }

  static addTask(planId, dayKey, taskData) {
    const plans = this.getPlans();
    const plan = plans[planId];
    if (!plan) return null;

    if (!plan.schedule[dayKey]) {
      plan.schedule[dayKey] = { tasks: [], active: true };
    }

    const task = {
      id: `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      title: taskData.title,
      titleEn: taskData.titleEn || '',
      type: taskData.type || 'default',
      done: false,
      completedAt: null,
      link: taskData.link || null,
      video: taskData.video || null,
      description: taskData.description || '',
      createdAt: Date.now()
    };

    plan.schedule[dayKey].tasks.push(task);
    plan.updatedAt = Date.now();
    this.savePlans(plans);
    return task;
  }

  static toggleTask(planId, dayKey, taskId) {
    const plans = this.getPlans();
    const plan = plans[planId];
    if (!plan || !plan.schedule[dayKey]) return null;

    const task = plan.schedule[dayKey].tasks.find(t => t.id === taskId);
    if (task) {
      task.done = !task.done;
      task.completedAt = task.done ? Date.now() : null;
      plan.updatedAt = Date.now();
      this.savePlans(plans);

      if (task.done && typeof window !== 'undefined' && typeof window.logActivityForDateKey === 'function') {
        window.logActivityForDateKey(
          typeof window.getTodayDateKey === 'function' ? window.getTodayDateKey() : this.formatDateKey(new Date())
        );
      }

      if (typeof window !== 'undefined' && typeof window.updateKPI === 'function') {
        window.updateKPI();
      }
    }
    return task;
  }

  static getProgress(planId) {
    const plan = this.getPlan(planId);
    if (!plan) return { done: 0, total: 0, percent: 0 };

    let done = 0, total = 0;
    Object.values(plan.schedule).forEach(day => {
      day.tasks.forEach(task => {
        total++;
        if (task.done) done++;
      });
    });

    return {
      done,
      total,
      percent: total > 0 ? Math.round((done / total) * 100) : 0
    };
  }

  static getOverallProgress() {
    const plans = this.getPlans();
    let totalDone = 0, totalTasks = 0;

    Object.values(plans).forEach(plan => {
      if (plan.active) {
        Object.values(plan.schedule).forEach(day => {
          day.tasks.forEach(task => {
            totalTasks++;
            if (task.done) totalDone++;
          });
        });
      }
    });

    return {
      done: totalDone,
      total: totalTasks,
      percent: totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0,
      planCount: Object.values(plans).filter(p => p.active).length
    };
  }

  static exportAll() {
    return {
      version: 2,
      exportedAt: Date.now(),
      plans: this.getPlans(),
      categories: this.getCategories(),
      state: typeof st !== 'undefined' ? st : null,
      scheduler: this.getSchedulerState()
    };
  }

  static importAll(data) {
    if (data.plans) {
      ls.set(this.STORAGE_KEY, data.plans);
    }
    if (data.categories) {
      ls.set(this.CATEGORIES_KEY, data.categories);
    }
    if (data.state && typeof st !== 'undefined') {
      st = data.state;
      ls.set(LS_KEY, st);
    }
    if (data.scheduler) {
      this.saveSchedulerState(data.scheduler);
    }
  }
}

const PlanMgr = PlanManager;
