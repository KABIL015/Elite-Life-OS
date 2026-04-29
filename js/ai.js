class AIFeature {
  static FEATURES_KEY = 'lifeos_ai_features';
  static API_CONFIG_KEY = 'lifeos_ai_config';
  static DEPRECATED_MODEL_MAP = {
    'llama-3.1-70b-versatile': 'llama-3.3-70b-versatile'
  };

  static defaultConfig = {
    enabled: false,
    provider: null,
    apiKey: null,
    endpoint: null,
    model: 'gemini-2.5-flash'
  };

  static features = [
    {
      id: 'auto-schedule',
      name: 'جدولة تلقائية',
      nameEn: 'Auto Scheduling',
      description: 'الذكاء الاصطناعي يكتشف أيامك المفقودة ويعيد جدولة المهام تلقائياً',
      icon: '🔄',
      enabled: false
    },
    {
      id: 'notion-sync',
      name: 'مزامنة Notion',
      nameEn: 'Notion Sync',
      description: 'يقرأ ملاحظاتك من Notion ويحللها',
      icon: '📝',
      enabled: false,
      requires: 'notion'
    },
    {
      id: 'smart-reminders',
      name: 'تذكيرات ذكية',
      nameEn: 'Smart Reminders',
      description: 'يتعلم من عاداتك ويبعثلك تذكيرات في الأوقات المناسبة',
      icon: '⏰',
      enabled: false
    },
    {
      id: 'weekly-summary',
      name: 'ملخص أسبوعي',
      nameEn: 'Weekly Summary',
      description: 'يولد لك ملخص أسبوعي عن تقدمك مع نصائح للتحسين',
      icon: '📊',
      enabled: false
    },
    {
      id: 'plan-suggestions',
      name: 'اقتراحات خطط',
      nameEn: 'Plan Suggestions',
      description: 'يقترح عليك خطط جديدة بناءً على أهدافك',
      icon: '💡',
      enabled: false
    },
    {
      id: 'analyze-patterns',
      name: 'تحليل الأنماط',
      nameEn: 'Pattern Analysis',
      description: 'يحلل أنماط إنجازك ويقولك إيه اللي مانعك',
      icon: '🔍',
      enabled: false
    },
    {
      id: 'context-aware',
      name: 'الوعي بالسياق',
      nameEn: 'Context Awareness',
      description: 'يعرف معلوماتك الشخصية ويأخذها في الاعتبار',
      icon: '🧠',
      enabled: false
    }
  ];

  static getConfig() {
    let config = ls.get(this.API_CONFIG_KEY, null);
    if (!config) {
      config = { ...this.defaultConfig };
      ls.set(this.API_CONFIG_KEY, config);
    }
    const migratedModel = this.DEPRECATED_MODEL_MAP[config.model];
    if (migratedModel) {
      config = { ...config, model: migratedModel };
      ls.set(this.API_CONFIG_KEY, config);
    }
    return config;
  }

  static saveConfig(config) {
    ls.set(this.API_CONFIG_KEY, config);
  }

  static getFeatures() {
    let features = ls.get(this.FEATURES_KEY, null);
    if (!features) {
      features = [...this.features];
      ls.set(this.FEATURES_KEY, features);
    }
    return features;
  }

  static toggleFeature(featureId) {
    const features = this.getFeatures();
    const feature = features.find(f => f.id === featureId);
    if (feature) {
      feature.enabled = !feature.enabled;
      ls.set(this.FEATURES_KEY, features);
    }
    return feature;
  }

  static isConfigured() {
    const config = this.getConfig();
    return config.enabled && (config.apiKey || config.provider === 'ollama');
  }

  static async sendToAI(prompt, systemPrompt = '') {
    const config = this.getConfig();
    if (!config.enabled) {
      throw new Error('AI not configured');
    }

    try {
      if (config.provider === 'ollama') {
        return await this.callOllama(prompt, systemPrompt, config);
      } else if (config.provider === 'groq') {
        return await this.callGroq(prompt, systemPrompt, config);
      } else if (config.provider === 'gemini') {
        return await this.callGemini(prompt, systemPrompt, config);
      } else if (config.provider === 'openai') {
        return await this.callOpenAI(prompt, systemPrompt, config);
      }
      throw new Error('No AI provider configured');
    } catch (err) {
      console.error('AI call failed:', err);
      throw err;
    }
  }

  static async callOllama(prompt, systemPrompt, config) {
    const endpoint = config.endpoint || 'http://localhost:11434/api/generate';
    const model = config.model || 'llama3';

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        system: systemPrompt || 'أنت مساعد مفيد يتكلم العربية.',
        stream: false
      })
    });

    if (!response.ok) {
      throw new Error('Ollama connection failed');
    }

    const data = await response.json();
    return data.response;
  }

  static async callGroq(prompt, systemPrompt, config) {
    const model = this.DEPRECATED_MODEL_MAP[config.model] || config.model || 'llama-3.1-8b-instant';
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt || 'أنت مساعد مفيد يتكلم ال��ربية.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1024
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error?.message || `Groq API failed (${response.status})`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  static async callGemini(prompt, systemPrompt, config) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.model || 'gemini-2.5-flash'}:generateContent?key=${config.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt || 'أنت مساعد مفيد يتكلم العربية.' }] },
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
        })
      }
    );

    if (!response.ok) {
      throw new Error('Gemini API failed');
    }

    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
  }

  static async callOpenAI(prompt, systemPrompt, config) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model || 'gpt-5-mini',
        messages: [
          { role: 'developer', content: systemPrompt || 'أنت مساعد مفيد يتكلم العربية.' },
          { role: 'user', content: prompt }
        ]
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error?.message || `OpenAI API failed (${response.status})`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
  }

  static async generateWeeklySummary() {
    const progress = PlanMgr.getOverallProgress();
    const plans = PlanMgr.getPlans();
    
    let planSummary = [];
    Object.values(plans).forEach(plan => {
      const p = PlanMgr.getProgress(plan.id);
      planSummary.push(`${plan.icon} ${plan.nameAr}: ${p.done}/${p.total} مهمة (${p.percent}%)`);
    });

    const contextPrompt = `
 أنت مدرب حياة متخصص. المستخدم:
 - عمرو 20 سنة، في مصر
 - بيتعلم سباحة وتقنية + صحته (varicocele recovery)
 - بيحضر كورس ألماني B2
 - هدفه德国的大学 + اقامة دائمة

 الملخص الأسبوعي يجب يراعي السياق دا.
`;

    const prompt = `
اكتب لي ملخص أسبوعي مختصر بالعربية عن هذا التقدم:
- إجمالي المهام: ${progress.total}
- المنجزة: ${progress.done}
- النسبة: ${progress.percent}%
- الخطط: ${planSummary.join(', ')}

اكتب الملخص بشكل تحفيزي وأعطني 2-3 نصائح للتحسين.
`;

    return await this.sendToAI(prompt, contextPrompt + 'أنت مدرب حياة محترف. اكتب بشكل مختصر وتحفيزي.');
  }

  static async analyzeWithContext(query) {
    const context = `
 معلومات المستخدم الأساسية:
 - اسم: Abdalrahman (Evil)، عمرو 20 سنة
 - في مصر، بخطط للهجرة德国的
 - يتعلم سباحة + صحته (post-varicocele surgery)
 - بيحضر German B2 course، الهدف B2 exam September 2026
 - قيود صحية: no heavy weights, no Valsalva, lighter exercise only
 - بيتعلم German، المستوي الحالي B1 (retake May 10, 2026)
 - لغة أساسية: Egyptian Arabic dialect
`;

    const prompt = `${context}
 
 سؤال المستخدم: ${query}
 
 أجب بشكل مباشر وصريح، مع مراعاة السياق. لا تبالغ في المجاملة.
 `;

    return await this.sendToAI(prompt, 'أنت صديق صريح. تجاوب بالعربي المصري المباشر.');
  }

  static async suggestPlanImprovements(planId) {
    const plan = PlanMgr.getPlan(planId);
    if (!plan) return null;

    const progress = PlanMgr.getProgress(planId);
    let tasks = [];
    Object.entries(plan.schedule).forEach(([day, data]) => {
      data.tasks.forEach(t => {
        tasks.push(`${day}: ${t.title} - ${t.done ? 'منجز' : 'غير من��ز'}`);
      });
    });

    const prompt = `
حلّل هذا التقدم للخطة "${plan.nameAr}":
- التقدم: ${progress.done}/${progress.total} (${progress.percent}%)
- المهام:
${tasks.join('\n')}

اقترح تعديلات على الجدول أو نصائح لتحسين الإنجاز.
`;

    return await this.sendToAI(prompt, 'أنت مدرب تطوير ذات. حلل البيانات واقترح تحسينات عملية.');
  }

  static async autoScheduleMissedDays() {
    if (typeof PlanMgr !== 'undefined' && typeof PlanMgr.shiftMissedTasksForward === 'function') {
      return PlanMgr.shiftMissedTasksForward();
    }

    const plans = PlanMgr.getPlans();
    let missedSummary = [];

    Object.values(plans).forEach(plan => {
      const today = new Date().getDay();
      Object.entries(plan.schedule).forEach(([day, data]) => {
        if (parseInt(day) < today) {
          const missed = data.tasks.filter(t => !t.done);
          if (missed.length > 0) {
            missedSummary.push(`${plan.nameAr} (${day}): ${missed.length} مهمة مؤجلة`);
            missed.forEach(task => {
              data.tasks = data.tasks.filter(t => t.id !== task.id);
              if (!plan.schedule[today].tasks) {
                plan.schedule[today].tasks = [];
              }
              plan.schedule[today].tasks.push({ ...task, promoted: true });
            });
          }
        }
      });
    });

    PlanMgr.savePlans(plans);
    return missedSummary;
  }
}

