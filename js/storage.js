class LocalStorage {
  static DB_NAME = 'LifeOS';
  static DB_VERSION = 1;
  static STORE_PLANS = 'plans';
  static STORE_PREFS = 'preferences';
  static STORE_TASKS = 'tasks';
  static STORE_LOGS = 'logs';

  static async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains(this.STORE_PLANS)) {
          const planStore = db.createObjectStore(this.STORE_PLANS, { keyPath: 'id' });
          planStore.createIndex('updatedAt', 'updatedAt');
        }
        
        if (!db.objectStoreNames.contains(this.STORE_PREFS)) {
          db.createObjectStore(this.STORE_PREFS, { keyPath: 'key' });
        }
        
        if (!db.objectStoreNames.contains(this.STORE_TASKS)) {
          const taskStore = db.createObjectStore(this.STORE_TASKS, { keyPath: 'id' });
          taskStore.createIndex('planId', 'planId');
          taskStore.createIndex('dayKey', 'dayKey');
          taskStore.createIndex('type', 'type');
        }
        
        if (!db.objectStoreNames.contains(this.STORE_LOGS)) {
          const logStore = db.createObjectStore(this.STORE_LOGS, { keyPath: 'id', autoIncrement: true });
          logStore.createIndex('planId', 'planId');
          logStore.createIndex('timestamp', 'timestamp');
        }
      };
    });
  }

  static async getAllPlans() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PLANS, 'readonly');
      const store = tx.objectStore(this.STORE_PLANS);
      const request = store.getAll();
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const plans = {};
        request.result.forEach(plan => {
          plans[plan.id] = plan;
        });
        resolve(plans);
      };
    });
  }

  static async savePlan(plan) {
    return new Promise((resolve, reject) => {
      plan.updatedAt = Date.now();
      const tx = this.db.transaction(this.STORE_PLANS, 'readwrite');
      const store = tx.objectStore(this.STORE_PLANS);
      const request = store.put(plan);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  static async getPlan(planId) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PLANS, 'readonly');
      const store = tx.objectStore(this.STORE_PLANS);
      const request = store.get(planId);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  static async deletePlan(planId) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PLANS, 'readwrite');
      const store = tx.objectStore(this.STORE_PLANS);
      const request = store.delete(planId);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  static async getPrefs() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PREFS, 'readonly');
      const store = tx.objectStore(this.STORE_PREFS);
      const request = store.getAll();
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const prefs = {};
        request.result.forEach(p => {
          prefs[p.key] = p.value;
        });
        resolve(prefs);
      };
    });
  }

  static async savePrefs(prefs) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PREFS, 'readwrite');
      const store = tx.objectStore(this.STORE_PREFS);
      
      const promises = Object.entries(prefs).map(([key, value]) => {
        return new Promise((res, rej) => {
          const req = store.put({ key, value });
          req.onsuccess = res;
          req.onerror = rej;
        });
      });
      
      Promise.all(promises).then(resolve).catch(reject);
    });
  }

  static async setPref(key, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PREFS, 'readwrite');
      const store = tx.objectStore(this.STORE_PREFS);
      const request = store.put({ key, value });
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  static async getPref(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_PREFS, 'readonly');
      const store = tx.objectStore(this.STORE_PREFS);
      const request = store.get(key);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result?.value);
    });
  }

  static async saveTask(task) {
    return new Promise((resolve, reject) => {
      task.updatedAt = Date.now();
      const tx = this.db.transaction(this.STORE_TASKS, 'readwrite');
      const store = tx.objectStore(this.STORE_TASKS);
      const request = store.put(task);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  static async getTasksByDay(planId, dayKey) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_TASKS, 'readonly');
      const store = tx.objectStore(this.STORE_TASKS);
      const index = store.index('dayKey');
      const request = index.getAll(dayKey);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result.filter(t => t.planId === planId));
    });
  }

  static async logAction(log) {
    return new Promise((resolve, reject) => {
      log.timestamp = Date.now();
      const tx = this.db.transaction(this.STORE_LOGS, 'readwrite');
      const store = tx.objectStore(this.STORE_LOGS);
      const request = store.add(log);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  static async getLogs(planId, limit = 100) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.STORE_LOGS, 'readonly');
      const store = tx.objectStore(this.STORE_LOGS);
      const index = store.index('planId');
      const request = index.getAll(planId);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const logs = request.result
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, limit);
        resolve(logs);
      };
    });
  }

  static async exportData() {
    const plans = await this.getAllPlans();
    const prefs = await this.getPrefs();
    
    return {
      version: 1,
      exportedAt: Date.now(),
      plans,
      prefs
    };
  }

  static async importData(data) {
    if (!data || data.version !== 1) {
      throw new Error('Invalid data format');
    }
    
    if (data.plans) {
      for (const plan of Object.values(data.plans)) {
        await this.savePlan(plan);
      }
    }
    
    if (data.prefs) {
      await this.savePrefs(data.prefs);
    }
  }

  static async clearAll() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([this.STORE_PLANS, this.STORE_TASKS, this.STORE_LOGS], 'readwrite');
      Promise.all([
        new Promise((res, rej) => { tx.objectStore(this.STORE_PLANS).clear().onsuccess = res; tx.objectStore(this.STORE_PLANS).clear().onerror = rej; }),
        new Promise((res, rej) => { tx.objectStore(this.STORE_TASKS).clear().onsuccess = res; tx.objectStore(this.STORE_TASKS).clear().onerror = rej; }),
        new Promise((res, rej) => { tx.objectStore(this.STORE_LOGS).clear().onsuccess = res; tx.objectStore(this.STORE_LOGS).clear().onerror = rej; })
      ]).then(resolve).catch(reject);
    });
  }
}

const Storage = LocalStorage;