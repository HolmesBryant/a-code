const sheet = new CSSStyleSheet();
          sheet.replaceSync(":host { --indent: 1; --line-number-color: gray; --wrap: pre; color-scheme: light dark; display: block; max-width: 100%; vertical-align: top;}:host([color-scheme=\"light\"]) { color-scheme: light;}:host([color-scheme=\"dark\"]) { color-scheme: dark;}:host([inline]) { /* height: 1rem; */ display: inline-block; vertical-align: middle;}section { display: inline-grid; gap: .5rem; grid-template-columns: max-content 1fr; width: 100%;}:host([inline]) section { display: block;}#content { margin: 0; font-family: \"Courier New\", monospace; tab-size: var(--indent); white-space: var(--wrap); overflow: auto; outline: none; text-align: left;}#line-numbers { margin: 0; color: var(--line-number-color); font-family: \"Courier New\", monospace; white-space: pre; text-align: right; user-select: none;}");

/**
 * @file a-code.js
 * @author Holmes Bryant <https://github.com/HolmesBryant>
 * @license GPL-3.0
 * @version 2.2
 */


/**
 * A custom element that normalizes indentation and (optionally) provides syntax highlighting for code snippets.
 *
 * Themeable via CSS Custom Properties (`--code-argument`, `--code-comment`, `--code-function`,
 * `--code-keyword`, `--code-number`, `--code-operator`, `--code-property`, `--code-string`,
 * `--code-variable`, `--code-tag`) or via the `palette` attribute/property.
 *
 * @class ACode
 * @extends {HTMLElement}
 */
class ACode extends HTMLElement {
  // -- Attributes --

  /** @private @type {string|null} */
  #file = null;

  /** @private @type {'text'|'binary'} */
  #fileType = 'text';

  /** @private @type {string|boolean} */
  #highlight = false;

  /** @private @type {boolean} */
  #inline = false;

  /** @private @type {number} */
  #indent = 1;

  /** @private @type {boolean} */
  #lineNumbers = false;

  /** @private @type {Object|string|null} */
  #palette = null;

  /** @private @type {boolean} */
  #rawMode = false;

  /** @private @type {string} */
  #wrap = 'pre';

  // -- Private --

  /** @private @type {AbortController|null} */
  #abortController = null;

  /** @private @type {boolean} */
  #connected = false;

  /** @private @type {HTMLElement|null} */
  #contentNode = null;

  /** @private @type {string|null} */
  #lastContent = null;

  /** @private @type {HTMLElement|null} */
  #lineNumberElem = null;

  /** @private @type {MutationObserver|null} */
  #observer = null;

  /** @private @type {number} */
  #updateId = 0;

  /** @private @type {number|undefined} */
  #updateTimeout;

  // -- Public --

  /**
   * The highlighter instance used for syntax highlighting.
   * @type {Highlighter|null}
   */
  highlighter = null;

  /**
   * Attributes to monitor for changes.
   * @type {string[]}
   */
  static observedAttributes = [
    "file",
    "file-type",
    "highlight",
    "inline",
    "indent",
    "line-numbers",
    "palette",
    "raw-mode",
    "wrap"
  ];

  /**
   * The HTML template for the shadow DOM.
   * @type {HTMLTemplateElement}
   */
  static template = document.createElement('template');

  static {
    this.template.innerHTML = `
    <section part="section">
      <pre id="line-numbers" part="line-numbers"></pre>
      <pre id="content" part="content"><slot></slot></pre>
    </section>
  `;
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.adoptedStyleSheets = [sheet];
  }

  // --- Lifecycle ---