const AI = AIFeature;

function renderAIPanel() {
  const config = AI.getConfig();
  const features = AI.getFeatures();
  const isReady = AI.isConfigured();

  const featuresHtml = features.map(f => `
    <div class="ai-feature-card" onclick="toggleAIFeature('${f.id}')">
      <div class="ai-feature-icon">${f.icon}</div>
      <div class="ai-feature-info">
        <h4>${f.name} <span style="color:var(--mut);font-weight:400;font-size:12px">${f.nameEn}</span></h4>
        <p>${f.description}</p>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" ${f.enabled ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
    </div>
  `).join('');

  document.getElementById('ai').innerHTML = `
    <div class="card glow">
      <h3>🤖 مساعد الذكاء الاصطناعي</h3>
      <p class="meta">Gemini 2.5 Flash هو الخيار المجاني الموصى به حاليًا، وGroq fallback سريع لو احتجته.</p>
    </div>

    <div class="ai-status">
      <div class="ai-status-indicator ${isReady ? 'connected' : ''}"></div>
      <div>
        <div style="font-weight:600">${isReady ? 'متصل' : 'غير متصل'}</div>
        <div class="meta">${isReady ? `المزود: ${config.provider}` : 'اضغط لتكوين الاتصال'}</div>
      </div>
      <div style="flex:1"></div>
      <button class="btn" onclick="showAIConfig()">⚙️ إعدادات</button>
    </div>

    <div class="card glow">
      <h3 style="margin-bottom:16px">الميزات الذكية</h3>
      ${featuresHtml}
    </div>

    <div class="card glow" id="ai-actions">
      <h3 style="margin-bottom:16px">تجربة سريعة</h3>
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <button class="btn" onclick="testAISummary()">📊 ملخص أسبوعي</button>
        <button class="btn" onclick="testAISchedule()">🔄 جدولة تلقائية</button>
        <button class="btn" onclick="testAIAnalysis()">🔍 تحليل الأنماط</button>
      </div>
      <div id="ai-response-area"></div>
    </div>
  `;
}

