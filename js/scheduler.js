class SmartScheduler {
  constructor() {
    this.plans = {};
    this.weekStartsOn = 0; // 0 = Sunday
  }

  init(plans) {
    this.plans = plans;
    this.cleanupMissedDays();
  }

  getCurrentWeek() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysToStart = (dayOfWeek - this.weekStartsOn + 7) % 7;
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - daysToStart);
    weekStart.setHours(0, 0, 0, 0);
    return weekStart;
  }

  getDaysInWeek(weekStart) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      days.push(d);
    }
    return days;
  }

  getDayKey(date) {
    return `d${date.getFullYear()}-W${this.getWeekNumber(date)}-${date.getDay()}`;
  }

  getWeekNumber(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  cleanupMissedDays() {
    const now = new Date();
    const currentWeekStart = this.getCurrentWeek();
    
    Object.entries(this.plans).forEach(([planId, plan]) => {
      Object.keys(plan.days).forEach(dayKey => {
        const dayDate = this.parseDayKey(dayKey);
        if (dayDate && dayDate < currentWeekStart) {
          const missedTasks = plan.days[dayKey].tasks.filter(t => !t.done);
          if (missedTasks.length > 0) {
            this.promoteMissedTasks(plan, dayKey, missedTasks);
          }
        }
      });
    });
  }

  parseDayKey(dayKey) {
    // dYYYY-Www-d where d is day of week
    const parts = dayKey.match(/d(\d+)-W(\d+)-(\d+)/);
    if (!parts) return null;
    
    const weekNum = parseInt(parts[2]);
    const dayOfWeek = parseInt(parts[3]);
    const year = new Date().getFullYear();
    
    const jan4 = new Date(year, 0, 4);
    const weekStart = new Date(jan4);
    weekStart.setDate(jan4.getDate() - jan4.getDay() + (weekNum - 1) * 7);
    weekStart.setDate(weekStart.getDate() + dayOfWeek);
    
    return weekStart;
  }

  promoteMissedTasks(plan, fromDayKey, missedTasks) {
    const fromDay = plan.days[fromDayKey];
    if (!fromDay) return;

    const remainingTasks = fromDay.tasks.filter(t => t.done);
    fromDay.tasks = remainingTasks;
    fromDay.skipped = true;
    fromDay.skippedAt = Date.now();

    const today = new Date();
    const todayKey = this.getDayKey(today);
    
    if (!plan.days[todayKey]) {
      plan.days[todayKey] = { tasks: [], skipped: false };
    }
    
    missedTasks.forEach(task => {
      task.promotedFrom = fromDayKey;
      task.promotedAt = Date.now();
      plan.days[todayKey].tasks.push(task);
    });
  }

  scheduleMissed(missedCount, fromDayKey) {
    const result = { promoted: [], remaining: [] };
    
    Object.values(this.plans).forEach(plan => {
      const missedTasks = plan.days[fromDayKey]?.tasks.filter(t => !t.done) || [];
      
      missedTasks.forEach(task => {
        if (missedCount > 0) {
          result.promoted.push({ ...task, planId: Object.keys(this.plans).find(k => this.plans[k] === plan) });
          missedCount--;
        } else {
          result.remaining.push(task);
        }
      });
    });
    
    return result;
  }

  getMissedTasks(planId) {
    const plan = this.plans[planId];
    if (!plan) return [];
    
    const currentWeekStart = this.getCurrentWeek();
    const missed = [];
    
    Object.entries(plan.days).forEach(([dayKey, day]) => {
      const dayDate = this.parseDayKey(dayKey);
      if (dayDate && dayDate < currentWeekStart) {
        day.tasks.filter(t => !t.done).forEach(task => {
          missed.push({ ...task, dayKey, dayDate });
        });
      }
    });
    
    return missed;
  }

  getScheduleStats(planId) {
    const plan = this.plans[planId];
    if (!plan) return null;
    
    let total = 0, done = 0, missed = 0;
    const weekStart = this.getCurrentWeek();
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 7);
    
    Object.entries(plan.days).forEach(([dayKey, day]) => {
      const dayDate = this.parseDayKey(dayKey);
      if (dayDate && dayDate >= weekStart && dayDate < weekEnd) {
        day.tasks.forEach(task => {
          total++;
          if (task.done) done++;
        });
      }
    });
    
    const currentWeekDay = new Date().getDay();
    const remainingDays = 7 - currentWeekDay;
    
    return {
      total,
      done,
      remaining: total - done,
      missed,
      completionRate: total > 0 ? Math.round((done / total) * 100) : 0,
      remainingDays,
      weekStart,
      weekEnd
    };
  }

  rebuildSchedule(planId, tasksByType) {
    const plan = this.plans[planId];
    if (!plan) return;
    
    const weekStart = this.getCurrentWeek();
    const days = this.getDaysInWeek(weekStart);
    
    days.forEach((date, idx) => {
      const dayKey = this.getDayKey(date);
      if (!plan.days[dayKey]) {
        plan.days[dayKey] = { tasks: [], skipped: false };
      }
      
      plan.days[dayKey].tasks = [];
      const schedule = tasksByType[idx] || [];
      schedule.forEach(taskType => {
        plan.days[dayKey].tasks.push({
          id: `${dayKey}-${taskType}-${Date.now()}`,
          title: taskType,
          type: taskType,
          done: false,
          completedAt: null
        });
      });
    });
  }

  shouldNotify(planId) {
    const plan = this.plans[planId];
    if (!plan) return false;
    
    const today = new Date();
    const todayKey = this.getDayKey(today);
    const todayTasks = plan.days[todayKey]?.tasks || [];
    
    const undone = todayTasks.filter(t => !t.done);
    if (undone.length === 0) return null;
    
    return {
      count: undone.length,
      message: `لديك ${undone.length} مهام غير منجزة اليوم`,
      tasks: undone.map(t => t.title)
    };
  }
}

const Scheduler = new SmartScheduler();