  /**
   * Called when one of the observed attributes changes.
   *
   * @param {string} attr - The name of the attribute that changed.
   * @param {string|null} oldval - The previous value of the attribute.
   * @param {string|null} newval - The new value of the attribute.
   */
  attributeChangedCallback(attr, oldval, newval) {
    if (oldval === newval) return;

    switch (attr) {
      case 'file':
        this.#file = newval;
        if (this.#connected) this.#update();
        break;
      case 'file-type':
        this.#fileType = newval ?? 'text';
        if (this.#connected && this.#file) this.#update();
        break;
      case "highlight":
        newval = (newval === null || newval === 'false') ? false : (newval === '') ? 'html' : newval;
        this.#highlight = newval;
        this.#highlightCode(newval);
        break;
      case "inline":
        newval = newval !== 'false' && newval !== null;
        this.#inline = newval;
        this.#setInline(newval);
        break;
      case "indent": {
        const parsed = parseFloat(newval);
        newval = Number.isFinite(parsed) ? parsed : 1;
        this.#indent = newval;
        this.style.setProperty("--indent", String(newval));
        this.#notify('indent', newval);
        break;
      }
      case "line-numbers":
        newval = newval !== 'false' && newval !== null;
        this.#lineNumbers = newval;
        this.#setLineNumbers(newval);
        break;
      case "palette":
        this.#palette = newval;
        if (this.highlighter) this.highlighter.setPalette(newval);
        this.#notify('palette', newval);
        break;
      case 'raw-mode':
        this.#rawMode = this.hasAttribute(attr);
        if (this.#connected) this.#update();
        break;
      case 'wrap':
        this.#wrap = newval ?? 'pre';
        this.style.setProperty('--wrap', this.#wrap);
        this.#notify('wrap', this.#wrap);
        break;
    }
  }

  /**
   * Called when the element is added to the document.
   */
  connectedCallback() {
    if (!this.shadowRoot.hasChildNodes()) {
      this.shadowRoot.append(ACode.template.content.cloneNode(true));
    }

    this.#contentNode = this.shadowRoot.querySelector("#content");
    this.#lineNumberElem = this.shadowRoot.querySelector("#line-numbers");
    this.#abortController = new AbortController();
    this.#observer = new MutationObserver(() => this.#update());

    this.style.setProperty("--indent", String(this.#indent));
    this.#connected = true;
    this.#update();

    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  /**
   * Called when the element is removed from the document.
   */
  disconnectedCallback() {
    clearTimeout(this.#updateTimeout);
    this.#updateId++;

    if (this.#abortController) {
      this.#abortController.abort();
      this.#abortController = null;
    }

    if (this.#observer) {
      this.#observer.disconnect();
      this.#observer = null;
    }

    this.#destroyHighlights();
    this.highlighter = null;
    this.#lastContent = null;
    this.#contentNode = null;
    this.#lineNumberElem = null;
    this.#connected = false;
  }

  // --- Private ---

  #convertHTML(html) {
    const elem = document.createElement("textarea");
    elem.innerHTML = html;
    return elem.value;
  }

  #destroyHighlights() {
    if (!this.highlighter) return;
    try {
      this.highlighter.destroy();
    } catch (error) {
      console.error(error);
    }
    this.highlighter = null;
  }

  async #fetchFile(url, encoding = "utf-8") {
    const type = this.#fileType;

    try {
      const response = await fetch(url, { signal: this.#abortController?.signal });

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status} ${response.statusText}`);
      }

      if (type === 'text') return await response.text();

      const decoder = new TextDecoder(encoding, { fatal: false });
      const raw = typeof response.blob === "function"
        ? await response.blob()
        : await response.arrayBuffer();

      if (raw instanceof Blob) {
        const buffer = await raw.arrayBuffer();
        return decoder.decode(buffer);
      }

      if (raw instanceof ArrayBuffer || ArrayBuffer.isView(raw)) {
        return decoder.decode(raw);
      }

      throw new Error("Unsupported file type");
    } catch (error) {
      if (error.name === 'AbortError') return null;
      console.error("Failed to fetch file:", error);
      return null;
    }
  }

  #getContent() {
    const child = this.firstElementChild;
    if (child && child.localName === 'textarea') {
      return child.value.replace(/\\\//g, "/");
    }

    return this.#convertHTML(this.innerHTML);
  }

  #highlightCode(syntax = this.#highlight, palette = this.palette) {
    if (!this.#contentNode) return;
    if (this.highlighter) this.#destroyHighlights();
    if (syntax === 'false' || syntax === false) return;

    this.highlighter = new Highlighter(this, syntax, palette);

    try {
      const textNode = Array
        .from(this.#contentNode.childNodes)
        .find(n => n.nodeType === Node.TEXT_NODE);

      if (textNode) this.highlighter.highlight(textNode);
      this.#notify('highlight', this.#highlight);
    } catch (error) {
      console.error("Highlighting failed", error);
    }
  }

  #notify(property, value) {
    const binder = customElements.get('a-bind');
    if (binder) binder.update(this, property, value);
  }

  /**
   * Normalizes indentation by removing common leading whitespace.
   *
   * @param {string} string - The code snippet to normalize.
   * @returns {string} The normalized code snippet.
   */
  resetSpaces(string) {
    if (!string) return "";

    string = string.replace(/\r\n/g, '\n')
                   .replace(/^\n+/, '')
                   .trimEnd();

    string = string.replace(/\t/g, '  ');

    const lines = string.split("\n");
    const firstLineMatch = lines[0].match(/^[ ]*/);
    const baseIndent = firstLineMatch ? firstLineMatch[0].length : 0;

    return lines.map(line => {
      const cleanLine = line.replace(new RegExp(`^[ ]{0,${baseIndent}}`), '');
      return cleanLine.replace(/^[ ]+/g, (match) => '\t'.repeat(match.length));
    }).join("\n");
  }

  #setInline(value) {
    this.#inline = value;

    if (value === true) {
      this.style.setProperty('--wrap', 'nowrap');
      this.lineNumbers = false;
    } else {
      this.style.setProperty('--wrap', this.#wrap);
    }

    this.#notify('inline', this.#inline);
  }

  #setLineNumbers(value) {
    if (!this.#lineNumberElem || !this.#contentNode) return;

    if (value === true) {
      const lines = this.#contentNode.textContent.split(/\n/).length;
      const nums = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
      this.#lineNumberElem.textContent = nums;
      this.inline = false;
    } else {
      this.#lineNumberElem.textContent = "";
    }

    this.#notify('lineNumbers', value);
  }

  #update(delay = 10) {
    clearTimeout(this.#updateTimeout);
    const updateId = ++this.#updateId;

    this.#updateTimeout = setTimeout(async () => {
      if (!this.#contentNode) return;

      const rawContent = this.#file
        ? (await this.#fetchFile(this.#file)) ?? ''
        : this.#getContent();

      if (!this.#contentNode || updateId !== this.#updateId) return;

      const newContent = this.#rawMode ? rawContent : this.resetSpaces(rawContent);
      if (newContent === this.#lastContent) return;

      this.#lastContent = newContent;
      this.#contentNode.textContent = newContent;

      if (this.highlighter) this.#destroyHighlights();
      if (this.#lineNumbers) this.#setLineNumbers(true);

      if (this.#highlight) {
        requestAnimationFrame(() => {
          if (this.#connected && this.#highlight) this.#highlightCode();
        });
      }
    }, delay);
  }

  // --- Getters & Setters ---

  get file() { return this.#file; }
  set file(value) {
    if (value == null || value === '') this.removeAttribute('file');
    else this.setAttribute('file', value);
  }

  get fileType() { return this.#fileType; }
  set fileType(value) { this.setAttribute('file-type', value); }

  get inline() { return this.#inline; }
  set inline(value) {
    this.toggleAttribute('inline', value !== 'false' && Boolean(value));
  }

  get indent() { return this.#indent; }
  set indent(value) { this.setAttribute('indent', value); }

  get highlight() { return this.#highlight; }
  set highlight(value) {
    if (value == null || value === false) this.removeAttribute('highlight');
    else this.setAttribute('highlight', value);
  }

  get lineNumbers() { return this.#lineNumbers; }
  set lineNumbers(value) {
    this.toggleAttribute('line-numbers', value !== 'false' && Boolean(value));
  }

  get palette() { return this.#palette; }
  set palette(value) {
    if (value == null) {
      this.removeAttribute('palette');
      return;
    }
    if (value instanceof Map) {
      value = JSON.stringify([...value]);
    } else if (typeof value === 'object') {
      value = JSON.stringify(value);
    }
    this.setAttribute('palette', value);
  }

  get rawMode() { return this.#rawMode; }
  set rawMode(value) { this.toggleAttribute('raw-mode', !!value); }

  get value() { return this.#getContent(); }
  set value(val) {
    const newValue = val == null ? '' : String(val);
    if (this.#getContent() === newValue) return;

    const child = this.firstElementChild;
    if (child && child.localName === 'textarea') {
      child.value = newValue;
    } else {
      this.textContent = newValue;
    }

    this.#update(0);
    this.#notify('value', newValue);
  }

  get wrap() { return this.#wrap; }
  set wrap(value) { this.setAttribute('wrap', value); }
}

/**
 * Caches dynamically imported syntax definitions.
 * @type {Map<string, Object>}
 */
const syntaxCache = new Map();

/**
 * Handles syntax highlighting using the CSS Custom Highlight API and CSS Custom Properties.
 *
 * @class Highlighter
 */
class Highlighter {
  /** @private */ #syntax = null;
  /** @private */ #defs = {};
  /** @private */ #id;
  /** @private */ #palette = new Map();
  /** @private */ #hasCustomPalette = false;
  /** @private */ #style;
  /** @private */ #element;
  /** @private */ #textNode;
  /** @private */ #latestRequestId = 0;

  /**
   * Tracks CSS custom properties registered via `CSS.registerProperty`.
   * @private
   */
  static #registeredProps = new Set();

  /**
   * Default regular expressions for syntax tokens.
   * @private
   */
  #defaultSyntaxDefs = {
    argument: /(?<=\()[^)]+(?=\))/g,
    operator: /[>~+*|=^$]/g,
    property: /(?<!@)\b[\w-]+(?=:)/g,
    number: /[+-]?\b\d*\.?\d+(?:e[+-]?\d+)?(?:%|[a-z]{1,4})?\b/ig,
    tag: /<\/?[\w-]+|\/>|(?<=[\w"'])>/g,
    string: /(["'])(?:\\.|[^\\])*?\1/g,
    comment: /(<!--|\/\*)([\s\S]*?)(-->|\*\/)/g,
    keyword: /@[\w]+\b/g,
    variable: /--[\w\d]+-?[\w\d]*/g,
    function: /[\w-]+\s*(?=\()/g,
  };

  /**
   * Default fallback palette used when `--code-*` CSS custom properties are not set.
   * @private
   */
  #defaultPalette = new Map([
    ["argument", "light-dark(hsl(32, 93%, 40%), hsl(32, 93%, 66%))"],
    ["comment", "hsl(221, 12%, 69%)"],
    ["function", "hsl(210, 50%, 60%)"],
    ["keyword", "deeppink"],
    ["number", "light-dark(hsl(32, 93%, 50%), orange)"],
    ["operator", "red"],
    ["property", "orchid"],
    ["string", "light-dark(hsl(114, 31%, 40%), hsl(114, 31%, 68%))"],
    ["variable", "darkkhaki"],
    ["tag", "light-dark(indianred, salmon)"],
  ]);

  /**
   * @param {HTMLElement} element
   * @param {string|Object} syntax
   * @param {Map|Object|string|null} [palette]
   * @param {string} [id]
   */
  constructor(element, syntax, palette, id) {
    if (!(element instanceof HTMLElement)) {
      throw new Error("Element passed to Highlighter must be an HTML element");
    }
    this.#element = element;
    this.#syntax = syntax;
    this.#id = id || Math.random().toString(36).substring(2, 9);
    this.#style = new CSSStyleSheet();
    this.setPalette(palette);

    const shadow = element.shadowRoot || element.attachShadow({ mode: 'open' });
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, this.#style];
  }

  // --- Public Methods ---

  destroy() {
    this.#latestRequestId++;
    this.#deleteCssHighlights();

    if (this.#element && this.#element.shadowRoot) {
      this.#element.shadowRoot.adoptedStyleSheets =
        this.#element.shadowRoot.adoptedStyleSheets.filter(s => s !== this.#style);
    }

    this.#element = null;
    this.#textNode = null;
  }

  /**
   * Performs syntax highlighting on the specified text node.
   *
   * @async
   * @param {Node} textNode
   */
  async highlight(textNode) {
    if (textNode && textNode.nodeType !== Node.TEXT_NODE) {
      if (textNode.childNodes.length > 0) {
        textNode = Array.from(textNode.childNodes).find(n => n.nodeType === Node.TEXT_NODE);
      }
      if (!textNode) textNode = document.createTextNode("");
    }

    if (!(this.#textNode = textNode || this.#textNode)) return;
    const currentRequestId = ++this.#latestRequestId;
    const defs = await this.#getSyntaxDefs(this.#syntax);

    if (currentRequestId !== this.#latestRequestId || !this.#element || !this.#textNode) return;
    this.#defs = defs;
    this.#updateStyles();

    try {
      this.#doHighlights(this.#defs, this.#textNode);
    } catch (error) {
      console.error("Error highlighting code:", error);
    }
  }

  /**
   * Updates custom palette overrides.
   * Passing `null` or `'default'` removes `:host` overrides so external `--code-*` CSS custom properties inherit freely.
   *
   * @param {Map|Object|string|null} palette
   */
  setPalette(palette) {
    let map = new Map();
    let hasCustom = false;

    if (palette instanceof Map) {
      map = palette;
      hasCustom = true;
    } else if (palette && typeof palette === 'object') {
      map = new Map(Object.entries(palette));
      hasCustom = true;
    } else if (typeof palette === 'string' && palette !== '' && palette !== 'default') {
      try {
        const parsed = JSON.parse(palette);
        map = Array.isArray(parsed)
          ? new Map(parsed)
          : new Map(Object.entries(parsed));
        hasCustom = true;
      } catch (e) {
        console.warn("Invalid palette JSON string, using default.", this.#element);
      }
    }

    this.#palette = map;
    this.#hasCustomPalette = hasCustom;
    this.#updateStyles();
  }

  // --- Private Methods ---

  #applyHighlight(ranges, key) {
    if (!ranges || ranges.size === 0) return;
    const highlightName = `${key}-${this.#id}`;
    const highlight = new Highlight(...ranges);
    CSS.highlights.set(highlightName, highlight);
  }

  #buildStyleText() {
    const keys = new Set([
      ...this.#defaultPalette.keys(),
      ...this.#palette.keys(),
      ...Object.keys(this.#defs || {})
    ]);

    let hostCustomVars = '';
    let resolvedVars = '';
    let highlightRules = '';

    for (const key of keys) {
      const publicVar = `--code-${key}`;
      const internalVar = `--_hl-${key}`;
      this.#ensureRegisteredProperty(internalVar);

      if (this.#hasCustomPalette && this.#palette.has(key)) {
        hostCustomVars += `${publicVar}: ${this.#formatColor(this.#palette.get(key))}; `;
      }

      const fallback = this.#defaultPalette.get(key) ?? 'currentColor';
      resolvedVars += `${internalVar}: var(${publicVar}, ${fallback}); `;
      highlightRules += `::highlight(${key}-${this.#id}) { color: var(${internalVar}); } `;
    }

    // Only emit `--code-*` on `:host` when an explicit `palette` attribute/property is set;
    // otherwise `--code-*` inherits cleanly from `:root`, `.dark`, or `a-code` rules.
    const hostRule = hostCustomVars ? `:host { ${hostCustomVars}} ` : '';
    return `${hostRule}:host, #content { ${resolvedVars}} ${highlightRules}`;
  }

  #deleteCssHighlights() {
    if (!this.#defs) return;
    for (const key of Object.keys(this.#defs)) {
      const highlightName = `${key}-${this.#id}`;
      CSS.highlights.delete(highlightName);
    }
  }

  #doHighlights(syntaxObj, textNode) {
    if (textNode.nodeType !== Node.TEXT_NODE) return 0;

    const string = textNode.textContent;

    for (const [prop, value] of Object.entries(syntaxObj)) {
      let ranges;

      if (!value) {
        continue;
      } else if (Array.isArray(value)) {
        const words = [...new Set(value)].map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join("|");
        const regex = new RegExp(`\\b(${words})\\b`, "g");
        ranges = this.#setRanges(regex, string, textNode);
      } else if (typeof value === 'function') {
        ranges = new Set(value(string, textNode));
      } else if (value instanceof RegExp) {
        ranges = this.#setRanges(value, string, textNode);
      } else {
        console.warn(`Invalid syntax definition for ${prop}`);
        continue;
      }

      this.#applyHighlight(ranges, prop);
    }

    return CSS.highlights.size;
  }

  #ensureRegisteredProperty(varName) {
    if (Highlighter.#registeredProps.has(varName)) return;
    Highlighter.#registeredProps.add(varName);

    if (typeof CSS === 'undefined' || typeof CSS.registerProperty !== 'function') return;

    try {
      CSS.registerProperty({
        name: varName,
        syntax: '<color>',
        inherits: true,
        initialValue: '#000000'
      });
    } catch {
      // Property already registered
    }
  }

  #formatColor(value) {
    if (value && typeof value === 'object' && 'light' in value && 'dark' in value) {
      return `light-dark(${value.light}, ${value.dark})`;
    }
    return String(value);
  }

  async #getSyntaxDefs(syntax) {
    if (!syntax || syntax === 'html') return this.#defaultSyntaxDefs;

    if (typeof syntax === "object") {
      syntaxCache.set("custom", syntax);
      return syntax;
    }

    if (syntaxCache.has(syntax)) {
      return syntaxCache.get(syntax);
    }

    let url = syntax;
    if (!/^(http|\.|\/)/.test(syntax)) url = `./syntax.${syntax}.js`;

    try {
      const module = await import(url);
      const defs = module.default;
      syntaxCache.set(syntax, defs);
      return defs;
    } catch (error) {
      console.warn(`Could not load syntax file: ${url}. Reverting to default.`, error);
      return this.#defaultSyntaxDefs;
    }
  }

  #setRanges(regex, string, node) {
    const ranges = new Set();
    const matches = string.matchAll(regex);

    for (const match of matches) {
      if (match[0].length === 0) continue;
      try {
        const range = new Range();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        ranges.add(range);
      } catch (e) { /* ignore range errors */ }
    }
    return ranges;
  }

  #updateStyles() {
    if (!this.#style) return;
    this.#style.replaceSync(this.#buildStyleText());
  }
}

if (!customElements.get('a-code')) {
  customElements.define('a-code', ACode);
}

export { Highlighter, ACode as default };
