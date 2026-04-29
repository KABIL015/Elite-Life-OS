// Zenith Elite Life OS - Manual Controls & AI Chat Logic

// Fallbacks for missing functions to prevent SyntaxErrors/Crashes
window.renderCloudUi = window.renderCloudUi || function() { console.debug("renderCloudUi stub"); };
window.initCloudSync = window.initCloudSync || function() { console.debug("initCloudSync stub"); };

document.addEventListener('DOMContentLoaded', () => {
  // AI Assistant Send logic
  const btnSendAi = document.getElementById('sendAiBtn');
  const aiInput = document.getElementById('aiInput');
  const chatHistory = document.getElementById('chatHistory');

  if (btnSendAi && aiInput && chatHistory) {
    btnSendAi.onclick = async () => {
      const text = aiInput.value.trim();
      if (!text) return;

      // Add user message
      const userMsg = document.createElement('div');
      userMsg.className = 'chat-message message-user';
      userMsg.textContent = text;
      chatHistory.appendChild(userMsg);
      aiInput.value = '';
      chatHistory.scrollTop = chatHistory.scrollHeight;

      // Show loading
      const loadingMsg = document.createElement('div');
      loadingMsg.className = 'chat-message message-bot';
      loadingMsg.textContent = 'جاري التفكير... ⏳';
      chatHistory.appendChild(loadingMsg);
      chatHistory.scrollTop = chatHistory.scrollHeight;

      try {
        if (typeof AI !== 'undefined' && AI.isConfigured()) {
          const result = await AI.analyzeWithContext(text);
          loadingMsg.textContent = result;
        } else {
          loadingMsg.textContent = "⚠️ الذكاء الاصطناعي غير مفعل. روح Settings > الحسابات المتصلة > اربط Gemini أو Groq.";
        }
      } catch (err) {
        loadingMsg.textContent = "❌ خطأ: " + err.message;
      }
      chatHistory.scrollTop = chatHistory.scrollHeight;
    };
    
    // Allow Enter key to send
    aiInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') btnSendAi.click();
    });
  }
});

// Safe call for resetAllProgress if triggered from UI
window.resetAllProgress = window.resetAllProgress || function() {
  if (confirm("هل تريد مسح كل التقدم؟")) {
    localStorage.clear();
    location.reload();
  }
};

console.log("Elite Life OS: Zenith Control Modules Active.");
