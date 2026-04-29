addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request))
})

async function handleRequest(request) {
  if (request.method === 'GET') {
    return new Response('OK', { status: 200 });
  }

  try {
    // Environment variables provided by Cloudflare Workers
    const BOT_TOKEN = typeof globalThis.BOT_TOKEN !== 'undefined' ? globalThis.BOT_TOKEN : '';
    const GEMINI_KEY = typeof globalThis.GEMINI_KEY !== 'undefined' ? globalThis.GEMINI_KEY : '';
    
    const body = await request.text();
    if (!body || body.trim() === '') {
      return new Response('OK', { status: 200 });
    }
    
    let message;
    try {
      message = JSON.parse(body);
    } catch (e) {
      return new Response('OK', { status: 200 });
    }

    if (!message || !message.message || !message.message.text) {
      return new Response('OK', { status: 200 });
    }

    const chatId = message.message.chat.id;
    const userText = message.message.text;
    
    if (userText.startsWith('/start')) {
        await sendTelegramMessage(BOT_TOKEN, chatId, `مرحباً بك! أنا مساعد Elite Life OS الذكي.\nChat ID: ${chatId}\n(بـ Gemini AI)`);
        return new Response('OK', { status: 200 });
    }

    if (userText.startsWith('/')) {
      return new Response('OK', { status: 200 });
    }
    
    // Gemini API call
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`;
    
    const aiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: userText }],
        systemInstruction: { parts: [{ text: `أنت مساعد ذكي سريع ومفيد لعبد الرحمن (20 سنة، من دمنهور مصر). معلوماته: - بيتعلم German B2، هدفه德国的大学 - بعد عملية دوالي، يسبح بس - بيكره اللف والمجاملة - يفضل الرد القصير والواضح. رد بأسلوب صريح ومختصر بالعربية المصرية.` }]},
        generationConfig: { temperature: 0.7, maxOutputTokens: 256 }
      })
    });
    
    const aiData = await aiResponse.json();
    let reply = '';
    
    if (aiData.candidates && aiData.candidates[0] && aiData.candidates[0].content) {
      reply = aiData.candidates[0].content.parts[0].text;
    } else if (aiData.error) {
      reply = '❌ خطأ: ' + aiData.error.message;
    } else {
      reply = '❌ عذرًا، لم أفهم. جرب مرة تانية.';
    }

    await sendTelegramMessage(BOT_TOKEN, chatId, reply);
    
    return new Response('OK', { status: 200 });
  } catch (err) {
    return new Response('Error: ' + err.message, { status: 500 });
  }
}

async function sendTelegramMessage(botToken, chatId, text) {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML'
    })
  });
}
