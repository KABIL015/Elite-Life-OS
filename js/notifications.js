class NotificationManager {
  static STORAGE_KEY = 'lifeos_notifications';
  static CHANNEL_TELEGRAM = 'telegram';
  static CHANNEL_PUSH = 'push';
  static CHANNEL_BROWSER = 'browser';

  static defaults = {
    enabled: true,
    channels: ['telegram'],
    dailyReminderTime: '08:00',
    weeklySummaryDay: 6,
    weeklySummaryTime: '20:00',
    types: {
      dailyReminder: true,
      weeklySummary: true,
      taskReminder: true,
      goalReminder: true,
      streakAlert: true
    }
  };

  static getConfig() {
    let config = ls.get(this.STORAGE_KEY, null);
    if (!config) {
      config = { ...this.defaults };
      ls.set(this.STORAGE_KEY, config);
    }
    return config;
  }

  static saveConfig(config) {
    ls.set(this.STORAGE_KEY, config);
  }

  static async init() {
    const config = this.getConfig();
    
    if (config.enabled && config.channels.includes(this.CHANNEL_PUSH)) {
      await this.requestPushPermission();
    }
  }

  static async requestPushPermission() {
    if (!('Notification' in window)) {
      console.log('Notifications not supported');
      return false;
    }

    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  static async sendDailyReminder() {
    const config = this.getConfig();
    if (!config.enabled || !config.types.dailyReminder) return;

    const plans = PlanMgr.getPlans();
    let tasksByType = { swim: [], body: [], b2: [], other: [] };
    let allTasks = [];

    if (typeof window.getBuiltInTasksForToday === 'function' && typeof window.st !== 'undefined') {
      const focusSlot = typeof window.getCurrentFocusSlot === 'function' ? window.getCurrentFocusSlot() : null;
      const builtInTasks = window.getBuiltInTasksForToday()
        .filter(task => !window.isBuiltInTaskCompleted(task, focusSlot?.week, focusSlot?.dayKey));

      builtInTasks.forEach(task => {
        const normalized = {
          title: task.label,
          planName: task.kind === 'sw' ? 'السباحة' : task.kind === 'bd' ? 'الجسم' : 'الألمانية B2',
          planIcon: task.kind === 'sw' ? '🏊' : task.kind === 'bd' ? '💪' : '🇩🇪'
        };
        allTasks.push(normalized);

        if (task.kind === 'sw') {
          tasksByType.swim.push(normalized);
        } else if (task.kind === 'bd') {
          tasksByType.body.push(normalized);
        } else if (task.kind === 'b2p' || task.kind === 'b2s') {
          tasksByType.b2.push(normalized);
        }
      });
    }

    Object.values(plans).forEach(plan => {
      if (plan.active) {
        const today = new Date().getDay().toString();
        const todayTasks = plan.schedule[today]?.tasks?.filter(t => !t.done) || [];
        
        todayTasks.forEach(task => {
          allTasks.push({ ...task, planName: plan.nameAr, planIcon: plan.icon });
          
          if (task.type === 'sw' || plan.type === 'swim') {
            tasksByType.swim.push(task);
          } else if (task.type === 'bd' || plan.type === 'body') {
            tasksByType.body.push(task);
          } else if (task.type === 'b2' || task.type === 'b2p' || task.type === 'b2s' || plan.type === 'b2') {
            tasksByType.b2.push(task);
          } else {
            tasksByType.other.push(task);
          }
        });
      }
    });

    if (allTasks.length === 0) {
      return await this.notify('🎉', 'كل المهام مكتملة!', 'ماشاء الله عليك يا عبد الرحمن!');
    }

    let message = `🌅 <b>صباح الخير عبد الرحمن!</b>\n\n📋 <b>مهام اليوم:</b>\n\n`;
    
    if (tasksByType.swim.length > 0) {
      message += `🏊 <b>السباحة:</b>\n`;
      tasksByType.swim.forEach(t => message += `  • ${t.title}\n`);
      message += `\n`;
    }
    
    if (tasksByType.body.length > 0) {
      message += `💪 <b>التمارين:</b>\n`;
      tasksByType.body.forEach(t => message += `  • ${t.title}\n`);
      message += `\n`;
    }
    
    if (tasksByType.b2.length > 0) {
      message += `📚 <b>الألمانية:</b>\n`;
      tasksByType.b2.forEach(t => message += `  • ${t.title}\n`);
      message += `\n`;
    }
    
    if (tasksByType.other.length > 0) {
      message += `📌 <b>أخرى:</b>\n`;
      tasksByType.other.forEach(t => message += `  • ${t.title}\n`);
      message += `\n`;
    }

    message += `💪 بالتوفيق!`;

    if (config.channels.includes(this.CHANNEL_TELEGRAM)) {
      await this.sendTelegram(message);
    }

    if (config.channels.includes(this.CHANNEL_BROWSER) && Notification.permission === 'granted') {
      this.notify('🌅', 'مهام اليوم', `${allTasks.length} مهمة بانتظارك`);
    }

    if (config.channels.includes(this.CHANNEL_PUSH)) {
      this.sendPush('مهام اليوم', `${allTasks.length} مهمة بانتظارك`);
    }
  }

  static async sendWeeklySummary() {
    const config = this.getConfig();
    if (!config.enabled || !config.types.weeklySummary) return;

    const progress = typeof getPlansDashboardStats === 'function'
      ? getPlansDashboardStats()
      : PlanMgr.getOverallProgress();
    const plans = PlanMgr.getPlans();

    let planStats = [];
    if (typeof getBuiltInPlanSummaries === 'function') {
      getBuiltInPlanSummaries().forEach(plan => {
        planStats.push(`${plan.icon} <b>${plan.nameAr}:</b> ${plan.done}/${plan.total} (${plan.percent}%)`);
      });
    }

    Object.values(plans).forEach(plan => {
      if (plan.active) {
        const p = PlanMgr.getProgress(plan.id);
        planStats.push(`${plan.icon} <b>${plan.nameAr}:</b> ${p.done}/${p.total} (${p.percent}%)`);
      }
    });

    const message = `📊 <b>ملخص الأسبوع</b>\n\n` +
      `✅ المهام المنجزة: <b>${progress.done}</b>/${progress.total}\n` +
      `📈 التقدم الكلي: <b>${progress.percent}%</b>\n\n` +
      `<b>الخطط:</b>\n` +
      planStats.join('\n') +
      `\n\n🏥 <b>صحة:</b> لا تنسَ التمارين الخفيفة والسباحة\n` +
      `🇩🇪 <b>ألماني:</b> B1 retake May 10 - مستعد؟` +
      `\n\n🤖 <i>Life OS</i>`;

    if (config.channels.includes(this.CHANNEL_TELEGRAM)) {
      await this.sendTelegram(message);
    }

    if (config.channels.includes(this.CHANNEL_BROWSER) && Notification.permission === 'granted') {
      this.notify('📊', 'ملخص الأسبوع', `التقدم: ${progress.percent}%`);
    }
  }

  static async sendStreakAlert(streakDays) {
    const message = `🔥 <b>انتبه!</b>\n\n` +
      `من${streakDays} أيام متأخر عن جدولك.\n\n` +
      `المهام المؤجلة هتتنقل لليوم الحالي تلقائياً.\n` +
      `ركز وخلّص اللي عليك!`;

    const config = this.getConfig();
    if (config.channels.includes(this.CHANNEL_TELEGRAM)) {
      await this.sendTelegram(message);
    }
  }

  static async sendTelegram(message) {
    const config = this.getConfig();
    const accounts = Accounts.getAccounts();
    const tg = accounts.telegram;

    if (!tg || !tg.connected || !tg.chatId) {
      console.log('Telegram not configured');
      return false;
    }

    try {
      const response = await fetch(`https://api.telegram.org/bot${tg.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tg.chatId,
          text: message,
          parse_mode: 'HTML',
          disable_web_page_preview: true
        })
      });

      const data = await response.json();
      return data.ok;
    } catch (err) {
      console.error('Telegram send error:', err);
      return false;
    }
  }

  static notify(icon, title, body, tag = '') {
    if (Notification.permission !== 'granted') return;

    new Notification(`${icon} ${title}`, {
      body,
      icon: '💪',
      tag,
      requireInteraction: false
    });
  }

  static sendPush(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'PUSH_NOTIFICATION',
        title,
        body
      });
    }
  }

  static async scheduleDailyReminder() {
    const config = this.getConfig();
    if (!config.enabled || !config.types.dailyReminder) return;

    const [hours, minutes] = config.dailyReminderTime.split(':').map(Number);
    const now = new Date();
    const reminder = new Date();
    reminder.setHours(hours, minutes, 0, 0);

    if (reminder <= now) {
      reminder.setDate(reminder.getDate() + 1);
    }

    const delay = reminder - now;
    console.log(`Daily reminder scheduled in ${Math.round(delay / 60000)} minutes`);

    setTimeout(() => {
      this.sendDailyReminder();
      this.scheduleDailyReminder();
    }, delay);
  }

  static async scheduleWeeklySummary() {
    const config = this.getConfig();
    if (!config.enabled || !config.types.weeklySummary) return;

    const [hours, minutes] = config.weeklySummaryTime.split(':').map(Number);
    const now = new Date();
    const reminder = new Date();
    reminder.setHours(hours, minutes, 0, 0);
    reminder.setDate(now.getDate() + ((config.weeklySummaryDay - now.getDay() + 7) % 7));

    if (reminder <= now) {
      reminder.setDate(reminder.getDate() + 7);
    }

    const delay = reminder - now;
    console.log(`Weekly summary scheduled in ${Math.round(delay / 60000)} minutes`);

    setTimeout(() => {
      this.sendWeeklySummary();
      this.scheduleWeeklySummary();
    }, delay);
  }

  static async startAllSchedules() {
    await this.init();
    await this.scheduleDailyReminder();
    await this.scheduleWeeklySummary();
    console.log('🔔 All notification schedules started');
  }
}

const Notifications = NotificationManager;

function renderNotificationSettings() {
  const config = Notifications.getConfig();
  
  const channelsHtml = `
    <div class="setting-item">
      <div>
        <label>Telegram</label>
        <div class="hint">إشعارات على تيليجرام</div>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" id="notif-telegram" ${config.channels.includes('telegram') ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
    </div>
    <div class="setting-item">
      <div>
        <label>Push Notifications</label>
        <div class="hint">إشعارات على المتصفح</div>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" id="notif-push" ${config.channels.includes('push') ? 'checked' : ''} onchange="togglePushNotification()">
        <span class="toggle-slider"></span>
      </label>
    </div>
  `;

  const typesHtml = `
    <div class="setting-item">
      <div>
        <label>تذكير يومي</label>
        <div class="hint">مهام اليوم كل صباح</div>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" id="notif-type-daily" ${config.types.dailyReminder ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
    </div>
    <div class="setting-item">
      <div>
        <label>ملخص أسبوعي</label>
        <div class="hint">كل جمعة الساعة 8 مساءً</div>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" id="notif-type-weekly" ${config.types.weeklySummary ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
    </div>
  `;

  return `
    <div class="notification-sheet">
      <p class="meta" style="margin-bottom:16px">تفعيل الإشعارات التلقائية</p>
      
      <h4 style="margin:16px 0 8px;color:var(--orange)">القنوات</h4>
      ${channelsHtml}
      
      <h4 style="margin:16px 0 8px;color:var(--orange)">الأنواع</h4>
      ${typesHtml}
      
      <div class="row" style="margin-top:20px">
        <button class="btn green" onclick="saveNotificationSettings(); sendTestNotification()">
          💾 حفظ وإرسال اختبار
        </button>
        <button class="btn" onclick="Notifications.sendDailyReminder()">
          📋 إرسال مهمة اليوم
        </button>
      </div>
    </div>
  `;
}

function showNotificationsCenter() {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  modalContainer.innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal modal-wide notification-modal">
      <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:16px">
        <div>
          <h3 style="margin:0">🔔 الإشعارات</h3>
          <p class="meta" style="margin-top:8px">
            إعدادات الإشعارات بقت متاحة من زر الجرس فوق بدل Tab مستقلة.
          </p>
        </div>
        <button class="btn" onclick="closeModal()">إغلاق</button>
      </div>
      ${renderNotificationSettings()}
    </div>
  `;
}

function saveNotificationSettings() {
  const config = Notifications.getConfig();
  
  config.channels = [];
  if (document.getElementById('notif-telegram')?.checked) config.channels.push('telegram');
  if (document.getElementById('notif-push')?.checked) config.channels.push('push');
  
  config.types.dailyReminder = document.getElementById('notif-type-daily')?.checked || false;
  config.types.weeklySummary = document.getElementById('notif-type-weekly')?.checked || false;

  Notifications.saveConfig(config);
  alert('تم حفظ إعدادات الإشعارات!');
}

async function togglePushNotification() {
  const checkbox = document.getElementById('notif-push');
  if (checkbox.checked) {
    const granted = await Notifications.requestPushPermission();
    if (!granted) {
      checkbox.checked = false;
      alert('لم يتم السماح بالإشعارات');
    }
  }
}

async function sendTestNotification() {
  await Notifications.sendTelegram('✅ <b>إعدادت الإشعارات جاهزة!</b>\n\nمن دلوقت هتوصلك إشعارات تلقائية كل يوم.');
}

window.NotificationManager = NotificationManager;
window.Notifications = Notifications;
window.renderNotificationSettings = renderNotificationSettings;
window.showNotificationsCenter = showNotificationsCenter;
window.saveNotificationSettings = saveNotificationSettings;
window.togglePushNotification = togglePushNotification;
window.sendTestNotification = sendTestNotification;
