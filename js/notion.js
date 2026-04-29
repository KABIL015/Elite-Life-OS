class NotionReader {
  static API_BASE = 'https://api.notion.com/v1';
  static VERSION = '2022-06-28';

  static getHeaders(apiKey) {
    return {
      'Authorization': `Bearer ${apiKey}`,
      'Notion-Version': this.VERSION,
      'Content-Type': 'application/json'
    };
  }

  static async getUser(apiKey) {
    const response = await fetch(`${this.API_BASE}/users/me`, {
      headers: this.getHeaders(apiKey)
    });
    return response.json();
  }

  static async search(apiKey, query = '', filterType = 'page') {
    const body = {
      query: query,
      sort: { direction: 'descending', timestamp: 'last_edited_time' }
    };
    if (filterType) {
      body.filter = { property: 'object', value: filterType };
    }

    const response = await fetch(`${this.API_BASE}/search`, {
      method: 'POST',
      headers: this.getHeaders(apiKey),
      body: JSON.stringify(body)
    });
    return response.json();
  }

  static async getPage(pageId, apiKey) {
    const response = await fetch(`${this.API_BASE}/pages/${pageId}`, {
      headers: this.getHeaders(apiKey)
    });
    return response.json();
  }

  static async getPageContent(pageId, apiKey) {
    const response = await fetch(`${this.API_BASE}/blocks/${pageId}/children`, {
      headers: this.getHeaders(apiKey)
    });
    return response.json();
  }

  static async getDatabase(databaseId, apiKey, query = {}) {
    const response = await fetch(`${this.API_BASE}/databases/${databaseId}/query`, {
      method: 'POST',
      headers: this.getHeaders(apiKey),
      body: JSON.stringify(query)
    });
    return response.json();
  }

  static extractTextFromRichText(richText) {
    if (!richText || !Array.isArray(richText)) return '';
    return richText.map(t => t.plain_text || '').join('');
  }

  static extractPropertyValue(property) {
    switch (property.type) {
      case 'title':
      case 'rich_text':
        return this.extractTextFromRichText(property[property.type]);
      case 'number':
        return property.number;
      case 'checkbox':
        return property.checkbox;
      case 'select':
        return property.select?.name || null;
      case 'multi_select':
        return property.multi_select?.map(s => s.name) || [];
      case 'date':
        return property.date?.start || null;
      case 'url':
        return property.url || null;
      case 'email':
        return property.email || null;
      case 'phone_number':
        return property.phone_number || null;
      default:
        return null;
    }
  }

  static extractPageProperties(page) {
    const properties = {};
    if (page.properties) {
      Object.entries(page.properties).forEach(([key, value]) => {
        properties[key] = this.extractPropertyValue(value);
      });
    }
    return properties;
  }

  static async getAllUserData(apiKey) {
    const accounts = Accounts.getAccounts();
    const notionKey = accounts.notion?.apiKey || apiKey;

    try {
      const searchResults = await this.search(notionKey, '', 'page');
      const pages = [];

      for (const result of (searchResults.results || []).slice(0, 20)) {
        if (result.object === 'page') {
          const content = await this.getPageContent(result.id, notionKey);
          const properties = this.extractPageProperties(result);
          pages.push({
            id: result.id,
            title: properties.title || properties.Name || properties.name || 'Untitled',
            properties,
            content: content.results || [],
            lastEdited: result.last_edited_time
          });
        }
      }

      return {
        success: true,
        pages,
        total: pages.length
      };
    } catch (err) {
      return {
        success: false,
        error: err.message
      };
    }
  }

  static formatContentBlock(block) {
    switch (block.type) {
      case 'paragraph':
        return { type: 'text', content: this.extractTextFromRichText(block.paragraph?.rich_text) };
      case 'heading_1':
        return { type: 'h1', content: this.extractTextFromRichText(block.heading_1?.rich_text) };
      case 'heading_2':
        return { type: 'h2', content: this.extractTextFromRichText(block.heading_2?.rich_text) };
      case 'heading_3':
        return { type: 'h3', content: this.extractTextFromRichText(block.heading_3?.rich_text) };
      case 'bulleted_list_item':
        return { type: 'bullet', content: this.extractTextFromRichText(block.bulleted_list_item?.rich_text) };
      case 'numbered_list_item':
        return { type: 'number', content: this.extractTextFromRichText(block.numbered_list_item?.rich_text) };
      case 'to_do':
        return { type: 'todo', content: this.extractTextFromRichText(block.to_do?.rich_text), checked: block.to_do?.checked };
      case 'code':
        return { type: 'code', content: this.extractTextFromRichText(block.code?.rich_text), language: block.code?.language };
      case 'quote':
        return { type: 'quote', content: this.extractTextFromRichText(block.quote?.rich_text) };
      case 'callout':
        return { type: 'callout', content: this.extractTextFromRichText(block.callout?.rich_text), icon: block.callout?.icon?.emoji };
      case 'image':
        return { type: 'image', url: block.image?.file?.url || block.image?.external?.url };
      default:
        return null;
    }
  }

  static async askNotionAboutPage(pageId, question, apiKey) {
    const page = await this.getPage(pageId, apiKey);
    const content = await this.getPageContent(pageId, apiKey);
    const properties = this.extractPageProperties(page);
    
    const blocksText = content.results
      .map(b => this.formatContentBlock(b))
      .filter(b => b && b.content)
      .map(b => `[${b.type}] ${b.content}`)
      .join('\n');

    const prompt = `
الصفحة: ${properties.title || 'بدون عنوان'}
المحتوى:
${blocksText}

السؤال: ${question}

أجب بناءً على محتوى هذه الصفحة فقط.
`;

    return await AI.sendToAI(prompt, 'أنت مساعد ذكي يقرأ ملاحظات Notion ويجيب على الأسئلة.');
  }
}

const Notion = NotionReader;

async function syncNotionData() {
  const accounts = Accounts.getAccounts();
  if (!accounts.notion?.connected) {
    return { success: false, error: 'Notion غير متصل' };
  }

  const result = await Notion.getAllUserData(accounts.notion.apiKey);
  if (result.success) {
    ls.set('notion_cached_data', { data: result, timestamp: Date.now() });
  }
  return result;
}

async function searchNotionPages(query) {
  const accounts = Accounts.getAccounts();
  if (!accounts.notion?.connected) {
    return { success: false, error: 'Notion غير متصل' };
  }

  return await Notion.search(accounts.notion.apiKey, query);
}

window.NotionReader = NotionReader;
window.Notion = Notion;
window.syncNotionData = syncNotionData;
window.searchNotionPages = searchNotionPages;