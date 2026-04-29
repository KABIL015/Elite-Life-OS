// js/sync.js
// Handles automatic background synchronization with Supabase

class SyncManager {
  static getSupabaseConfig() {
    if (typeof Accounts !== 'undefined') {
      const acc = Accounts.getAccounts();
      if (acc.supabase && acc.supabase.connected) {
        return { url: acc.supabase.url, key: acc.supabase.apiKey };
      }
    }
    return null;
  }

  static getClient() {
    const config = this.getSupabaseConfig();
    if (!config || !config.url || !config.key) return null;
    if (this._clientUrl !== config.url) {
      this._client = window.supabase.createClient(config.url, config.key);
      this._clientUrl = config.url;
    }
    return this._client;
  }

  static updateStatusUI(status, color) {
    const el = document.getElementById('cloudStatus');
    if (el) {
      el.textContent = status;
      el.style.background = color + '1a';
      el.style.color = color;
      el.style.borderColor = color + '66';
    }
  }

  static async triggerSync() {
    const client = this.getClient();
    if (!client) {
      this.updateStatusUI('Local Only', '#f59e0b');
      return;
    }

    if (!navigator.onLine) {
      this.updateStatusUI('Offline (Queued)', '#ef4444');
      return;
    }

    this.updateStatusUI('Syncing...', '#60a5fa');
    
    try {
      const payload = window.st;
      // Using a standard fixed key 'master' for a single user for now
      // In a multi-user setup, we would use auth.uid()
      const { data, error } = await client
        .from('plan_state_snapshots')
        .upsert({ sync_key: 'master', payload: payload });

      if (error) throw error;
      
      this.updateStatusUI('Synced ✅', '#10b981');
      setTimeout(() => {
        this.updateStatusUI('Auto-Sync Active', '#10b981');
      }, 3000);
      
    } catch (err) {
      console.error('Sync failed:', err);
      this.updateStatusUI('Sync Error', '#ef4444');
    }
  }
  
  static async pullData() {
    const client = this.getClient();
    if (!client || !navigator.onLine) return false;
    
    this.updateStatusUI('Pulling...', '#60a5fa');
    try {
      const { data, error } = await client
        .from('plan_state_snapshots')
        .select('payload')
        .eq('sync_key', 'master')
        .single();
        
      if (error) {
        if (error.code === 'PGRST116') return false; // Not found, no problem
        throw error;
      }
      
      if (data && data.payload) {
        if (typeof window.syncSharedState === 'function') {
          window.syncSharedState(data.payload);
        } else {
          window.st = data.payload;
        }
        if (typeof ls !== 'undefined') ls.set(LS_KEY, window.st);
        this.updateStatusUI('Auto-Sync Active', '#10b981');
        return true;
      }
    } catch (err) {
      console.error('Pull failed:', err);
      this.updateStatusUI('Pull Error', '#ef4444');
    }
    return false;
  }
}

// Hook into online/offline events
window.addEventListener('online', () => {
  if (SyncManager.getClient()) {
    SyncManager.triggerSync();
  }
});
window.addEventListener('offline', () => {
  if (SyncManager.getClient()) {
    SyncManager.updateStatusUI('Offline (Queued)', '#ef4444');
  }
});

// Auto pull on load if connected
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(async () => {
    if (SyncManager.getClient()) {
      const pulled = await SyncManager.pullData();
      if (pulled) {
        if (typeof renderHeader === 'function') renderHeader();
        if (typeof renderOverview === 'function') renderOverview();
        if (document.getElementById('plans') && document.getElementById('plans').classList.contains('active') && typeof renderPlansPanel === 'function') {
          renderPlansPanel(globalThis.__lifeOsPlansView || 'overview');
        }
      }
    }
  }, 1000);
});
