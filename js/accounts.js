class ConnectedAccounts {
  static STORAGE_KEY = 'lifeos_connected_accounts';
  static ACCOUNTS_CONFIG = {
    gemini: {
      id: 'gemini',
      name: 'Google Gemini',
      nameAr: 'جوجل Gemini',
      icon: '✨',
      description: 'أفضل خيار مجاني حاليًا لردود طبيعية',
      type: 'ai',
      hasApiKey: true,
      keyLabel: 'API Key',
      keyPlaceholder: 'AIza...',
      docsUrl: 'https://aistudio.google.com/app/apikey',
      docsText: 'احصل على Gemini API Key'
    },
    supabase: {
      id: 'supabase',
      name: 'Supabase',
      nameAr: 'قاعدة بيانات Supabase',
      icon: '🗄️',
      description: 'حفظ وتزامن بياناتك في السحابة',
      type: 'database',
      hasApiKey: true,
      keyLabel: 'Anon Key',
      keyPlaceholder: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      docsUrl: 'https://supabase.com/dashboard',
      docsText: 'افتح لوحة تحكم Supabase'
    },
    groq: {
      id: 'groq',
      name: 'Groq AI',
      nameAr: 'ذكاء اصطناعي Groq',
      icon: '🤖',
      description: 'Fallback مجاني سريع لو Gemini غير متاح',
      type: 'ai',
      hasApiKey: true,
      keyLabel: 'API Key',
      keyPlaceholder: 'gsk_...',
      docsUrl: 'https://console.groq.com/keys',
      docsText: 'احصل على API Key'
    },
    telegram: {
      id: 'telegram',
      name: 'Telegram',
      nameAr: 'تيليجرام',
      icon: '💬',
      description: 'إشعارات وتذكيرات على تيليجرام',
      type: 'notifications',
      hasApiKey: true,
      keyLabel: 'Bot Token',
      keyPlaceholder: '123456:ABC-...',
      docsUrl: 'https://t.me/BotFather',
      docsText: 'أنشئ Bot من @BotFather'
    }
  };

  static getAccounts() {
    let accounts = ls.get(this.STORAGE_KEY, {});
    return accounts;
  }

  static saveAccounts(accounts) {
    ls.set(this.STORAGE_KEY, accounts);
  }

  static isConnected(accountId) {
    const accounts = this.getAccounts();
    return !!(accounts[accountId] && accounts[accountId].connected);
  }

  static connect(accountId, config) {
    const accounts = this.getAccounts();
    let normalizedConfig = { ...config };

    if (accountId === 'telegram') {
      normalizedConfig = {
        ...normalizedConfig,
        apiKey: normalizedConfig.apiKey || normalizedConfig.botToken || '',
        botToken: normalizedConfig.botToken || normalizedConfig.apiKey || ''
      };
    }

    accounts[accountId] = {
      ...normalizedConfig,
      connected: true,
      connectedAt: Date.now()
    };
    this.saveAccounts(accounts);
    
    if (accountId === 'gemini') {
      AI.saveConfig({
        ...AI.getConfig(),
        provider: 'gemini',
        apiKey: config.apiKey,
        model: 'gemini-2.5-flash',
        enabled: true
      });
    }

    if (accountId === 'groq') {
      AI.saveConfig({
        ...AI.getConfig(),
        provider: 'groq',
        apiKey: config.apiKey,
        model: 'llama-3.3-70b-versatile',
        enabled: true
      });
    }
    
    return accounts[accountId];
  }

  static disconnect(accountId) {
    const accounts = this.getAccounts();
    if (accounts[accountId]) {
      accounts[accountId].connected = false;
      accounts[accountId].apiKey = '';
      accounts[accountId].botToken = '';
      this.saveAccounts(accounts);
    }
  }

  static getConnectionStatus() {
    const accounts = this.getAccounts();
    const configs = this.ACCOUNTS_CONFIG;
    
  return Object.keys(configs).map(id => ({
      ...configs[id],
      connected: !!(accounts[id] && accounts[id].connected),
      apiKey: accounts[id]?.apiKey || accounts[id]?.botToken || '',
      chatId: accounts[id]?.chatId || '',
      connectedAt: accounts[id]?.connectedAt || null
    }));
  }

  static async testConnection(accountId) {
    const accounts = this.getAccounts();
    const config = accounts[accountId];
    
    if (!config || !config.connected) {
      return { success: false, message: 'الحساب غير متصل' };
    }

    try {
      if (accountId === 'groq') {
        const result = await AI.callGroq('قل مرحبا بالعربي المصري في سطر واحد', 'اتكلم بشكل طبيعي ومختصر.', {
          apiKey: config.apiKey,
          model: 'llama-3.3-70b-versatile'
        });
        return { success: true, message: result };
      }

      if (accountId === 'gemini') {
        const result = await AI.callGemini('قل مرحبا بالعربي المصري في سطر واحد', 'اتكلم بشكل طبيعي ومختصر.', {
          apiKey: config.apiKey,
          model: 'gemini-2.5-flash'
        });
        return { success: true, message: result };
      }
      
      if (accountId === 'telegram') {
        const response = await fetch(`https://api.telegram.org/bot${config.botToken}/getMe`);
        if (response.ok) {
          const data = await response.json();
          return { success: true, message: `متصل بالبوت @${data.result.username}` };
        }
        return { success: false, message: 'توكن غير صحيح' };
      }

      return { success: false, message: 'اختبار غير متاح' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }
}

const Accounts = ConnectedAccounts;

function renderConnectedAccounts() {
  const accounts = Accounts.getConnectionStatus();
  
  const accountsHtml = accounts.map(acc => `
    <div class="account-card" style="--account-color: ${getAccountColor(acc.type)}">
      <div class="account-header">
        <span class="account-icon">${acc.icon}</span>
        <div class="account-info">
          <h4>${acc.nameAr}</h4>
          <p class="meta">${acc.description}</p>
        </div>
        <div class="account-status ${acc.connected ? 'connected' : ''}">
          ${acc.connected ? '✅ متصل' : '❌ غير متصل'}
        </div>
      </div>
      <div class="account-actions">
        ${acc.connected ? `
          <button class="btn" onclick="testAccount('${acc.id}')">🔗 اختبار</button>
          <button class="btn red" onclick="showAccountConfig('${acc.id}')">تغيير</button>
          <button class="btn" onclick="disconnectAccount('${acc.id}')">قطع الاتصال</button>
        ` : `
          <button class="btn green" onclick="showAccountConfig('${acc.id}')">ربط الحساب</button>
        `}
        ${acc.id === 'telegram' && acc.connected && !acc.chatId ? `<button class="btn" onclick="requestTelegramChatId()">Fetch Chat ID</button>` : ''}
      </div>
      ${acc.connected && acc.connectedAt ? `
        <div class="meta" style="margin-top:8px">
          آخر اتصال: ${new Date(acc.connectedAt).toLocaleDateString('ar-EG')}
        </div>
      ` : ''}
    </div>
  `).join('');

  return `
    <div class="card glow settings-section">
      <h3>🔗 الحسابات المتصلة</h3>
      <p class="meta" style="margin-bottom:20px">
        اربط حساباتك لتفعيل مميزات الذكاء الاصطناعي والمزامنة السحابية.
      </p>
      <div class="accounts-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px;">
        ${accountsHtml}
      </div>
    </div>
  `;
}

function getAccountColor(type) {
  const colors = {
    ai: '#f59e0b',
    notifications: '#60a5fa',
    database: '#10b981'
  };
  return colors[type] || '#71717a';
}

function showAccountConfig(accountId) {
  const config = Accounts.ACCOUNTS_CONFIG[accountId];
  const currentAccounts = Accounts.getAccounts();
  const current = currentAccounts[accountId] || {};

  let keyInput = '';
  if (config.hasApiKey) {
    keyInput = `
      <div class="form-group">
        <label>${config.keyLabel}</label>
        <input type="password" id="account-api-key" value="${current.apiKey || ''}" placeholder="${config.keyPlaceholder}">
      </div>
    `;
  }

  let extraInputs = '';
  if (accountId === 'telegram') {
    extraInputs = `
      <div class="form-group">
        <label>Chat ID (لاستقبال الإشعارات)</label>
        <input type="text" id="account-chat-id" value="${current.chatId || ''}" placeholder="أو أرسل /start للبوت">
      </div>
      <div class="meta" style="margin-top:8px;background:#f59e0b1a;padding:10px;border-radius:8px">
        📱 خطوات الربط:
        <ol style="margin:8px 0 0 16px">
          <li>افتح Telegram وابحث عن EvilLifeOSBot</li>
          <li>اضغط Start أو ابعت /start</li>
          <li>اضغط "اختبار" عشان يلتقط الـ Chat ID</li>
        </ol>
      </div>
    `;
  }
  
  if (accountId === 'supabase') {
    extraInputs = `
      <div class="form-group">
        <label>Project URL</label>
        <input type="text" id="account-supabase-url" value="${current.url || ''}" placeholder="https://....supabase.co">
      </div>
    `;
  }

  document.getElementById('modal-container').innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal">
      <h3>${config.icon} ${config.nameAr}</h3>
      <p class="meta" style="margin-bottom:16px">${config.description}</p>
      
      ${keyInput}
      ${extraInputs}
      
      <div class="form-group">
        <a href="${config.docsUrl}" target="_blank" class="btn" style="display:inline-block">
          📖 ${config.docsText}
        </a>
      </div>

      <div class="row" style="margin-top:20px">
        <button class="btn" onclick="closeModal()">إلغاء</button>
        <button class="btn green" onclick="saveAccountConfig('${accountId}')">💾 حفظ</button>
      </div>
    </div>
  `;
}

function saveAccountConfig(accountId) {
  const config = Accounts.ACCOUNTS_CONFIG[accountId];
  const apiKey = document.getElementById('account-api-key')?.value?.trim() || '';
  const chatId = document.getElementById('account-chat-id')?.value?.trim() || '';
  const supabaseUrl = document.getElementById('account-supabase-url')?.value?.trim() || '';

  if (config.hasApiKey && !apiKey && !Accounts.isConnected(accountId)) {
    alert('ادخل الـ API Key');
    return;
  }

  const currentAccounts = Accounts.getAccounts();
  const currentAcc = currentAccounts[accountId] || {};
  
  Accounts.connect(accountId, {
    ...currentAcc, // Preserve existing fields like chatId or url
    apiKey: apiKey || currentAcc.apiKey,
    botToken: accountId === 'telegram' ? (apiKey || currentAcc.botToken) : currentAcc.botToken,
    chatId: (accountId === 'telegram' && chatId) ? chatId : currentAcc.chatId,
    url: (accountId === 'supabase' && supabaseUrl) ? supabaseUrl : currentAcc.url
  });

  closeModal();
  if (typeof renderSettings === 'function') renderSettings();
  else if (typeof renderConnectedAccounts === 'function') {
    const section = document.querySelector('.settings-section');
    if (section) section.parentElement.innerHTML = renderConnectedAccounts();
  }
}

async function testAccount(accountId) {
  const btn = event.target;
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'جاري الاختبار...';

  const result = await Accounts.testConnection(accountId);
  
  btn.disabled = false;
  btn.textContent = originalText;
  
  if (result.success) {
    alert('✅ ' + result.message);
  } else {
    alert('❌ ' + result.message);
  }
}

async function testAccountConfig(accountId) {
  const apiKey = document.getElementById('account-api-key')?.value?.trim();
  if (!apiKey) {
    alert('ادخل الـ API Key أولاً');
    return;
  }

  const btn = event.target;
  btn.disabled = true;
  btn.textContent = 'جاري الاختبار...';

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: 'قل "مرحباً، الاتصال نجح!"' }],
        max_tokens: 50
      })
    });

    if (response.ok) {
      const data = await response.json();
      alert('✅ نجح! الاستجابة: ' + data.choices[0].message.content);
    } else {
      const error = await response.json();
      alert('❌ فشل: ' + (error.error?.message || 'خطأ غير معروف'));
    }
  } catch (err) {
    alert('❌ فشل: ' + err.message);
  }

  btn.disabled = false;
  btn.textContent = '🔗 اختبار';
}

function disconnectAccount(accountId) {
  if (!confirm('هل تريد قطع الاتصال؟')) return;
  Accounts.disconnect(accountId);
  if (typeof renderSettings === 'function') renderSettings();
}

window.renderConnectedAccounts = renderConnectedAccounts;
window.showAccountConfig = showAccountConfig;
window.saveAccountConfig = saveAccountConfig;
window.testAccount = testAccount;
window.testAccountConfig = testAccountConfig;
window.disconnectAccount = disconnectAccount;

async function requestTelegramChatId() {
  const acc = Accounts.getAccounts().telegram;
  if (!acc?.botToken && !acc?.apiKey) { alert('ادخل الـ Bot Token أولاً'); return; }
  const token = acc.botToken || acc.apiKey;
  try {
    const r = await fetch('https://api.telegram.org/bot' + token + '/getUpdates');
    const d = await r.json();
    const update = d.result?.find(u => u.message?.chat?.id);
    if (update) {
      const chatId = String(update.message.chat.id);
      Accounts.connect('telegram', { ...acc, chatId });
      if (typeof renderSettings === 'function') renderSettings();
      else if (typeof renderConnectedAccounts === 'function') {
        const modal = document.querySelector('.modal');
        if (modal) modal.innerHTML = '<h3>⚙️ الإعدادات</h3>' + renderConnectedAccounts() + '<button class="btn" onclick="closeModal()" style="margin-top:16px">إغلاق</button>';
      }
      alert('✅ تم! Chat ID: ' + chatId);
    } else {
      alert('ابعت /start للبوت الأول على Telegram وبعدين اضغط هنا تاني');
    }
  } catch(e) { alert('خطأ: ' + e.message); }
}
window.requestTelegramChatId = requestTelegramChatId;

// Initialize default empty state or load from storage
if (!Accounts.isConnected('gemini')) {
  console.log('✨ Gemini is ready to be configured by user');
}
if (!Accounts.isConnected('supabase')) {
  Accounts.connect('supabase', {
    apiKey: 'sb_publishable_T7zrL-Iu4eJJYf9M83-Mng_hC0-YOHc',
    url: 'https://wbwegainqvrlbocgfcux.supabase.co'
  });
  console.log('🗄️ Supabase auto-configured');
}
