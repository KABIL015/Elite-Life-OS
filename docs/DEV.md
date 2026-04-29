# Elite Life OS - Development Documentation

## نظرة عامة

**Elite Life OS** هو نظام تنظيم حياة متكامل يجمع بين تتبع المهام، الجدولة الذكية، والمزامنة السحابية. تم تصميمه ليكون قابلاً للتطوير والتخصيص حسب احتياجات المستخدم.

---

## هيكل المشروع

```
plan/
├── index.html              # الصفحة الرئيسية
├── styles.css              # الأنماط والـ CSS
├── manifest.json           # إعدادات PWA
├── sw.js                   # Service Worker للـ Offline
├── js/
│   ├── app.js              # التطبيق الرئيسي
│   ├── scheduler.js         # نظام الجدولة الذكية
│   ├── storage.js          # نظام التخزين (IndexedDB)
│   ├── sync.js             # المزامنة السحابية
│   └── utils.js            # أدوات مساعدة
├── assets/
│   └── images/            # صور و GIFs للتمارين
├── supabase/
│   └── schema.sql         # مخطط قاعدة البيانات
├── docs/
│   └── DEV.md             # هذا التوثيق
└── .github/
    └── workflows/
        └── deploy-pages.yml  # نشر GitHub Pages
```

---

## المكونات الأساسية

### 1. نظام التخزين (IndexedDB)

**الملف:** `js/storage.js`

يستخدم IndexedDB لتخزين البيانات محلياً مع دعم كامل للـ CRUD.

```javascript
// APIs الرئيسية:
await Storage.init()                    // تهيئة قاعدة البيانات
await Storage.getAllPlans()             // جلب كل الخطط
await Storage.savePlan(plan)            // حفظ خطة
await Storage.getPlan(planId)           // جلب خطة محددة
await Storage.getPrefs()                // جلب التفضيلات
await Storage.logAction(log)            // تسجيل حدث
await Storage.exportData()              // تصدير البيانات
await Storage.importData(data)          // استيراد البيانات
```

**هيكل قاعدة البيانات:**
- `plans`: الخطط والمهام
- `preferences`: تفضيلات المستخدم
- `tasks`: المهام التفصيلية
- `logs`: سجل الأحداث

### 2. نظام الجدولة الذكية

**الملف:** `js/scheduler.js`

يتعامل مع الأيام المفقودة تلقائياً - لو المستخدم نسى يوم أو تأخر، المهام تنتقل لليوم التالي.

```javascript
// APIs الرئيسية:
Scheduler.init(plans)                   // تهيئة الجدولة
Scheduler.getCurrentWeek()              // الحصول على الأسبوع الحالي
Scheduler.promoteMissedTasks(plan, dayKey, tasks)  // نقل المهام المفقودة
Scheduler.getMissedTasks(planId)        // جلب المهام المفقودة
Scheduler.getScheduleStats(planId)      // إحصائيات الجدول
Scheduler.shouldNotify(planId)          // هل يجب إرسال إشعار؟
```

**سير العمل:**
1. عند تحميل التطبيق، يتم فحص الأيام السابقة
2. أي مهام غير منجزة تنتقل لليوم الحالي
3. المستخدم يرى المهام المتأخرة مع علامة "مؤجلة"

### 3. المزامنة السحابية

**الملف:** `js/sync.js`

تدعم Supabase مع fallback محلي.

```javascript
// APIs الرئيسية:
Sync.init(syncCode)                     // تهيئة مع كود المزامنة
Sync.pushState(plans)                   // رفع الحالة للسحابة
Sync.pullState()                        // سحب الحالة من السحابة
Sync.mergeState(remotePlans)            // دمج الحالات
Sync.scheduleBackgroundSync()           // جدولة المزامنة في الخلفية
```

---

## إضافة خطة جديدة

```javascript
const newPlan = {
  id: 'new-plan-id',
  name: 'اسم الخطة',
  nameAr: 'اسم الخطة بالعربي',
  type: PLAN_TYPES.CUSTOM,
  icon: '🎯',
  color: '#ff5722',
  colorGlow: '#ff572259',
  days: {}
};

// إنشاء أيام الأسبوع
const now = new Date();
for (let i = 0; i < 7; i++) {
  const d = new Date(now);
  d.setDate(now.getDate() + i);
  const dayKey = `d${d.getFullYear()}-W${getWeekNumber(d)}-${d.getDay()}`;
  
  newPlan.days[dayKey] = {
    tasks: [
      { id: 'task-1', title: 'مهمة 1', type: 'sw', done: false },
      { id: 'task-2', title: 'مهمة 2', type: 'bd', done: false }
    ],
    skipped: false
  };
}

await Storage.savePlan(newPlan);
app.plans[newPlan.id] = newPlan;
app.renderPlan(newPlan.id, newPlan);
```

