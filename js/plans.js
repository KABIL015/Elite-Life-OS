const MY_PLANS_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: '📋' },
  { id: 'swim', label: 'Swimming', icon: '🏊' },
  { id: 'body', label: 'Body', icon: '💪' },
  { id: 'b2', label: 'German B2', icon: '🇩🇪' },
  { id: 'custom', label: 'Custom Plans', icon: '🧩' }
];

function getBuiltInPlanSummaries() {
  const swimUnlocked = typeof SWIM !== 'undefined' && Array.isArray(SWIM)
    ? SWIM.filter(item => !item.locked)
    : [];
  const swimDone = swimUnlocked.filter(item => (typeof st !== 'undefined' ? st?.swimDone?.[item.id] : false)).length;
  const bodyTotal = typeof BODY !== 'undefined' && Array.isArray(BODY) ? BODY.length : 0;
  const bodyDone = bodyTotal
    ? BODY.filter(item => ((typeof st !== 'undefined' ? st?.bodyDone?.[item.id] : 0) || 0) > 0).length
    : 0;
  const b2 = typeof b2ProgressGlobal === 'function'
    ? b2ProgressGlobal()
    : { done: 0, total: 0, p: 0 };

  return [
    {
      id: 'swim',
      icon: '🏊',
      nameAr: 'السباحة',
      name: 'Swimming',
      color: '#60a5fa',
      done: swimDone,
      total: swimUnlocked.length,
      percent: typeof p === 'function' ? p(swimDone, swimUnlocked.length) : 0
    },
    {
      id: 'body',
      icon: '💪',
      nameAr: 'الجسم',
      name: 'Body',
      color: '#22c55e',
      done: bodyDone,
      total: bodyTotal,
      percent: typeof p === 'function' ? p(bodyDone, bodyTotal) : 0
    },
    {
      id: 'b2',
      icon: '🇩🇪',
      nameAr: 'الألماني B2',
      name: 'German B2',
      color: '#a78bfa',
      done: b2.done || 0,
      total: b2.total || 0,
      percent: b2.p || 0
    }
  ];
}

function getPlansDashboardStats() {
  const customOverall = PlanMgr.getOverallProgress();
  const builtins = getBuiltInPlanSummaries();
  const builtInDone = builtins.reduce((sum, item) => sum + item.done, 0);
  const builtInTotal = builtins.reduce((sum, item) => sum + item.total, 0);
  const total = customOverall.total + builtInTotal;
  const done = customOverall.done + builtInDone;
  const percent = typeof p === 'function' ? p(done, total) : 0;

  return {
    total,
    done,
    percent,
    planCount: customOverall.planCount + builtins.length,
    builtins,
    customOverall
  };
}

function renderBuiltInPlanCards() {
  return getBuiltInPlanSummaries().map(plan => `
    <button class="plan-card glow builtin-plan-card" type="button" onclick="openMyPlansSection('${plan.id}')" style="--plan-color: ${plan.color}">
      <div class="plan-icon">${plan.icon}</div>
      <div class="plan-info">
        <h4>${plan.nameAr}</h4>
        <div class="plan-meta">${plan.name}</div>
      </div>
      <div class="plan-progress">
        <div class="plan-percent">${plan.percent}%</div>
        <div class="plan-bar"><div class="plan-fill" style="width:${plan.percent}%;background:${plan.color}"></div></div>
        <div class="plan-count">${plan.done}/${plan.total}</div>
      </div>
    </button>
  `).join('');
}

