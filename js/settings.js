function getPWAInstallState() {
  const isInstalled = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isInstalled) return null;

  if (location.protocol === 'file:') return null;

  return {
    buttonLabel: '📲 تثبيت',
    hint: 'أضف LifeOS لشاشة جهازك',
    helpHtml: '<b>خطوات التثبيت:</b><br>افتح المتصفح واضغط على أيقونة التثبيت في شريط العنوان.'
  };
}

function renderConnectedAccounts() {
  const st = window.st || {};
  const isSyncing = !!st.__meta?.lastSyncAt;
  const lastSync = st.__meta?.lastSyncAt ? new Date(st.__meta.lastSyncAt).toLocaleString('ar-EG') : 'لم يتم المزامنة';

  return `
    <div class="settings-2-col">
      <div class="account-card-large">
        <span class="icon">☁️</span>
        <h3 style="margin-bottom: 8px;">Supabase Cloud</h3>
        <span class="status-pill ${isSyncing ? 'success' : 'danger'}" style="margin-bottom: 16px; display: inline-block;">
          ${isSyncing ? '✅ متصل' : '❌ غير متصل'}
        </span>
        <div class="hint" style="font-size: 11px; margin-bottom: 16px;">آخر مزامنة: ${lastSync}</div>
        <button class="btn btn-primary" style="width: 100%" onclick="if(typeof SyncManager !== 'undefined') SyncManager.triggerSync()">مزامنة الآن</button>
      </div>

      <div class="account-card-large">
        <span class="icon">🤖</span>
        <h3 style="margin-bottom: 8px;">Telegram Bot</h3>
        <span class="status-pill success" style="margin-bottom: 16px; display: inline-block;">✅ نشط</span>
        <div class="hint" style="font-size: 11px; margin-bottom: 16px;">@EliteLifeOS_Bot</div>
        <button class="btn btn-secondary" style="width: 100%" onclick="window.open('https://t.me/EliteLifeOS_Bot')">فتح في تيليجرام</button>
      </div>
    </div>
  `;
}

function renderSettings() {
  const pwaState = getPWAInstallState();

  let html = `
    <!-- Accounts -->
    <div class="setting-card">
      <h3 style="margin-bottom: 24px; font-family: 'Syne', sans-serif;">🔗 الحسابات المتصلة</h3>
      ${renderConnectedAccounts()}
    </div>

    <!-- Data Management -->
    <div class="setting-card">
      <h3 style="margin-bottom: 16px; font-family: 'Syne', sans-serif;">💾 إدارة البيانات</h3>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
        <button class="btn btn-secondary" onclick="exportMyData()">💾 تصدير النسخة الاحتياطية</button>
        <button class="btn btn-secondary" onclick="document.getElementById('importFile').click()">📂 استيراد البيانات</button>
        <input type="file" id="importFile" accept=".json" style="display:none" onchange="importMyData(this)">
      </div>
      <button class="btn btn-danger" style="width: 100%; margin-top: 12px;" onclick="resetAllAppData()">
        ⚠️ مسح جميع البيانات والتقدم (Reset)
      </button>
    </div>

    <!-- PWA Section -->
    ${pwaState ? `
    <div class="setting-card">
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <h3 style="margin: 0; font-family: 'Syne', sans-serif;">📱 تثبيت التطبيق</h3>
          <p class="hint">${pwaState.hint}</p>
        </div>
        <button class="btn btn-amber" onclick="installPWA()">${pwaState.buttonLabel}</button>
      </div>
    </div>
    ` : ''}

    <!-- About -->
    <div style="text-align: center; margin-top: 40px; opacity: 0.6;">
      <div style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 18px; letter-spacing: 2px;">ELITE LIFE OS</div>
      <div style="font-size: 12px;">Version 1.5.0 • Stable</div>
    </div>
  `;

  const modalContainer = document.getElementById('modal-container');
  if (modalContainer) {
    modalContainer.innerHTML = `
      <div class="modal-overlay" onclick="closeModal()"></div>
      <div class="modal">
        <div class="modal-header">
          <h2>⚙️ الإعدادات المتقدمة</h2>
          <button class="close-btn" onclick="closeModal()">&times;</button>
        </div>
        <div class="modal-body">
          ${html}
        </div>
      </div>
    `;
  }
}

window.closeModal = function() {
  document.getElementById('modal-container').innerHTML = '';
};

function exportMyData() {
  const data = { version: 2, exportedAt: Date.now(), state: window.st };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lifeos-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

function importMyData(input) {
  if (!input.files.length) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.state) {
        localStorage.setItem(LS_KEY, JSON.stringify(data.state));
        location.reload();
      }
    } catch (err) { alert('❌ خطأ في استيراد البيانات'); }
  };
  reader.readAsText(input.files[0]);
}

async function resetAllAppData() {
  if (!confirm('سيتم مسح كل البيانات والتقدم نهائياً. هل أنت متأكد؟')) return;
  localStorage.clear();
  // Force reset state in memory too
  if (typeof makeBaseState === 'function') window.st = makeBaseState();
  location.reload();
}

window.renderSettings = renderSettings;
window.openSettingsModal = function() { renderSettings(); };
window.resetAllAppData = resetAllAppData;
window.exportMyData = exportMyData;
window.importMyData = importMyData;