function toggleAIFeature(featureId) {
  const feature = AI.toggleFeature(featureId);
  if (feature) {
    renderAIPanel();
    if (feature.id === 'auto-schedule' && feature.enabled) {
      AI.autoScheduleMissedDays().then(missed => {
        alert(`تم نقل ${missed.length} مهمة متأخرة لليوم`);
        renderPlansPanel();
      });
    }
  }
}

function showAIConfig() {
  const config = AI.getConfig();
  
  document.getElementById('modal-container').innerHTML = `
    <div class="modal-overlay" onclick="closeModal()"></div>
    <div class="modal">
      <h3>⚙️ إعدادات الذكاء الاصطناعي</h3>
      
      <div class="form-group">
        <label>مزود الخدمة</label>
        <select id="ai-provider" onchange="onAIProviderChange()">
          <option value="">اختر مزود...</option>
          <option value="gemini" ${config.provider === 'gemini' ? 'selected' : ''}>Google Gemini 2.5 Flash (مجاني - موصى به)</option>
          <option value="ollama" ${config.provider === 'ollama' ? 'selected' : ''}>Ollama (محلي - مجاني)</option>
          <option value="groq" ${config.provider === 'groq' ? 'selected' : ''}>Groq (سحابي - مجاني)</option>
          <option value="openai" ${config.provider === 'openai' ? 'selected' : ''}>OpenAI / ChatGPT (مدفوع)</option>
        </select>
      </div>

      <div id="ollama-config" style="display:${config.provider === 'ollama' ? 'block' : 'none'}">
        <div class="form-group">
          <label>رابط Ollama</label>
          <input type="text" id="ai-endpoint" value="${config.endpoint || 'http://localhost:11434'}" placeholder="http://localhost:11434">
        </div>
        <div class="form-group">
          <label>النموذج</label>
          <input type="text" id="ai-model" value="${config.model || 'llama3'}" placeholder="llama3">
        </div>
        <div class="meta" style="background:#22c55e1a;border:1px solid #22c55e59;padding:10px;border-radius:8px;margin-top:8px">
          💡 لتثبيت Ollama: <code>curl -fsSL https://ollama.com/install.sh | sh</code><br>
          ثم شغّل: <code>ollama pull llama3</code>
        </div>
      </div>

      <div id="groq-config" style="display:${config.provider === 'groq' ? 'block' : 'none'}">
        <div class="form-group">
          <label>API Key (مجاني من groq.com)</label>
          <input type="password" id="ai-api-key" value="${config.apiKey || ''}" placeholder="gsk_...">
        </div>
        <div class="form-group">
          <label>النموذج</label>
          <select id="ai-model-groq">
            <option value="llama-3.1-8b-instant" ${config.model === 'llama-3.1-8b-instant' ? 'selected' : ''}>Llama 3.1 8B (سريع)</option>
            <option value="llama-3.3-70b-versatile" ${config.model === 'llama-3.3-70b-versatile' ? 'selected' : ''}>Llama 3.3 70B (أقوى)</option>
            <option value="openai/gpt-oss-120b" ${config.model === 'openai/gpt-oss-120b' ? 'selected' : ''}>GPT-OSS 120B</option>
          </select>
        </div>
      </div>

      <div id="gemini-config" style="display:${config.provider === 'gemini' ? 'block' : 'none'}">
        <div class="form-group">
          <label>API Key (مجاني من Google AI Studio)</label>
          <input type="password" id="ai-api-key-gem" value="${config.apiKey || ''}" placeholder="AIza...">
        </div>
        <div class="meta" style="background:#22c55e1a;border:1px solid #22c55e59;padding:10px;border-radius:8px;margin-top:8px">
          ✨ الأفضل المجاني حاليًا للردود الطبيعية في التطبيق وTelegram.
        </div>
      </div>

      <div id="openai-config" style="display:${config.provider === 'openai' ? 'block' : 'none'}">
        <div class="form-group">
          <label>API Key (من platform.openai.com)</label>
          <input type="password" id="ai-api-key-openai" value="${config.apiKey || ''}" placeholder="sk-proj-...">
        </div>
        <div class="form-group">
          <label>النموذج</label>
          <input type="text" id="ai-model-openai" value="${config.model || 'gpt-5-mini'}" placeholder="gpt-5-mini">
        </div>
      </div>

      <div class="row" style="margin-top:20px">
        <button class="btn" onclick="closeModal()">إلغاء</button>
        <button class="btn green" onclick="saveAIConfig()">حفظ</button>
        <button class="btn" onclick="testAIConnection()">🔗 اختبار الاتصال</button>
      </div>
    </div>
  `;
}

