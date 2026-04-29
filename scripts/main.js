// Schedule-based UX enhancements (Lightweight, no framework)
document.addEventListener('DOMContentLoaded', () => {
  // Initialize UI references
  const grid = document.getElementById('schedule-grid');
  const endDayBtn = document.getElementById('endDay');
  const autoToggle = document.getElementById('autoToggle');
  const statusEl = document.getElementById('schedule-status');

  // State: simple 7-day plan starting from Saturday
  let currentIndex = 0;
  let autoAdvance = true;
  const daysData = [
    { name: 'السبت',  tasks: [ { id: 's1', label: 'مذاكرة: الرياضيات 30', done: false }, { id: 's2', label: 'تمارين سباحة: 20 دقيقة', done: false } ] },
    { name: 'الأحد',  tasks: [ { id: 'su1', label: 'قراءة: خطة أسبوع', done: false } ] },
    { name: 'الإثنين', tasks: [ { id: 'mo1', label: 'تمارين قلب/تنفّس: 15 دقيقة', done: false } ] },
    { name: 'الثلاثاء', tasks: [ { id: 'tu1', label: 'تمارين ظهر وكتف', done: false } ] },
    { name: 'الأربعاء', tasks: [ { id: 'we1', label: 'تمارين توازن', done: false } ] },
    { name: 'الخميس', tasks: [ { id: 'th1', label: 'مراجعة: German B2', done: false } ] },
    { name: 'الجمعة', tasks: [ { id: 'fr1', label: 'اختبار ذاتي: 5 أسئلة', done: false } ] }
  ];

  function render() {
    grid.innerHTML = '';
    for (let i = 0; i < daysData.length; i++) {
      const day = daysData[i];
      const dayDiv = document.createElement('div');
      dayDiv.className = 'day';
      dayDiv.style.minWidth = '240px';
      dayDiv.innerHTML = `<h5>${day.name}</h5>`;
      day.tasks.forEach(t => {
        const tEl = document.createElement('div');
        tEl.className = 'task' + (t.done ? ' task-done' : '');
        tEl.textContent = t.label;
        tEl.onclick = () => { t.done = !t.done; render(); updateStatus(); };
        dayDiv.appendChild(tEl);
      });
      // fade current day slightly for clarity
      if (i === currentIndex) dayDiv.style.opacity = '1';
      grid.appendChild(dayDiv);
    }
  }

  function advanceDay() {
    // Move unfinished tasks of current day to the next day
    const curr = daysData[currentIndex];
    const undone = curr.tasks.filter(t => !t.done);
    if (undone.length > 0) {
      const nextIndex = Math.min(currentIndex + 1, daysData.length - 1);
      daysData[nextIndex].tasks.push(...undone.map(t => Object.assign({}, t)));
      curr.tasks = curr.tasks.filter(t => t.done);
    }
    // move to next day if possible
    if (currentIndex < daysData.length - 1) currentIndex++;
    render();
    updateStatus();
  }

  function updateStatus() {
    const cur = daysData[currentIndex];
    const total = cur.tasks.length;
    const done = cur.tasks.filter(t => t.done).length;
    statusEl.textContent = `اليوم الحالي: ${cur.name} — المهام: ${done}/${total}`;
  }

  endDayBtn.addEventListener('click', () => {
    advanceDay();
  });
  autoToggle.addEventListener('click', () => {
    autoAdvance = !autoAdvance;
    autoToggle.textContent = `Auto-Advance: ${autoAdvance ? 'On' : 'Off'}`;
  });

  // Initialize
  autoToggle.textContent = `Auto-Advance: On`;
  render();
  updateStatus();
});