---

## أنواع المهام

| النوع | الوصف | اللون |
|-------|-------|-------|
| `sw` | السباحة | أزرق |
| `bd` | تصحيح الجسم | أخضر |
| `b2` | الألمانية B2 | بنفسجي |
| `b2p` | B2 - قواعد | بنفسجي فاتح |
| `b2s` | B2 - مهارات | بنفسجي غامق |
| `rs` | استراحة | رمادي |

---

## PWA (Progressive Web App)

**manifest.json:** يحدد إعدادات التثبيت والمظهر.

**sw.js:** Service Worker يدعم:
- تخزين مؤقت للملفات
- العمل بدون إنترنت
- مزامنة في الخلفية

**للاختبار محلياً:**
```bash
python -m http.server 5173
# ثم افتح http://localhost:5173
# اضغط F12 > Application > Manifest للتحقق من PWA
```

---

## المزامنة السحابية (Supabase)

### إعداد Supabase:

1. أنشئ مشروع جديد في Supabase
2. افتح SQL Editor
3. نفذ محتوى `supabase/schema.sql`
4. انسخ Project URL و anon key

### تفعيل المزامنة:

```javascript
// في الكود، عند تسجيل المستخدم:
Sync.init('USER_SYNC_CODE');
Sync.pushState(app.plans);
```

---

## التطوير المستقبلي

### خطط مقترحة:

1. **نظام التذكيرات:** إشعارات Push للمهام اليومية
2. **تقارير أسبوعية:** ملخص الأداء الأسبوعي
3. **متجر الخطط:** قوالب جاهزة للخطط الشائعة
4. **تحليلات متقدمة:** Charts لتتبع التقدم
5. **تكامل AI:** ربط مع أدوات مجانية للذكاء الاصطناعي
6. **تطبيق موبايل:** React Native أو Capacitor

### أدوات AI مجانية للربط:

- **Ollama:** تشغيل نماذج محلية (Llama2, Mistral)
- **Free AI APIs:** مثل Groq, Together.ai
- **Self-hosted:** إذا كان لديك GPU

---

## الأوامر المساعدة

```javascript
// تصدير البيانات
const data = await Storage.exportData();
console.log(JSON.stringify(data, null, 2));

// استيراد البيانات
await Storage.importData(data);

// إعادة تعيين كل شيء
await Storage.clearAll();

// تسجيل حدث
await Storage.logAction({
  action: 'task_completed',
  planId: 'swim',
  taskId: 'task-1'
});
```

---

## نصائح للتصميم

### الألوان:
- `--bg: #050508` - الخلفية
- `--text: #f4f4f5` - النص
- `--orange: #f59e0b` - البرتقالي الرئيسي
- `--green: #22c55e` - الأخضر (إكمال)
- `--purple: #a78bfa` - البنفسجي (B2)

### الخطوط:
- `Inter` - للنص الإنجليزي
- `Tajawal` - للنص العربي

### الأيقونات:
- 🏊 السباحة
- 💪 تصحيح الجسم
- 📚 الألمانية
- ✓ إكمال
- 🔄 مزامنة

---

## حل المشاكل

### المشكلة: التطبيق لا يعمل بدون إنترنت
**الحل:** تأكد من تسجيل Service Worker في `sw.js`

### المشكلة: المزامنة لا تعمل
**الحل:** تحقق من Supabase URL و anon key

### المشكلة: البيانات تضيع
**الحل:** استخدم `Storage.exportData()` للنسخ الاحتياطي

### المشكلة: الأداء بطيء
**الحل:** استخدم `throttle` أو `debounce` للتحديثات المتكررة

---

##angelog

### v1.1.0
- إضافة PWA (تطبيق قابل للتثبيت)
- نظام جدولة ذكي للمهام المتأخرة
- IndexedDB للتخزين المحلي
- توثيق شامل

### v1.0.0
- الإصدار الأولي
- خطابات: Swimming, Body, B2
- Supabase sync أساسي