function renderCustomPlansContent() {
  const categories = PlanMgr.getCategories();
  const plans = PlanMgr.getPlans();
  const activePlans = Object.values(plans).filter(plan => plan.active);

  const categoriesHtml = categories.map(cat => {
    const catPlans = Object.values(plans).filter(p => p.category === cat.id && p.active);
    if (catPlans.length === 0) return '';

    const plansHtml = catPlans.map(plan => {
      const progress = PlanMgr.getProgress(plan.id);
      return `
        <div class="plan-card glow" onclick="openPlan('${plan.id}')" style="--plan-color: ${plan.color}">
          <div class="plan-icon">${plan.icon}</div>
          <div class="plan-info">
            <h4>${plan.nameAr}</h4>
            <div class="plan-meta">${plan.name}</div>
          </div>
          <div class="plan-progress">
            <div class="plan-percent">${progress.percent}%</div>
            <div class="plan-bar"><div class="plan-fill" style="width:${progress.percent}%;background:${plan.color}"></div></div>
            <div class="plan-count">${progress.done}/${progress.total}</div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="category-section">
        <div class="category-header">
          <span class="category-icon">${cat.icon}</span>
          <h3>${cat.name}</h3>
        </div>
        <div class="plans-grid">${plansHtml}</div>
      </div>
    `;
  }).join('');

  const emptyState = activePlans.length === 0 ? `
    <div class="card glow my-plans-empty">
      <h3>الخطط المخصصة</h3>
      <p class="meta" style="margin-top:10px">
        هنا تضيف أي خطة جديدة غير السباحة والجسم والألماني.
      </p>
    </div>
  ` : '';

  const addPlanBtn = `
    <div class="category-section">
      <div class="category-header">
        <span class="category-icon">➕</span>
        <h3>إضافة خطة مخصصة</h3>
      </div>
      <button class="btn add-plan-btn" onclick="showAddPlanModal()">+ إنشاء خطة جديدة</button>
    </div>
  `;

  return { categoriesHtml, emptyState, addPlanBtn };
}

function renderMyPlansTabs(activeView) {
  return `
    <div class="my-plans-tabs">
      ${MY_PLANS_SECTIONS.map(section => `
        <button
          class="my-plans-tab ${section.id === activeView ? 'active' : ''}"
          type="button"
          onclick="openMyPlansSection('${section.id}')"
        >
          <span>${section.icon}</span>
          <span>${section.label}</span>
        </button>
      `).join('')}
    </div>
  `;
}

function renderPlansPanel(view = globalThis.__lifeOsPlansView || 'overview') {
  globalThis.__lifeOsPlansView = view;

  const container = document.getElementById('plans');
  if (!container) return;

  const stats = getPlansDashboardStats();
  const customContent = renderCustomPlansContent();
  let bodyHtml = '';

  if (view === 'overview') {
    bodyHtml = `
      <div class="category-section">
        <div class="category-header">
          <span class="category-icon">✨</span>
          <h3>الخطط الأساسية</h3>
        </div>
        <div class="plans-grid builtin-plans-grid">${renderBuiltInPlanCards()}</div>
      </div>
      ${customContent.emptyState}
      ${customContent.categoriesHtml}
      ${customContent.addPlanBtn}
    `;
  } else if (view === 'custom') {
    bodyHtml = `
      ${customContent.emptyState}
      ${customContent.categoriesHtml}
      ${customContent.addPlanBtn}
    `;
  } else {
    const labels = {
      swim: 'Swimming',
      body: 'Body',
      b2: 'German B2'
    };
    bodyHtml = `
      <div class="card glow my-plans-built-in-shell">
        <div class="row" style="justify-content:space-between;align-items:flex-start">
          <div>
            <h3 class="h3" style="margin-bottom:6px">${labels[view] || 'My Plan'}</h3>
            <div class="meta">الخطة الأساسية أصبحت داخل My Plans بدل ما تكون في الشريط الرئيسي.</div>
          </div>
          <button class="btn" type="button" onclick="openMyPlansSection('overview')">رجوع للنظرة العامة</button>
        </div>
      </div>
      <div id="plans-built-in-mount"></div>
    `;
  }

  container.innerHTML = `
    <div class="card glow overall-progress">
      <h3>My Plans</h3>
      <div class="overall-stats">
        <div class="stat">
          <div class="stat-value">${stats.percent}%</div>
          <div class="stat-label">التقدم الكلي</div>
        </div>
        <div class="stat">
          <div class="stat-value">${stats.done}</div>
          <div class="stat-label">مهمة منجزة</div>
        </div>
        <div class="stat">
          <div class="stat-value">${stats.planCount}</div>
          <div class="stat-label">إجمالي الخطط</div>
        </div>
      </div>
      <p class="meta" style="margin-top:16px">
        كل الخطط الأساسية والمخصصة بقت متجمعة هنا في مكان واحد.
      </p>
    </div>
    ${renderMyPlansTabs(view)}
    ${bodyHtml}
  `;

  if (view === 'swim' && typeof renderSwim === 'function') {
    renderSwim('plans-built-in-mount');
  }
  if (view === 'body' && typeof renderBody === 'function') {
    renderBody('plans-built-in-mount');
  }
  if (view === 'b2' && typeof renderB2 === 'function') {
    renderB2('plans-built-in-mount');
  }
}

function openMyPlansSection(view) {
  renderPlansPanel(view);
}

function refreshPlansPanelIfVisible(preferredView = globalThis.__lifeOsPlansView || 'overview') {
  const plansPanel = document.getElementById('plans');
  if (!plansPanel || !plansPanel.classList.contains('active')) {
    return;
  }
  renderPlansPanel(preferredView);
}

function goBackFromPlanDetail() {
  renderPlansPanel(globalThis.__lifeOsPlansViewBeforePlanDetail || 'custom');
}

function openPlan(planId) {
  const plan = PlanMgr.getPlan(planId);
  if (!plan) return;
  globalThis.__lifeOsPlansViewBeforePlanDetail = globalThis.__lifeOsPlansView || 'custom';

  const progress = PlanMgr.getProgress(planId);
  
  let daysHtml = Object.entries(plan.schedule).map(([dayKey, day]) => {
    const dayNum = parseInt(dayKey);
    const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const tasksHtml = day.tasks.map(task => `
      <div class="task ${task.type} ${task.done ? 'task-done' : ''}" 
           onclick="PlanMgr.toggleTask('${plan.id}', '${dayKey}', '${task.id}'); openPlan('${plan.id}');">
        <b>${task.done ? '✓' : '○'}</b>
        ${task.title}
        ${task.link ? `<a href="${task.link}" target="_blank" onclick="event.stopPropagation()">🎬</a>` : ''}
      </div>
    `).join('');

    return `
      <div class="day-column">
        <h5>${dayNames[dayNum]}</h5>
        ${tasksHtml}
        <button class="btn add-task-btn" onclick="showAddTaskModal('${plan.id}', '${dayKey}')">+ مهمة</button>
      </div>
    `;
  }).join('');

  document.getElementById('plans').innerHTML = `
    <div class="card glow">
      <div class="row" style="margin-bottom:12px">
        <button class="btn" onclick="goBackFromPlanDetail()">← رجوع</button>
        <div style="flex:1"></div>
        <button class="btn blue" onclick="showAddTaskModal('${plan.id}', 'today')">+ إضافة مهمة</button>
        <button class="btn red" onclick="deletePlan('${plan.id}')">حذف الخطة</button>
      </div>
      <h3>${plan.icon} ${plan.nameAr}</h3>
      <p class="meta">${plan.name} - ${progress.done}/${progress.total} مهمة (${progress.percent}%)</p>
    </div>
    <div class="days-grid">${daysHtml}</div>
  `;
}

function showAddPlanModal() {
  const categories = PlanMgr.getCategories();
  const catsHtml = categories.map(cat => 
    `<option value="${cat.id}">${cat.icon} ${cat.name}</option>`
  ).join('');

  const icons = ['📚', '💪', '🏊', '🧠', '💼', '🎯', '✍️', '🎨', '🎵', '🏃', '🥗', '😴', '💻', '🌱'];

  document.getElementById('modal-container').innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal">
      <h3>إنشاء خطة جديدة</h3>
      <div class="form-group">
        <label>اسم الخطة (عربي)</label>
        <input type="text" id="new-plan-name-ar" placeholder="مثال: تعلم الإسبانية">
      </div>
      <div class="form-group">
        <label>اسم الخطة (إنجليزي)</label>
        <input type="text" id="new-plan-name-en" placeholder="Example: Learn Spanish">
      </div>
      <div class="form-group">
        <label>التصنيف</label>
        <select id="new-plan-category">${catsHtml}</select>
      </div>
      <div class="form-group">
        <label>الأيقونة</label>
        <div class="icon-picker">
          ${icons.map(icon => `<span class="icon-option" data-icon="${icon}">${icon}</span>`).join('')}
        </div>
      </div>
      <div class="row" style="margin-top:16px">
        <button class="btn" onclick="closeModal()">إلغاء</button>
        <button class="btn green" onclick="createNewPlan()">إنشاء</button>
      </div>
    </div>
  `;

  document.querySelectorAll('.icon-option').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('.icon-option').forEach(e => e.classList.remove('selected'));
      el.classList.add('selected');
    });
  });
}

function createNewPlan() {
  const nameAr = document.getElementById('new-plan-name-ar').value.trim();
  const nameEn = document.getElementById('new-plan-name-en').value.trim();
  const category = document.getElementById('new-plan-category').value;
  const selectedIcon = document.querySelector('.icon-option.selected');
  const icon = selectedIcon ? selectedIcon.dataset.icon : '📌';

  if (!nameAr) {
    alert('اكتب اسم الخطة');
    return;
  }

  PlanMgr.createPlan({
    nameAr,
    name: nameEn || nameAr,
    category,
    icon,
    type: 'custom'
  });

  closeModal();
  renderPlansPanel();
  if (typeof updateKPI === 'function') updateKPI();
}

function showAddTaskModal(planId, dayKey) {
  const today = new Date().getDay().toString();
  const actualDay = dayKey === 'today' ? today : dayKey;

  document.getElementById('modal-container').innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal">
      <h3>إضافة مهمة</h3>
      <div class="form-group">
        <label>عنوان المهمة</label>
        <input type="text" id="new-task-title" placeholder="مثال: قراءة 10 صفحات">
      </div>
      <div class="form-group">
        <label>رابط (اختياري)</label>
        <input type="text" id="new-task-link" placeholder="رابط فيديو أو مقال">
      </div>
      <div class="form-group">
        <label>ملاحظات</label>
        <textarea id="new-task-desc" placeholder="أي ملاحظات..."></textarea>
      </div>
      <div class="row" style="margin-top:16px">
        <button class="btn" onclick="closeModal()">إلغاء</button>
        <button class="btn green" onclick="addTaskToPlan('${planId}', '${actualDay}')">إضافة</button>
      </div>
    </div>
  `;
}

function addTaskToPlan(planId, dayKey) {
  const title = document.getElementById('new-task-title').value.trim();
  const link = document.getElementById('new-task-link').value.trim();
  const desc = document.getElementById('new-task-desc').value.trim();

  if (!title) {
    alert('اكتب عنوان المهمة');
    return;
  }

  PlanMgr.addTask(planId, dayKey, {
    title,
    link: link || null,
    description: desc || ''
  });

  closeModal();
  openPlan(planId);
  if (typeof updateKPI === 'function') updateKPI();
}

function deletePlan(planId) {
  if (!confirm('هل تريد حذف هذه الخطة؟')) return;
  PlanMgr.deletePlan(planId);
  renderPlansPanel();
  if (typeof updateKPI === 'function') updateKPI();
}

function closeModal() {
  document.getElementById('modal-container').innerHTML = '';
}

window.renderPlansPanel = renderPlansPanel;
window.openMyPlansSection = openMyPlansSection;
window.refreshPlansPanelIfVisible = refreshPlansPanelIfVisible;
window.goBackFromPlanDetail = goBackFromPlanDetail;
window.openPlan = openPlan;
window.showAddPlanModal = showAddPlanModal;
window.createNewPlan = createNewPlan;
window.showAddTaskModal = showAddTaskModal;
window.addTaskToPlan = addTaskToPlan;
window.deletePlan = deletePlan;
window.closeModal = closeModal;
