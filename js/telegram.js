class TelegramBot {
  static BASE_URL = 'https://api.telegram.org';

  static getConfig() {
    const accounts = Accounts.getAccounts();
    return accounts.telegram || null;
  }

  static async sendMessage(text) {
    const config = this.getConfig();
    if (!config || !config.connected || !config.botToken) {
      return { success: false, error: 'البوت غير متصل' };
    }

    try {
      let chatId = config.chatId;
      
      if (!chatId) {
        const updates = await this.getUpdates();
        if (updates.length > 0) {
          chatId = updates[0].message.chat.id;
          config.chatId = chatId;
          Accounts.connect('telegram', config);
        }
      }

      if (!chatId) {
        return { success: false, error: 'محتاج ترسل /start للبوت الأول' };
      }

      const response = await fetch(`${this.BASE_URL}/bot${config.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: 'HTML',
          disable_web_page_preview: true
        })
      });

      const data = await response.json();
      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  static async getUpdates() {
    const config = this.getConfig();
    if (!config || !config.botToken) return [];

    try {
      const response = await fetch(`${this.BASE_URL}/bot${config.botToken}/getUpdates`);
      const data = await response.json();
      return data.ok ? data.result : [];
    } catch (err) {
      return [];
    }
  }

  static async getWebhookInfo() {
    const config = this.getConfig();
    if (!config || !config.botToken) return null;

    try {
      const response = await fetch(`${this.BASE_URL}/bot${config.botToken}/getWebhookInfo`);
      const data = await response.json();
      return data.ok ? data.result : null;
    } catch (err) {
      return null;
    }
  }

  static async setWebhook(url) {
    const config = this.getConfig();
    if (!config || !config.botToken) return false;

    try {
      const response = await fetch(`${this.BASE_URL}/bot${config.botToken}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      const data = await response.json();
      return data.ok;
    } catch (err) {
      return false;
    }
  }

  static async deleteWebhook() {
    const config = this.getConfig();
    if (!config || !config.botToken) return false;

    try {
      const response = await fetch(`${this.BASE_URL}/bot${config.botToken}/deleteWebhook`);
      const data = await response.json();
      return data.ok;
    } catch (err) {
      return false;
    }
  }

  static formatReminder(planName, tasks) {
    let message = `📋 <b>${planName}</b>\n\n`;
    tasks.forEach((task, i) => {
      message += `${i + 1}. ${task.title}\n`;
    });
    message += `\n💪 بالتوفيق!`;
    return message;
  }

  static async sendDailyReminder() {
    const plans = PlanMgr.getPlans();
    let allTasks = [];

    Object.values(plans).forEach(plan => {
      if (plan.active) {
        const today = new Date().getDay().toString();
        const todayTasks = plan.schedule[today]?.tasks?.filter(t => !t.done) || [];
        todayTasks.forEach(task => {
          allTasks.push({ ...task, planName: plan.nameAr });
        });
      }
    });

    if (allTasks.length === 0) {
      return await this.sendMessage('🎉 <b>كل المهام مكتملة!</b>\n\nماشاء الله، اليوم كل حاجة تمام!');
    }

    let message = `🌅 <b>صباح الخير!</b>\n\n📝 <b>مهام اليوم:</b>\n\n`;
    allTasks.forEach((task, i) => {
      const emoji = task.type === 'sw' ? '🏊' : task.type === 'bd' ? '💪' : '📚';
      message += `${emoji} ${task.title}\n`;
    });

    message += `\n💪 بالتوفيق!`;

    return await this.sendMessage(message);
  }

  static async sendWeeklySummary() {
    const progress = PlanMgr.getOverallProgress();
    const plans = PlanMgr.getPlans();

    let planStats = [];
    Object.values(plans).forEach(plan => {
      if (plan.active) {
        const p = PlanMgr.getProgress(plan.id);
        planStats.push(`${plan.icon} ${plan.nameAr}: ${p.done}/${p.total}`);
      }
    });

    const message = `📊 <b>ملخص الأسبوع</b>\n\n` +
      `✅ المهام المنجزة: ${progress.done}/${progress.total}\n` +
      `📈 التقدم: ${progress.percent}%\n\n` +
      `${planStats.join('\n')}\n\n` +
      `🤖 Life OS`;

    return await this.sendMessage(message);
  }

  static async sendCustomMessage(text) {
    return await this.sendMessage(text);
  }
}

const TG = TelegramBot;

async function sendTelegramTest() {
  const result = await TG.sendMessage('✅ <b>Life OS Bot متصل!</b>\n\nمن دلوقت تقدر تستقبل تذكيرات من التطبيق مباشرة!');
  
  if (result.success !== false) {
    return { success: true, message: 'تم الإرسال بنجاح!' };
  }
  return { success: false, message: result.error || 'فشل الإرسال' };
}

async function requestTelegramChatId() {
  const currentConfig = TG.getConfig();
  if (currentConfig?.chatId) {
    return { success: true, chatId: currentConfig.chatId, message: 'الـ Chat ID محفوظ بالفعل في الإعدادات.' };
  }

  const webhookInfo = await TG.getWebhookInfo();
  if (webhookInfo?.url) {
    return {
      success: false,
      message: 'البوت شغال حاليًا عبر webhook، لذلك Telegram يمنع getUpdates. لو محتاج Chat ID جديد دخّله يدويًا أو احفظه من أول رسالة يتلقاها الـ webhook.'
    };
  }

  const updates = await TG.getUpdates();
  
  if (updates.length > 0) {
    const chatId = updates[0].message.chat.id;
    const config = TG.getConfig();
    config.chatId = chatId;
    Accounts.connect('telegram', config);
    return { success: true, chatId, message: 'تم العثور على محادثتك! جرب أرسل رسالة.' };
  }
  
  return { 
    success: false, 
    message: '⚠️ محتاج ترسل /start للبوت في Telegram أولاً\n\n1. افتح Telegram\n2. ابحث عن EvilLifeOSBot\n3. اضغط Start أو ابعت /start\n4. ارجع هنا واضغط "اختبار" تاني' 
  };
}

window.TelegramBot = TelegramBot;
window.TG = TG;
window.sendTelegramTest = sendTelegramTest;
window.requestTelegramChatId = requestTelegramChatId;
