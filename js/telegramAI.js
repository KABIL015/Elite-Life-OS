(function(){
  const FALLBACK_REPLY = 'فعّل Gemini أو Groq من إعدادات AI الأول، وبعدها هرد عليك بشكل طبيعي.';
  const CHAT_HISTORY = new Map();
  const HISTORY_LIMIT = 8;

  function getHistory(chatId) {
    return CHAT_HISTORY.get(String(chatId)) || [];
  }

  function remember(chatId, role, text) {
    const key = String(chatId);
    const history = getHistory(key);
    history.push({
      role,
      text: String(text || '').trim().slice(0, 1200)
    });
    CHAT_HISTORY.set(key, history.slice(-HISTORY_LIMIT));
  }

  async function getMemoryContext() {
    const memories = await window.MemoryStore?.getAll?.() || [];
    return memories.slice(-12).map(memory => `- ${memory.title}: ${memory.content.substring(0, 160)}`).join('\n');
  }

  function buildSystemPrompt(memoryContext) {
    return `أنت companion ذكي لعبد الرحمن، مش خدمة عملاء ومش روبوت بارد.

أسلوبك:
- اتكلم بالعربي المصري الطبيعي
- خليك ودود وعملي وبشري
- متقولش "كذكاء اصطناعي"
- متكثرش emojis
- لو الرسالة مبهمة اسأل سؤال واحد قصير
- لو فيه مخاطرة صحية أو قرار غلط، نبهه بلطف وبوضوح

حقائق مهمة عنه:
- من دمنهور، 20 سنة، وهدفه ألمانيا ثم FH Mechatronics وبعدها AI
- عنده B1 retake يوم 10 مايو 2026 وهدفه B2 في سبتمبر 2026
- بيفضل الغرب الألماني
- بعد عملية دوالي: ممنوع أثقال ثقيلة أو Valsalva، والسباحة والتمارين الخفيفة أنسب
- عنده IBS وبعض الأكلات بتضايقه
- بيحب الكلام المباشر من غير مجاملة زيادة

Memory:
${memoryContext || 'لا توجد ذكريات محفوظة حاليًا'}`;
  }

  class TelegramAI {
    static async processMessage(chatId, userMessage) {
      const memoryContext = await getMemoryContext();
      const historyTranscript = getHistory(chatId)
        .map(item => `${item.role === 'assistant' ? 'المساعد' : 'عبد الرحمن'}: ${item.text}`)
        .join('\n');
      const systemPrompt = buildSystemPrompt(memoryContext);
      const enrichedPrompt = historyTranscript
        ? `آخر جزء من المحادثة:\n${historyTranscript}\n\nرسالة عبد الرحمن الجديدة:\n${userMessage}`
        : userMessage;

      try {
        if (typeof AI !== 'undefined' && typeof AI.isConfigured === 'function' && AI.isConfigured()) {
          const reply = await AI.sendToAI(enrichedPrompt, systemPrompt);
          remember(chatId, 'user', userMessage);
          remember(chatId, 'assistant', reply);
          return reply;
        }
        return FALLBACK_REPLY;
      } catch (err) {
        console.error('TelegramAI error:', err);
        return '⚠️ حصلت مشكلة مؤقتة في الذكاء. جرّب تاني بعد شوية.';
      }
    }

    static async handleUpdate(update) {
      if (!update.message || !update.message.text) return;
      const chatId = update.message.chat.id;
      const text = update.message.text;

      if (text.startsWith('/')) return; // Ignore commands

      const reply = await this.processMessage(chatId, text);
      return { chatId, text: reply };
    }

    static async sendReply(chatId, text) {
      const accounts = Accounts?.getAccounts() || {};
      const tg = accounts.telegram || {};
      if (!tg.botToken) return;

      try {
        await fetch(`https://api.telegram.org/bot${tg.botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: text,
            parse_mode: 'HTML'
          })
        });
      } catch {}
    }
  }

  window.TelegramAI = TelegramAI;
})();