function onAIProviderChange() {
  const provider = document.getElementById('ai-provider').value;
  document.getElementById('ollama-config').style.display = provider === 'ollama' ? 'block' : 'none';
  document.getElementById('groq-config').style.display = provider === 'groq' ? 'block' : 'none';
  document.getElementById('gemini-config').style.display = provider === 'gemini' ? 'block' : 'none';
  document.getElementById('openai-config').style.display = provider === 'openai' ? 'block' : 'none';
}

function saveAIConfig() {
  const provider = document.getElementById('ai-provider').value;
  const config = { provider, enabled: !!provider };

  if (provider === 'ollama') {
    config.endpoint = document.getElementById('ai-endpoint').value;
    config.model = document.getElementById('ai-model').value;
  } else if (provider === 'groq') {
    config.apiKey = document.getElementById('ai-api-key').value;
    config.model = document.getElementById('ai-model-groq').value;
  } else if (provider === 'gemini') {
    config.apiKey = document.getElementById('ai-api-key-gem').value;
    config.model = 'gemini-2.5-flash';
  } else if (provider === 'openai') {
    config.apiKey = document.getElementById('ai-api-key-openai').value;
    config.model = document.getElementById('ai-model-openai').value || 'gpt-5-mini';
  }

  AI.saveConfig(config);
  closeModal();
  renderAIPanel();
}

