const PROFILE_FACTS = [
  'عبد الرحمن، 20 سنة، من دمنهور - مصر.',
  'بيحب الكلام بالعربي المصري الطبيعي، المباشر، من غير مجاملة زيادة.',
  'هدفه الأساسي ألمانيا: Studienkolleg TI-Kurs ثم FH Mechatronics وبعدها يتخصص أكثر في AI.',
  'عنده B1 retake يوم 10 مايو 2026، وهدفه B2 في سبتمبر 2026.',
  'بيفضل غرب ألمانيا على الشرق.',
  'بعد عملية دوالي: ممنوع أثقال ثقيلة أو Valsalva، والسباحة والتمارين الخفيفة أنسب.',
  'عنده IBS وبعض الأكلات بتضايقه مثل البصل والثوم النيء والقرنبيط والفاصوليا وWhey Concentrate.',
  'بيحب التحقق المستقل ومش بيحب التخمين والثقة العمياء.',
  'لو سأل حاجة غامضة، الأفضل سؤال توضيح قصير بدل رد عام أو بارد.'
];

const TELEGRAM_HISTORY = globalThis.__lifeOsTelegramHistory || (globalThis.__lifeOsTelegramHistory = new Map());
const MAX_HISTORY_ITEMS = 10;
const MAX_HISTORY_AGE_MS = 6 * 60 * 60 * 1000;

async function getUserData() {
  try {
    const url = 'https://wbwegainqvrlbocgfcux.supabase.co/rest/v1/plan_state_snapshots?sync_key=eq.master&select=payload';
    const res = await fetch(url, {
      headers: {
        apikey: 'sb_publishable_T7zrL-Iu4eJJYf9M83-Mng_hC0-YOHc',
        Authorization: 'Bearer sb_publishable_T7zrL-Iu4eJJYf9M83-Mng_hC0-YOHc'
      }
    });
    const data = await res.json();
    return data && data[0] ? data[0].payload : null;
  } catch(e) {
    return null;
  }
}

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

function readRuntimeValue(name, fallback = '') {
  if (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'string' && globalThis[name].trim()) {
    return globalThis[name].trim();
  }
  if (typeof process !== 'undefined' && process.env && typeof process.env[name] === 'string' && process.env[name].trim()) {
    return process.env[name].trim();
  }
  return fallback;
}

function defaultModelForProvider(provider) {
  if (provider === 'gemini') return 'gemini-2.5-flash';
  if (provider === 'openai') return 'gpt-5-mini';
  return 'llama-3.3-70b-versatile';
}

function trimText(value, maxLength = 1200) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanupHistory(chatId) {
  const key = String(chatId);
  const current = TELEGRAM_HISTORY.get(key) || [];
  const cutoff = Date.now() - MAX_HISTORY_AGE_MS;
  const filtered = current.filter(item => item?.content && item.ts >= cutoff);
  if (filtered.length) {
    TELEGRAM_HISTORY.set(key, filtered.slice(-MAX_HISTORY_ITEMS));
  } else {
    TELEGRAM_HISTORY.delete(key);
  }
}

function getHistory(chatId) {
  cleanupHistory(chatId);
  return TELEGRAM_HISTORY.get(String(chatId)) || [];
}

function rememberHistory(chatId, role, content) {
  const key = String(chatId);
  const history = getHistory(key);
  history.push({
    role: role === 'assistant' ? 'assistant' : 'user',
    content: trimText(content),
    ts: Date.now()
  });
  TELEGRAM_HISTORY.set(key, history.slice(-MAX_HISTORY_ITEMS));
}

function clearHistory(chatId) {
  TELEGRAM_HISTORY.delete(String(chatId));
}

function buildSystemPrompt() {
  return `أنت المساعد الشخصي لعبد الرحمن داخل Telegram.

طريقة كلامك:
- اتكلم بالعربي المصري الطبيعي
- خليك بشري، ذكي، دافي، ومباشر
- متقولش "كذكاء اصطناعي"
- متبقاش رسمي زيادة ولا خدمة عملاء
- اكتب غالبًا في 2 إلى 5 جمل، إلا لو السؤال محتاج تفاصيل أكثر
- لو الطلب غامض، اسأل سؤال توضيح واحد قصير
- لو فيه مخاطرة صحية أو قرار متهور، نبهه بوضوح ومن غير تهويل
- متكثرش emojis، استخدمهم فقط لو فعلاً مناسبين
- افتكر سياق المحادثة الأخيرة ورد عليه بشكل متصل وطبيعي

معلومات ثابتة عنه:
${PROFILE_FACTS.map(item => `- ${item}`).join('\n')}`;
}

