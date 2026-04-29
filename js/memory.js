(function () {
  const MEM_KEY = 'lifeos_memory_v1';
  const DEFAULT_PROFILE_MEMORIES = [
    {
      title: 'ملف شخصي سريع',
      content: 'عبد الرحمن، 20 سنة، من دمنهور مصر، وخط سيره الأساسي هو الدراسة والانتقال لألمانيا.',
      tags: ['profile', 'identity'],
      source: 'bundled-profile'
    },
    {
      title: 'اللغة وطريقة التواصل',
      content: 'يفضل العربية المصرية بشكل مباشر وعملي. لا يحب اللف الكثير ولا المجاملة الزائدة، ولو السؤال غامض الأفضل طلب توضيح قصير.',
      tags: ['communication'],
      source: 'bundled-profile'
    },
    {
      title: 'التعليم والعمل',
      content: 'درس فصلًا واحدًا في Pharos ثم ترك الجامعة. غير موظف حاليًا، وتجربة MG Consultancy سببت له تعطيلًا وعدم ثقة.',
      tags: ['education', 'work'],
      source: 'bundled-profile'
    },
    {
      title: 'مسار ألمانيا',
      content: 'الهدف هو Studienkolleg TI-Kurs ثم FH Mechatronics، مع تفضيل واضح لغرب ألمانيا على الشرق.',
      tags: ['germany', 'study'],
      source: 'bundled-profile'
    },
    {
      title: 'الخطة الطويلة',
      content: 'الهدف البعيد: Mechatronics ثم التخصص لاحقًا في AI والوصول إلى إقامة دائمة ثم الجنسية الألمانية.',
      tags: ['germany', 'goal', 'ai'],
      source: 'bundled-profile'
    },
    {
      title: 'الألماني',
      content: 'بدأ الألماني في سبتمبر 2025. عنده B1 retake يوم 10 مايو 2026، والهدف B2 في سبتمبر 2026 بالقاهرة.',
      tags: ['german', 'exam'],
      source: 'bundled-profile'
    },
    {
      title: 'طريقة دراسة الألماني',
      content: 'المنهج المفضل: الدرس ثم استخراج المفردات ثم تحليلها بالذكاء الاصطناعي، مع تفضيل الألماني الواقعي اليومي وليس textbook German.',
      tags: ['german', 'study'],
      source: 'bundled-profile'
    },
    {
      title: 'الصحة الأساسية',
      content: 'بعد جراحة دوالي ثانية في سبتمبر 2025 ما زالت هناك متابعة وتعافٍ مستمر، مع IBS-like symptoms مرتبطة بالضغط.',
      tags: ['health'],
      source: 'bundled-profile'
    },
    {
      title: 'قيود الرياضة',
      content: 'الممنوع: الأثقال الثقيلة وValsalva. المسموح والأنسب: السباحة، الكاليستنكس الخفيفة، والكارديو الخفيف.',
      tags: ['health', 'training'],
      source: 'bundled-profile'
    },
    {
      title: 'الأكل والمكملات',
      content: 'الأشياء المزعجة أو الممنوعة: raw onion, raw garlic, cauliflower, beans، وWhey Concentrate، مع تقليل المقليات والحار.',
      tags: ['health', 'ibs', 'diet'],
      source: 'bundled-profile'
    },
    {
      title: 'أسلوب التفكير',
      content: 'يميل للتحقق المستقل، ولا يحب التخمين أو الاعتماد الأعمى على آراء الناس. يفضل جوابًا واضحًا ومدعومًا.',
      tags: ['thinking', 'research'],
      source: 'bundled-profile'
    },
    {
      title: 'حدود شخصية',
      content: 'يتجنب السياسة والدين افتراضيًا، ويحب الصراحة والوضوح والنتيجة العملية.',
      tags: ['preferences'],
      source: 'bundled-profile'
    }
  ];

  const escapeHtml = (value) => String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const textContent = (node) => String(node?.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();

  const slugifyTag = (value) => String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

  function buildMemory(seed, index) {
    const now = Date.now() + index;
    return {
      id: `mem_${now}_${index}`,
      title: seed.title || '',
      content: seed.content || '',
      tags: Array.isArray(seed.tags) ? seed.tags.filter(Boolean) : [],
      source: seed.source || '',
      createdAt: seed.createdAt || now,
      updatedAt: seed.updatedAt || now
    };
  }

  function fingerprint(memory) {
    return `${memory.title || ''}::${memory.content || ''}`.trim();
  }

  function normalizeParsedMemories(memories) {
    const seen = new Set();
    return memories
      .map(memory => ({
        title: String(memory?.title || '').trim(),
        content: String(memory?.content || '').trim(),
        tags: Array.isArray(memory?.tags) ? memory.tags.filter(Boolean) : [],
        source: String(memory?.source || '').trim()
      }))
      .filter(memory => memory.title || memory.content)
      .filter(memory => {
        const key = fingerprint(memory);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }

  function parseProfileHtml(text, fileName) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const memories = [];

    const heroSub = textContent(doc.querySelector('.hero-sub'));
    const statLines = [...doc.querySelectorAll('.hero-stats .stat-box')]
      .map(box => {
        const label = textContent(box.querySelector('.stat-label'));
        const value = textContent(box.querySelector('.stat-num'));
        return label && value ? `${label}: ${value}` : '';
      })
      .filter(Boolean);

    if (heroSub || statLines.length) {
      memories.push({
        title: 'Profile Snapshot',
        content: [heroSub, ...statLines].filter(Boolean).join('\n'),
        tags: ['profile', 'snapshot'],
        source: fileName
      });
    }

    [...doc.querySelectorAll('.section')].forEach(section => {
      const sectionTitle = textContent(section.querySelector('.section-header h2')) || section.id || 'Profile Section';
      const sectionTag = slugifyTag(section.id || sectionTitle) || 'profile';

      [...section.querySelectorAll('.card')].forEach(card => {
        const cardTitle = textContent(card.querySelector('.card-head')) || sectionTitle;
        const rows = [...card.querySelectorAll('.row')]
          .map(row => {
            const key = textContent(row.querySelector('.row-k'));
            const value = textContent(row.querySelector('.row-v'));
            if (key && value) return `${key}: ${value}`;
            return textContent(row);
          })
          .filter(Boolean);

        if (rows.length) {
          memories.push({
            title: `${sectionTitle} — ${cardTitle}`,
            content: rows.join('\n'),
            tags: [sectionTag, slugifyTag(cardTitle)],
            source: fileName
          });
        }
      });

      [...section.querySelectorAll('.rule-block')].forEach((block, index) => {
        const label = textContent(block.querySelector('strong')).replace(/:$/, '') || `Rule ${index + 1}`;
        const content = textContent(block);
        if (!content) return;
        memories.push({
          title: `${sectionTitle} — ${label}`,
          content,
          tags: [sectionTag, 'rule'],
          source: fileName
        });
      });

      [...section.querySelectorAll('.tl-item')].forEach(item => {
        const date = textContent(item.querySelector('.tl-date'));
        const title = textContent(item.querySelector('.tl-title'));
        const desc = textContent(item.querySelector('.tl-desc'));
        if (!title) return;
        memories.push({
          title: `${sectionTitle} — ${title}`,
          content: [date, desc].filter(Boolean).join('\n'),
          tags: [sectionTag, 'timeline'],
          source: fileName
        });
      });
    });

    return normalizeParsedMemories(memories);
  }

  function parseJsonMemories(text, fileName) {
    const data = JSON.parse(text);
    if (Array.isArray(data)) {
      return normalizeParsedMemories(data.map((item, index) => {
        if (item && typeof item === 'object') {
          return {
            title: item.title || item.name || `${fileName} #${index + 1}`,
            content: item.content || item.text || JSON.stringify(item, null, 2),
            tags: item.tags || ['json'],
            source: fileName
          };
        }
        return {
          title: `${fileName} #${index + 1}`,
          content: String(item),
          tags: ['json'],
          source: fileName
        };
      }));
    }

    if (data && typeof data === 'object') {
      return normalizeParsedMemories(Object.entries(data).map(([key, value]) => ({
        title: key,
        content: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
        tags: ['json'],
        source: fileName
      })));
    }

    return [];
  }

  function parsePlainTextMemories(text, fileName) {
    const blocks = text
      .split(/\n\s*\n/g)
      .map(block => block.trim())
      .filter(Boolean);

    return normalizeParsedMemories(blocks.map((block, index) => {
      const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const firstLine = lines[0] || `${fileName} #${index + 1}`;
      const title = firstLine.length <= 72 && lines.length > 1
        ? firstLine
        : `${fileName} #${index + 1}`;
      const content = firstLine.length <= 72 && lines.length > 1
        ? lines.slice(1).join('\n')
        : block;

      return {
        title,
        content,
        tags: ['text-import'],
        source: fileName
      };
    }));
  }

  function parseImportedMemories(text, fileName) {
    const name = String(fileName || 'imported-file').trim() || 'imported-file';
    const lowerName = name.toLowerCase();

    if (/<html[\s>]/i.test(text) || lowerName.endsWith('.html') || lowerName.endsWith('.htm')) {
      return parseProfileHtml(text, name);
    }

    if (lowerName.endsWith('.json')) {
      return parseJsonMemories(text, name);
    }

    return parsePlainTextMemories(text, name);
  }

  function getMemoryAccent(memory) {
    const tags = Array.isArray(memory.tags) ? memory.tags : [];
    if (tags.some(tag => /german|study|exam/i.test(tag))) {
      return { icon: '🇩🇪', color: '#a78bfa' };
    }
    if (tags.some(tag => /health|training|diet|ibs/i.test(tag))) {
      return { icon: '💚', color: '#22c55e' };
    }
    if (tags.some(tag => /profile|identity|preferences/i.test(tag))) {
      return { icon: '👤', color: '#60a5fa' };
    }
    return { icon: '🧠', color: '#f59e0b' };
  }

  function renderMemoryItem(memory) {
    const accent = getMemoryAccent(memory);
    const tags = Array.isArray(memory.tags) ? memory.tags.slice(0, 3) : [];
    const source = memory.source || 'local-memory';

    return `
      <button
        type="button"
        class="memory-record glow"
        onclick="showMemoryDetails('${memory.id}')"
        style="--memory-accent:${accent.color}"
      >
        <div class="memory-record-head">
          <div class="memory-record-icon">${accent.icon}</div>
          <div class="memory-record-copy">
            <strong class="memory-record-title">${escapeHtml(memory.title || 'Untitled')}</strong>
            <span class="memory-record-source">${escapeHtml(source)}</span>
          </div>
        </div>
        <div class="memory-record-meta">
          <span>${new Date(memory.updatedAt || memory.createdAt).toLocaleDateString('ar-EG')}</span>
          <span>اضغط لعرض التفاصيل</span>
        </div>
        <div class="memory-tags-row">
          ${tags.length ? tags.map(tag => `<span class="memory-chip">#${escapeHtml(tag)}</span>`).join('') : `<span class="memory-chip muted">memory</span>`}
        </div>
      </button>
    `;
  }

  class MemoryStore {
    static async init() {
      if (!localStorage.getItem(MEM_KEY)) {
        const seeded = DEFAULT_PROFILE_MEMORIES.map((item, index) => buildMemory(item, index));
        localStorage.setItem(MEM_KEY, JSON.stringify(seeded));
      }
      return Promise.resolve();
    }

    static async getAll() {
      try {
        const raw = localStorage.getItem(MEM_KEY);
        return JSON.parse(raw || '[]');
      } catch {
        return [];
      }
    }

    static async saveAll(memories) {
      localStorage.setItem(MEM_KEY, JSON.stringify(memories));
      return memories;
    }

    static async mergeMemories(memories) {
      const current = await this.getAll();
      const seen = new Set(current.map(fingerprint));
      const additions = [];

      memories.forEach((memory, index) => {
        const normalized = buildMemory(memory, current.length + additions.length + index);
        const key = fingerprint(normalized);
        if (seen.has(key)) return;
        seen.add(key);
        additions.push(normalized);
      });

      const next = [...current, ...additions];
      await this.saveAll(next);
      return { added: additions.length, total: next.length };
    }

    static async clearAll() {
      await this.saveAll([]);
      return true;
    }

    static async importDefaultProfile() {
      return this.mergeMemories(DEFAULT_PROFILE_MEMORIES);
    }

    static async importFromText(text, fileName) {
      const parsed = parseImportedMemories(text, fileName);
      if (!parsed.length) {
        throw new Error('لم أستطع استخراج أي معلومات مفيدة من الملف');
      }
      return this.mergeMemories(parsed);
    }
  }

  function buildMemoryListHtml(memories) {
    const listHtml = memories.length
      ? `<div class="memory-grid">${memories.map(renderMemoryItem).join('')}</div>`
      : `
        <div class="card glow memory-item" style="margin-top:12px">
          <div class="card-body" style="padding:16px">
            <strong>لا توجد ذكريات محفوظة بعد</strong>
            <p class="meta" style="margin-top:8px">
              استورد ملف البروفايل، والبرنامج سيقرأ الأقسام والحقائق ويخزنها تلقائيًا.
            </p>
          </div>
        </div>
      `;

    return listHtml;
  }

  function buildMemoryPanelMarkup(memories, targetId) {
    const embedded = targetId !== 'memory';
    const inputId = `${targetId}-memory-import-file`;
    const listHtml = buildMemoryListHtml(memories);
    const headerHtml = embedded ? `
      <div class="memory-toolbar">
        <p class="meta">
          الذكريات ظهرت ككروت. اضغط أي عنصر لفتح التفاصيل الكاملة.
        </p>
        <div class="memory-toolbar-actions row" style="margin-top:14px;gap:8px;flex-wrap:wrap">
          <button class="btn green" onclick="triggerMemoryFilePicker('${inputId}')">استيراد ملف بروفايل</button>
          <button class="btn" onclick="restoreDefaultProfileMemory('${targetId}')">استيراد البروفايل الأساسي</button>
          <button class="btn red" onclick="clearAllMemory('${targetId}')">مسح الكل</button>
          <span class="memory-count-pill">عدد الذكريات: <b>${memories.length}</b></span>
        </div>
      </div>
    ` : `
      <div class="card glow enhanced">
        <div class="card-body" style="padding:16px">
          <div class="memory-section-header">
            <div>
              <h3 class="h3">Memory</h3>
              <p class="meta" style="margin-top:8px">
                استورد ملف بروفايل HTML/JSON/TXT/MD وسيتم تحويل محتواه تلقائيًا لذكريات محفوظة تحت المفتاح <code>${MEM_KEY}</code>.
              </p>
            </div>
            <div class="meta memory-count">
              عدد الذكريات الحالية: <b>${memories.length}</b>
            </div>
          </div>
          <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap">
<button class="btn green" onclick="triggerMemoryFilePicker('${inputId}')">استيراد ملف بروفايل</button>
          <button class="btn red" onclick="clearAllMemory('${targetId}')">مسح الكل</button>
            <button class="btn" onclick="restoreDefaultProfileMemory('${targetId}')">استيراد البروفايل الأساسي</button>
          </div>
        </div>
      </div>
    `;

    return `
      <div class="memory-shell ${embedded ? 'embedded' : 'standalone'}">
        ${headerHtml}
        <input
          type="file"
          id="${inputId}"
          accept=".html,.htm,.json,.txt,.md"
          style="display:none"
          onchange="handleMemoryImport(this, '${targetId}')"
        >
        <div id="${targetId}-memory-list" class="memory-list">${listHtml}</div>
      </div>
    `;
  }

  async function renderMemoryPanel(targetId = 'memory') {
    await MemoryStore.init();
    const memories = await MemoryStore.getAll();
    const container = document.getElementById(targetId);
    if (!container) return;

    container.innerHTML = buildMemoryPanelMarkup(memories, targetId);
  }

  async function refreshEmbeddedMemoryCount() {
    const countEl = document.getElementById('settings-memory-count');
    if (!countEl) return;
    const memories = await MemoryStore.getAll();
    countEl.textContent = String(memories.length);
  }

  async function showMemoryDetails(memoryId) {
    const memories = await MemoryStore.getAll();
    const memory = memories.find(item => item.id === memoryId);
    if (!memory) {
      alert('❌ لم أجد هذه الذاكرة');
      return;
    }

    const tags = Array.isArray(memory.tags) && memory.tags.length
      ? memory.tags.map(tag => `<span class="memory-chip">#${escapeHtml(tag)}</span>`).join('')
      : `<span class="memory-chip muted">memory</span>`;
    const modalContainer = document.getElementById('modal-container');
    if (!modalContainer) return;

    modalContainer.innerHTML = `
      <div class="modal-overlay" onclick="closeModal()"></div>
      <div class="modal modal-wide memory-detail-modal">
        <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:16px">
          <div>
            <h3 style="margin:0">${escapeHtml(memory.title || 'Memory')}</h3>
            <p class="meta" style="margin-top:8px">
              ${escapeHtml(memory.source || 'local-memory')} · ${new Date(memory.updatedAt || memory.createdAt).toLocaleString('ar-EG')}
            </p>
          </div>
          <button class="btn" type="button" onclick="closeModal()">إغلاق</button>
        </div>
        <div class="memory-detail-tags">${tags}</div>
        <div class="memory-detail-body">${escapeHtml(memory.content).replace(/\n/g, '<br>')}</div>
      </div>
    `;
  }

  function triggerMemoryFilePicker(inputId = 'memory-memory-import-file') {
    document.getElementById(inputId)?.click();
  }

  async function handleMemoryImport(input, targetId = 'memory') {
    const file = input?.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const result = await MemoryStore.importFromText(text, file.name);
      await renderMemoryPanel(targetId);
      await refreshEmbeddedMemoryCount();
      alert(`✅ تم استيراد الملف بنجاح\n\nتمت إضافة ${result.added} ذاكرة جديدة.`);
    } catch (err) {
      alert(`❌ فشل الاستيراد: ${err.message}`);
    } finally {
      input.value = '';
    }
  }

  async function restoreDefaultProfileMemory(targetId = 'memory') {
    const result = await MemoryStore.importDefaultProfile();
    await renderMemoryPanel(targetId);
    await refreshEmbeddedMemoryCount();
    alert(result.added > 0
      ? `✅ تمت إضافة ${result.added} ذكريات أساسية من البروفايل`
      : 'ℹ️ البروفايل الأساسي موجود بالفعل');
  }

  async function clearAllMemory(targetId = 'memory') {
    if (!confirm('هل أنت متأكد من مسح كل الذكريات؟ لا يمكن التراجع.')) return;
    await MemoryStore.clearAll();
    await renderMemoryPanel(targetId);
    await refreshEmbeddedMemoryCount();
    alert('✅ تم مسح كل الذكريات');
  }

  window.MemoryStore = MemoryStore;
  window.renderMemoryPanel = renderMemoryPanel;
  window.triggerMemoryFilePicker = triggerMemoryFilePicker;
  window.handleMemoryImport = handleMemoryImport;
  window.restoreDefaultProfileMemory = restoreDefaultProfileMemory;
  window.clearAllMemory = clearAllMemory;
  window.showMemoryDetails = showMemoryDetails;
})();
