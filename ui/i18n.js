// GTA 6 HQ: the interface in the reader's language.
//
// The pages are written in English. When another language is chosen, every piece of interface
// text that appears on the page (and the title, aria-label, placeholder and alt attributes) is
// looked up in that language's table, ui/lang/<code>.js, and replaced. A watcher does it for
// whatever the pages draw later, before it is painted, so no page needs to know about it.
//
// Text with no entry in the table stays in English. That includes the encyclopedia's own
// entries (names, summaries, sources), which are not translated. Numbers inside a sentence are
// matched too: "12 of 130 found" is looked up as "{0} of {1} found".
//
// Anything inside an element with translate="no" (the reader's own notes, the language names)
// is left alone. Loaded first, before the other scripts.
(function () {
  /** code, the name in its own language, the name in English, writing direction. */
  const LANGS = [
    ['en', 'English', 'English', 'ltr'],
    ['zh', '中文（简体）', 'Chinese (Simplified)', 'ltr'],
    ['hi', 'हिन्दी', 'Hindi', 'ltr'],
    ['es', 'Español', 'Spanish', 'ltr'],
    ['ar', 'العربية', 'Arabic', 'rtl'],
    ['fr', 'Français', 'French', 'ltr'],
    ['bn', 'বাংলা', 'Bengali', 'ltr'],
    ['pt', 'Português (Brasil)', 'Portuguese', 'ltr'],
    ['id', 'Bahasa Indonesia', 'Indonesian', 'ltr'],
    ['ur', 'اردو', 'Urdu', 'rtl'],
    ['ru', 'Русский', 'Russian', 'ltr'],
  ];
  const CODES = new Set(LANGS.map(([c]) => c));
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT', 'svg', 'SVG']);
  const NUMBER = /\d[\d,.]*/g;

  let code = 'en';
  let table = null;
  /** What each text node or attribute said in English, and what was last written into it. */
  const textEnglish = new WeakMap();
  const textWritten = new WeakMap();
  const attrEnglish = new WeakMap();
  /** Collecting: every piece of English text seen with no entry (for building the tables). */
  const missing = new Map();
  let collecting = false;
  const loaded = {};

  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const hasWords = (s) => /\p{L}{2}/u.test(s);

  /**
   * Entries with blanks ("Open {0}", "{0}: shown on the map") as patterns, filed under the first
   * three letters of the text they start with, or the last three they end with when they start
   * with a blank, so a piece of text is only tried against the few that could fit it.
   */
  let byStart = new Map();
  let byEnd = new Map();
  function makePatterns() {
    byStart = new Map();
    byEnd = new Map();
    for (const key of Object.keys(table || {})) {
      if (!/\{\d+\}/.test(key)) continue;
      const parts = key.split(/\{(\d+)\}/);
      const literals = parts.filter((_, i) => i % 2 === 0);
      const order = parts.filter((_, i) => i % 2 === 1);
      if (literals.join('').replace(/\W/g, '').length < 3) continue;
      const rx = new RegExp(`^${literals.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`, 's');
      const p = { rx, order, key };
      const [first] = literals;
      const last = literals[literals.length - 1];
      if (first.length >= 3) { const k = first.slice(0, 3); (byStart.get(k) || byStart.set(k, []).get(k)).push(p); } else if (last.length >= 3) { const k = last.slice(-3); (byEnd.get(k) || byEnd.set(k, []).get(k)).push(p); }
    }
  }

  function fromPattern(key) {
    for (const list of [byStart.get(key.slice(0, 3)), byEnd.get(key.slice(-3))]) {
      for (const p of list || []) {
        const m = p.rx.exec(key);
        if (!m) continue;
        const filled = {};
        p.order.forEach((n, i) => { const v = m[i + 1]; filled[n] = Object.hasOwn(table, v) ? table[v] : v; });
        return table[p.key].replace(/\{(\d+)\}/g, (all, n) => filled[n] ?? all);
      }
    }
    return null;
  }

  /** The text in the current language, or null when there is none. */
  function lookup(english) {
    const key = norm(english);
    if (!key || !hasWords(key)) return null;
    if (table) {
      if (Object.hasOwn(table, key)) return table[key];
      if (/\d/.test(key)) {
        const nums = [];
        const pattern = key.replace(NUMBER, (n) => `{${nums.push(n) - 1}}`);
        if (Object.hasOwn(table, pattern)) return table[pattern].replace(/\{(\d+)\}/g, (m, i) => nums[i] ?? m);
      }
      const found = fromPattern(key);
      if (found != null) return found;
    }
    if (collecting) missing.set(key, (missing.get(key) || 0) + 1);
    return null;
  }

  /** The same text with `english` swapped for its translation, keeping the spaces around it. */
  function swap(english) {
    const found = lookup(english);
    if (found == null) return null;
    const lead = english.match(/^\s*/)[0];
    const trail = english.match(/\s*$/)[0];
    return lead + found + trail;
  }

  function leftAlone(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (SKIP.has(e.nodeName) || e.isContentEditable || e.getAttribute('translate') === 'no') return true;
    }
    return false;
  }

  function doText(node) {
    const now = node.data;
    if (textWritten.get(node) === now) return; // our own writing
    textEnglish.set(node, now);
    if (code === 'en' && !collecting) return;
    if (!node.parentElement || leftAlone(node.parentElement)) return;
    const out = swap(now);
    if (out != null && out !== now) { textWritten.set(node, out); node.data = out; }
  }

  function doAttrs(el) {
    if (!el.hasAttribute || leftAlone(el)) return;
    let saved = attrEnglish.get(el);
    for (const name of ATTRS) {
      const now = el.getAttribute(name);
      if (now == null) continue;
      if (saved?.[`w:${name}`] === now) continue;
      saved ||= {};
      saved[name] = now;
      if (code === 'en' && !collecting) continue;
      const out = swap(now);
      if (out != null && out !== now) { saved[`w:${name}`] = out; el.setAttribute(name, out); }
    }
    if (saved) attrEnglish.set(el, saved);
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (leftAlone(root)) return; doAttrs(root); }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && (SKIP.has(n.nodeName) || n.getAttribute('translate') === 'no') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 3) doText(n); else doAttrs(n);
    }
  }

  const watcher = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(walk);
      else if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
    }
  });

  /** Put every piece of text back to its English, then translate it all again. */
  function redo() {
    const all = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = all.currentNode; n; n = all.nextNode()) {
      if (n.nodeType === 3) {
        const en = textEnglish.get(n);
        if (en != null && textWritten.get(n) === n.data && n.data !== en) n.data = en;
        textWritten.delete(n);
      } else {
        const saved = attrEnglish.get(n);
        if (saved) for (const name of ATTRS) if (saved[name] != null && saved[`w:${name}`] === n.getAttribute(name)) n.setAttribute(name, saved[name]);
        attrEnglish.delete(n);
      }
    }
    walk(document.documentElement);
    const title = swap('GTA 6 HQ');
    if (title) document.title = title;
  }

  function loadTable(c) {
    if (c === 'en') return Promise.resolve(null);
    if (loaded[c]) return loaded[c];
    loaded[c] = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = `/lang/${c}.js`;
      s.onload = () => resolve((window.HQ_LANGS || {})[c] || null);
      s.onerror = () => resolve(null);
      document.head.append(s);
    });
    return loaded[c];
  }

  /** The language to use when the reader has not chosen one: the system's, if it is offered. */
  function systemLanguage() {
    for (const tag of navigator.languages || [navigator.language || 'en']) {
      const c = String(tag).toLowerCase().split('-')[0];
      if (CODES.has(c)) return c;
    }
    return 'en';
  }

  /** Switch the interface to `wanted` ('' or null: the system's language). */
  async function use(wanted) {
    const c = CODES.has(wanted) ? wanted : systemLanguage();
    const t = await loadTable(c);
    code = t ? c : 'en';
    table = t;
    makePatterns();
    const root = document.documentElement;
    root.lang = code === 'zh' ? 'zh-Hans' : code === 'pt' ? 'pt-BR' : code;
    root.dir = LANGS.find(([x]) => x === code)[3];
    redo();
    document.dispatchEvent(new CustomEvent('language-changed', { detail: { code } }));
    return code;
  }

  watcher.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  window.I18n = {
    LANGS,
    use,
    current: () => code,
    rtl: () => document.documentElement.dir === 'rtl',
    /** The translation of one piece of English text (for text the page builds without the DOM). */
    t: (english) => (code === 'en' ? english : lookup(english) ?? english),
    /** Start recording English text that has no entry; read it back with missingText(). */
    collect(on = true) { collecting = on; if (on) walk(document.documentElement); },
    missingText: () => [...missing.entries()],
  };
}());
