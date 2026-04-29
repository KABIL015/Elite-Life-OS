class LifeOSApp {
  constructor() {
    this.currentTab = 'overview';
    this.plans = {};
    this.userPrefs = {};
    this.isOnline = navigator.onLine;
    
    this.init();
  }

  async init() {
    await Storage.init();
    this.plans = await Storage.getAllPlans();
    this.userPrefs = await Storage.getPrefs();
    
    this.setupEventListeners();
    this.registerServiceWorker();
    this.applyTheme();
    this.loadTab(this.getUrlParam('tab') || 'overview');
    // Ensure Settings panel is rendered on startup
    if (typeof renderSettings === 'function') renderSettings();
    
    window.addEventListener('online', () => this.onOnline());
    window.addEventListener('offline', () => this.onOffline());
  }

  setupEventListeners() {
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
    });

    document.getElementById('resetAll')?.addEventListener('click', () => this.resetAll());
    document.getElementById('cloudSyncBtn')?.addEventListener('click', () => this.showSyncModal());
    document.getElementById('syncNowBtn')?.addEventListener('click', () => this.syncNow());

    document.addEventListener('click', (e) => {
      const task = e.target.closest('.task:not(.rs)');
      if (task) this.toggleTask(task);
    });
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then(reg => {
        console.log('SW registered:', reg.scope);
      });
    }
  }

  applyTheme() {
    const theme = this.userPrefs.theme || 'dark';
    document.documentElement.setAttribute('data-theme', theme);
  }

  switchTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    
    document.querySelector(`.tab[data-tab="${tab}"]`)?.classList.add('active');
    document.getElementById(tab)?.classList.add('active');
    
    history.replaceState(null, '', `?tab=${tab}`);
    this.updateKPIs();
  }

  loadTab(tab) {
    this.switchTab(tab);
  }

  getUrlParam(param) {
    return new URLSearchParams(window.location.search).get(param);
  }

  toggleTask(taskEl) {
    const planId = taskEl.dataset.plan;
    const taskId = taskEl.dataset.task;
    const dayKey = taskEl.dataset.day;
    
    const plan = this.plans[planId];
    if (!plan) return;
    
    const task = plan.days[dayKey]?.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    task.done = !task.done;
    task.completedAt = task.done ? Date.now() : null;
    
    taskEl.classList.toggle('task-done', task.done);
    
    Storage.savePlan(plan);
    this.updateKPIs();
    this.checkDayComplete(planId, dayKey);
  }

  checkDayComplete(planId, dayKey) {
    const plan = this.plans[planId];
    const day = plan.days[dayKey];
    const allDone = day.tasks.every(t => t.done);
    
    const dayEl = document.querySelector(`.day[data-plan="${planId}"][data-day="${dayKey}"]`);
    if (dayEl) {
      dayEl.classList.toggle('day-complete', allDone);
    }
  }

  updateKPIs() {
    let swimDone = 0, swimTotal = 0;
    let bodyDone = 0, bodyTotal = 0;
    let b2Done = 0, b2Total = 0;
    
    Object.values(this.plans).forEach(plan => {
      Object.values(plan.days).forEach(day => {
        day.tasks.forEach(task => {
          const type = task.type || 'sw';
          if (type === 'sw') { swimDone += task.done ? 1 : 0; swimTotal++; }
          else if (type === 'bd') { bodyDone += task.done ? 1 : 0; bodyTotal++; }
          else { b2Done += task.done ? 1 : 0; b2Total++; }
        });
      });
    });
    
    this.updateKPI('kSwim', 'bSwim', swimDone, swimTotal);
    this.updateKPI('kBody', 'bBody', bodyDone, bodyTotal);
    this.updateKPI('kB2', 'bB2', b2Done, b2Total);
  }

  updateKPI(labelId, barId, done, total) {
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    document.getElementById(labelId).textContent = `${pct}%`;
    const bar = document.getElementById(barId);
    if (bar) bar.style.width = `${pct}%`;
  }

  async resetAll() {
    if (!confirm('هل تريد مسح كل التقدم؟')) return;
    
    Object.keys(this.plans).forEach(planId => {
      this.plans[planId].lastReset = Date.now();
      Object.values(this.plans[planId].days).forEach(day => {
        day.tasks.forEach(task => {
          task.done = false;
          task.completedAt = null;
        });
      });
      Storage.savePlan(this.plans[planId]);
    });
    
    this.updateKPIs();
    this.renderAllPlans();
    
    if (this.userPrefs.syncCode) {
      Sync.pushState(this.plans);
    }
  }

  showSyncModal() {
    const code = prompt(' أدخل Sync Code للمزامنة السحابية:');
    if (code) {
      this.userPrefs.syncCode = code;
      Storage.savePrefs(this.userPrefs);
      Sync.init(code);
    }
  }

  async syncNow() {
    const btn = document.getElementById('syncNowBtn');
    btn.disabled = true;
    btn.textContent = 'جاري المزامنة...';
    
    try {
      await Sync.pushState(this.plans);
      btn.textContent = 'تم!';
    } catch (err) {
      btn.textContent = 'فشل';
    }
    
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = 'Sync Now';
    }, 2000);
  }

  onOnline() {
    this.isOnline = true;
    document.getElementById('cloudStatus').textContent = 'Cloud: متصل';
    document.getElementById('cloudHint').textContent = 'الاتصال بالإنترنت متا��';
  }

  onOffline() {
    this.isOnline = false;
    document.getElementById('cloudStatus').textContent = 'Cloud: غير متصل';
    document.getElementById('cloudHint').textContent = 'البيانات محفوظة محلياً';
  }

  renderAllPlans() {
    Object.entries(this.plans).forEach(([planId, plan]) => {
      this.renderPlan(planId, plan);
    });
  }

  renderPlan(planId, plan) {
    const container = document.getElementById(`${planId}-container`);
    if (!container) return;
    // Re-render logic
  }
}

const app = new LifeOSApp();