async function testAIConnection() {
  const btn = event.target;
  btn.disabled = true;
  btn.textContent = 'جاري الاختبار...';

  try {
    const result = await AI.sendToAI('قل مرحبا بالعربي في جملة واحدة');
    alert(`✅ نجح! الاستجابة: ${result}`);
  } catch (err) {
    alert(`❌ فشل: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔗 اختبار الاتصال';
  }
}

async function testAISummary() {
  const area = document.getElementById('ai-response-area');
  area.innerHTML = '<div class="meta" style="padding:12px">جاري إنشاء الملخص...</div>';

  try {
    const result = await AI.generateWeeklySummary();
    area.innerHTML = `<div class="ai-response">${result}</div>`;
  } catch (err) {
    area.innerHTML = `<div class="meta" style="color:#ef4444;padding:12px">خطأ: ${err.message}</div>`;
  }
}

async function testAISchedule() {
  if (!AI.isConfigured()) {
    alert('اضبط إعدادات AI أولاً');
    return;
  }

  try {
    const result = await AI.autoScheduleMissedDays();
    alert(`تم نقل ${result.length} مهمة`);
    renderPlansPanel();
  } catch (err) {
    alert(`خطأ: ${err.message}`);
  }
}

async function testAIAnalysis() {
  const plans = PlanMgr.getPlans();
  const planKeys = Object.keys(plans);
  
  if (planKeys.length === 0) {
    alert('لا توجد خطط للتحليل');
    return;
  }

  const area = document.getElementById('ai-response-area');
  area.innerHTML = '<div class="meta" style="padding:12px">جاري التحليل...</div>';

  try {
    const result = await AI.suggestPlanImprovements(planKeys[0]);
    area.innerHTML = `<div class="ai-response">${result}</div>`;
  } catch (err) {
    area.innerHTML = `<div class="meta" style="color:#ef4444;padding:12px">خطأ: ${err.message}</div>`;
  }
}

window.renderAIPanel = renderAIPanel;
window.toggleAIFeature = toggleAIFeature;
window.showAIConfig = showAIConfig;
window.onAIProviderChange = onAIProviderChange;
window.saveAIConfig = saveAIConfig;
window.testAIConnection = testAIConnection;
window.testAISummary = testAISummary;
window.testAISchedule = testAISchedule;
window.testAIAnalysis = testAIAnalysis;

// Initialize with empty config if needed or let UI handle it
// Console log for initialization without leaking keys
console.log('🤖 AI subsystem loaded (waiting for user config)');