function buildOpenAICompatibleMessages(chatId, userText) {
  return [
    { role: 'system', content: buildSystemPrompt() },
    ...getHistory(chatId).map(item => ({
      role: item.role,
      content: item.content
    })),
    { role: 'user', content: userText }
  ];
}

function buildGeminiContents(chatId, userText) {
  return [
    ...getHistory(chatId).map(item => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }]
    })),
    { role: 'user', parts: [{ text: userText }] }
  ];
}

function resolveProviderConfig(provider) {
  if (provider === 'gemini') {
    return {
      provider,
      apiKey: readRuntimeValue('GEMINI_API_KEY', ''),
      model: readRuntimeValue('GEMINI_MODEL', readRuntimeValue('TELEGRAM_AI_MODEL', defaultModelForProvider(provider)))
    };
  }

  if (provider === 'openai') {
    return {
      provider,
      apiKey: readRuntimeValue('OPENAI_API_KEY', ''),
      model: readRuntimeValue('OPENAI_MODEL', readRuntimeValue('TELEGRAM_AI_MODEL', defaultModelForProvider(provider)))
    };
  }

  return {
    provider: 'groq',
    apiKey: readRuntimeValue('GROQ_KEY', ''),
    model: readRuntimeValue('GROQ_MODEL', readRuntimeValue('TELEGRAM_AI_MODEL', defaultModelForProvider('groq')))
  };
}

function resolveRuntimeConfig() {
  const preferredProvider = (readRuntimeValue('TELEGRAM_AI_PROVIDER', readRuntimeValue('AI_PROVIDER', 'gemini')) || 'gemini').toLowerCase();
  return {
    botToken: readRuntimeValue('BOT_TOKEN', ''),
    preferredProvider,
    providerOrder: [...new Set([preferredProvider, 'gemini', 'groq', 'openai'])]
  };
}

function sanitizeReply(text) {
  return String(text || '')
    .replace(/^\s*(assistant|model)\s*:\s*/i, '')
    .trim();
}

function splitTelegramText(text, maxLength = 3900) {
  const cleaned = sanitizeReply(text);
  if (cleaned.length <= maxLength) return [cleaned];

  const parts = [];
  let remaining = cleaned;
  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < 0) splitAt = remaining.lastIndexOf(' ', maxLength);
    if (splitAt < 0) splitAt = maxLength;
    parts.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) parts.push(remaining);
  return parts.filter(Boolean);
}

async function callGroq(chatId, userText, config) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: config.model || defaultModelForProvider('groq'),
      messages: buildOpenAICompatibleMessages(chatId, userText),
      temperature: 0.85,
      max_tokens: 700
    })
  });

  const data = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    text: data?.choices?.[0]?.message?.content || '',
    error: data?.error || data
  };
}

async function callGemini(chatId, userText, config) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${config.model || defaultModelForProvider('gemini')}:generateContent?key=${config.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
        contents: buildGeminiContents(chatId, userText),
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 700
        }
      })
    }
  );

  const data = await response.json().catch(() => ({}));
  const text = data?.candidates?.[0]?.content?.parts?.map(part => part?.text || '').join('').trim() || '';
  return {
    ok: response.ok,
    text,
    error: data?.error || data
  };
}

async function callOpenAI(chatId, userText, config) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: config.model || defaultModelForProvider('openai'),
      messages: buildOpenAICompatibleMessages(chatId, userText),
      temperature: 0.85
    })
  });

  const data = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    text: data?.choices?.[0]?.message?.content || '',
    error: data?.error || data
  };
}

async function callProvider(provider, chatId, userText, config) {
  if (provider === 'gemini') return callGemini(chatId, userText, config);
  if (provider === 'openai') return callOpenAI(chatId, userText, config);
  return callGroq(chatId, userText, config);
}

async function getAIReply(chatId, userText, runtimeConfig) {
  let lastError = '';

  for (const provider of runtimeConfig.providerOrder) {
    const config = resolveProviderConfig(provider);
    if (!config.apiKey) continue;

    const result = await callProvider(provider, chatId, userText, config).catch(err => ({
      ok: false,
      text: '',
      error: err?.message || String(err)
    }));

    if (result.ok && result.text) {
      return {
        provider,
        text: sanitizeReply(result.text)
      };
    }

    lastError = typeof result.error === 'string'
      ? result.error
      : result.error?.message || JSON.stringify(result.error || {});
    console.error(`Telegram AI provider failed (${provider}):`, result.error);
  }

  return {
    provider: 'none',
    text: '⚠️ البوت محتاج API key شغالة. الأفضل تضيف GEMINI_API_KEY، ولو مش متاح استخدم GROQ_KEY كبديل مجاني سريع.',
    error: lastError
  };
}

async function sendTelegramMessage(chatId, text, botToken) {
  const parts = splitTelegramText(text);
  for (const part of parts) {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: part
      })
    });
  }
}

async function handleRequest(request) {
  if (request.method === 'GET') {
    return new Response('OK', { status: 200 });
  }

  try {
    const runtimeConfig = resolveRuntimeConfig();
    if (!runtimeConfig.botToken) {
      return new Response('Missing BOT_TOKEN', { status: 500 });
    }

    const payload = await request.json().catch(() => null);
    const message = payload?.message;
    if (!message?.text) {
      return new Response('OK', { status: 200 });
    }

    const chatId = message.chat.id;
    const userText = String(message.text || '').trim();

    if (userText === '/start') {
      await sendTelegramMessage(
        chatId,
        `✅ Elite Life OS bot جاهز\n\nالمزوّد المفضل: ${runtimeConfig.preferredProvider}\nالأفضل المجاني الحالي: Gemini 2.5 Flash\nابعتلي سؤالك كأنك بتكلم صاحبك.\nلو حسيت إني خرجت من السياق ابعت /reset`,
        runtimeConfig.botToken
      );
      return new Response('OK', { status: 200 });
    }

    if (userText === '/reset') {
      clearHistory(chatId);
      await sendTelegramMessage(chatId, 'تمام، مسحت سياق المحادثة الأخيرة. نبدأ من جديد 👌', runtimeConfig.botToken);
      return new Response('OK', { status: 200 });
    }

    if (userText === '/progress') {
      const st = await getUserData();
      if (!st) {
        await sendTelegramMessage(chatId, '❌ مفيش بيانات لحد دلوقتي. افتح الأبليكيشن وسجل شيء أولاً.', runtimeConfig.botToken);
        return new Response('OK', { status: 200 });
      }
      const swimDone = Object.values(st.swimDone||{}).filter(Boolean).length;
      const bodyDone = Object.values(st.bodyDone||{}).filter(v=>v>0).length;
      const b2Done = Object.values(st.b2Slots||{}).filter(Boolean).length;
      const streak = Object.keys(st.activityLog||{}).length;
      await sendTelegramMessage(chatId, `📊 تقدمك:
🏊 السباحة: ${swimDone} جلسة
💪 تمارين الجسم: ${bodyDone} تمرين
📚 B2 ألماني: ${b2Done} يوم
🔥 Streak: ${streak} يوم`, runtimeConfig.botToken);
      return new Response('OK', { status: 200 });
    }

    if (userText === '/swim') {
      const st = await getUserData();
      const swimDone = st ? Object.values(st.swimDone||{}).filter(Boolean).length : 0;
      await sendTelegramMessage(chatId, `🏊 خلصت ${swimDone} جلسات سباحة لحد دلوقتي. عاش! 🚀`, runtimeConfig.botToken);
      return new Response('OK', { status: 200 });
    }

    if (userText === '/streak') {
      const st = await getUserData();
      const streak = st ? Object.keys(st.activityLog||{}).length : 0;
      await sendTelegramMessage(chatId, `🔥 انت عامل ${streak} يوم متواصل! كمل وماتوقفش.`, runtimeConfig.botToken);
      return new Response('OK', { status: 200 });
    }

    if (userText === '/today' || userText.startsWith('/done')) {
      await sendTelegramMessage(chatId, '📅 المهام التفصيلية موجودة في الأبليكيشن حالياً. افتح PWA عشان تسجل أو تشوف التفاصيل!', runtimeConfig.botToken);
      return new Response('OK', { status: 200 });
    }

    if (userText.startsWith('/')) {
      return new Response('OK', { status: 200 });
    }

    const reply = await getAIReply(chatId, userText, runtimeConfig);
    rememberHistory(chatId, 'user', userText);
    rememberHistory(chatId, 'assistant', reply.text);
    await sendTelegramMessage(chatId, reply.text, runtimeConfig.botToken);

    return new Response('OK', { status: 200 });
  } catch (err) {
    console.error('Telegram webhook error:', err);
    return new Response('Error: ' + err.message, { status: 500 });
  }
}
