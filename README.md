# A-Code Web Component

![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)

`a-code` is a lightweight, modern custom element for displaying code snippets. It handles indentation normalization, line numbering, external file loading, CSS custom property theming, and syntax highlighting without polluting the DOM with unnecessary `<span>` tags.

Demo: [https://holmesbryant.github.io/a-code/](https://holmesbryant.github.io/a-code/)

## Features

- **Modern Rendering:** Uses the CSS Custom Highlight API. It does not inject HTML elements into your code text; instead, it uses virtual `Range` objects for high-performance rendering.

- **Clean DOM:** Your code resides in a Shadow DOM, isolated from global page styles.

- **CSS-First Theming (Light & Dark Ready)** Style syntax tokens directly from CSS using `--code-*` custom properties and `light-dark()`, or override palettes per instance using the `palette` attribute/property.

- **Smart Indentation:** Automatically detects and strips common leading whitespace so your code aligns cleanly, regardless of how it's nested in your HTML file.

  - **Note:** In order to normalize indentation, the component converts tabs to two spaces and maps leading spaces to tabs sized via `--indent`. Avoid mixing spaces and tabs inconsistently on the same block.

- **Dynamic Loading** Loads external code files via `file` and dynamically imports syntax definitions only when needed.

## Browser Support

This component relies on the **CSS Custom Highlight API** (`CSS.highlights`) and works best in browsers supporting `CSS.registerProperty()` for `light-dark()` highlight colors:

- Chrome: 105+
- Edge: 105+
- Safari: 17.2+
- Firefox: 117+

## Usage

### Include the Script

Save `a-code.js` (or `a-code.min.js`) to your project and import it with `type="module"` (Optionally include a-code.css ):

```html
<script type="module" src="path/to/a-code.min.js"></script>

<link rel="stylesheet" href="path/to/a-code.css">
```

### Wrap your code in an `<a-code>` tag

```html
<a-code highlight="javascript">
  function helloWorld() {
    console.log("Hello!");
  }
</a-code>
```

### Or load an external file

```html
<a-code
  file="./example.js"
  highlight="javascript"
  line-numbers>
</a-code>
```

### Displaying HTML (The Textarea Trick)

If you are displaying HTML markup inline, the browser will parse it before `a-code` reads it. To prevent this, wrap the markup inside a `<textarea>`:

```html
<a-code highlight>
  <textarea>
    <script>alert("FOO!")</script>
  </textarea>
</a-code>
```

> **Note:** If your code snippet itself contains a `</textarea>`, escape the slash in the closing tag as `<\/textarea>`. The component will automatically unescape it for display.

```html
<a-code highlight="html">
  <textarea>
    <img src="false" onerror="alert('foo!')">
    <textarea>
      This textarea is part of the code to display.
    <\/textarea>
  </textarea>
</a-code>
```

## Attributes

- **color-scheme** : Controls light/dark evaluation for `light-dark()` colors on the component (also controllable via CSS `color-scheme`).
  - **Type:** `string` (`"light"` | `"dark"`)
  - **Default:** Inherits component's `light dark` rule

- **file** : URL or relative path of an external file to fetch and display. When removed, falls back to the element's inline content.
  - **Type:** `string`
  - **Default:** `null`

- **file-type** : Determines how the fetched `file` response is decoded. Use `"text"` for standard UTF-8 text responses or `"binary"` to decode an `ArrayBuffer`/`Blob` using `TextDecoder`.
  - **Type:** `string` (`"text"` | `"binary"`)
  - **Default:** `"text"`

- **highlight** : The syntax language (or module path) to use. When present without a value (`<a-code highlight>`), defaults to `"html"`. Removing the attribute or setting `"false"` disables highlighting.
  - **Type:** `string | boolean`
  - **Default:** `false`

- **indent** : The tab size (sets CSS `--indent` / `tab-size`).
  - **Type:** `number`
  - **Default:** `1`

- **inline** : Renders the component as `inline-block` instead of `block` (forces `wrap` to `nowrap` and disables `line-numbers`).
  - **Type:** `boolean`
  - **Default:** `false`

- **line-numbers** : When enabled, displays line numbers in the gutter (disables `inline`).
  - **Type:** `boolean`
  - **Default:** `false`

- **palette** : A JSON string defining per-instance color overrides (object or 2D `[token, color]` array).
  - **Type:** `JSON string`
  - **Default:** `null`

- **raw-mode** : When enabled, skips normalizing/resetting leading whitespace whenever the code changes. Useful when syncing `<a-code>` with a `<textarea>` to build code editors.
  - **Type:** `boolean`
  - **Default:** `false`

- **wrap** : Controls text wrapping. Accepts any valid CSS `white-space` value.
  - **Type:** `string`
  - **Default:** `"pre"`

## Properties

You can access and modify these properties on the DOM element using JavaScript:

- **`file` (`string | null`):** Gets/Sets the URL of the external file to display.
- **`fileType` (`'text' | 'binary'`):** Gets/Sets how fetched files are decoded.
- **`highlight` (`string | boolean`):** Gets/Sets syntax language or URL.
- **`indent` (`number`):** Gets/Sets indentation (`tab-size`).
- **`inline` (`boolean`):** Gets/Sets inline mode.
- **`lineNumbers` (`boolean`):** Shows/Hides line numbers.
- **`palette` (`Map | Object | Array | string | null`):** Gets/Sets custom palette overrides.
- **`rawMode` (`boolean`):** When `true`, skips whitespace normalization.
- **`value` (`string`):** Gets or sets the text content of the code block programmatically.
- **`wrap` (`string`):** Gets/Sets CSS `white-space` wrapping mode.

## Examples

### Changing Syntax and Wrapping

Import a specific syntax file (referenced by keyword or URL) and allow text to wrap to the next line.

```html
<a-code highlight="javascript" wrap="pre-wrap">
  const longString = "This is a very long string that will wrap automatically if the container is too small.";
</a-code>
```

> **Note:** By default, `highlight="javascript"` looks for `syntax.javascript.js` in the same directory as `a-code.js`.

### Loading External Files

```html
<!-- Fetch a source file -->
<a-code
  file="./src/app.js"
  highlight="javascript"
  line-numbers>
</a-code>

<!-- Fetch and decode a file as binary via TextDecoder -->
<a-code
  raw-mode
  file="./data/snippet.bin"
  file-type="binary">
</a-code>
```

Programmatically:

```javascript
const codeBlock = document.querySelector('a-code');
codeBlock.fileType = 'text';
codeBlock.file = './other-file.js';
```

### Line Numbers and Custom Indent

```html
<a-code line-numbers indent=".5">
  body {
      background: #000;
      color: #fff;
  }
</a-code>
```

### Programmatic Updates

```javascript
const codeBlock = document.querySelector('a-code');
codeBlock.highlight = "javascript";
codeBlock.value = "console.log('Updated dynamically!');";
```

### Custom Syntax Path

```html
<a-code highlight="./assets/syntax/syntax.python.js">
  def foo():
      print("bar")
</a-code>
```

## Customization

### CSS Custom Properties (Recommended)

The easiest way to theme `<a-code>` (including separate light and dark mode colors) is through CSS custom properties. Because these properties inherit normally, you can define them on `:root`, theme classes (like `.dark` or `[data-theme="dark"]`), or directly on `a-code`.

#### Layout Variables
- `--indent`: Tab size (`1`)
- `--line-number-color`: Line number gutter text color (`gray`)
- `--wrap`: Whitespace wrapping (`pre`)

#### Syntax Token Variables
- `--code-argument`
- `--code-comment`
- `--code-function`
- `--code-keyword`
- `--code-number`
- `--code-operator`
- `--code-property`
- `--code-string`
- `--code-variable`
- `--code-tag`

#### CSS Theming Examples

```css
/* Adapt automatically to light/dark using CSS light-dark() */
a-code {
  --code-argument: light-dark(hsl(32, 93%, 40%), hsl(32, 93%, 66%));
  --code-comment:  light-dark(#6a737d, #8b949e);
  --code-function: light-dark(#6f42c1, #d2a8ff);
  --code-keyword:  light-dark(#d73a49, #ff7b72);
  --code-number:   light-dark(#005cc5, #79c0ff);
  --code-operator: light-dark(#d73a49, #ff7b72);
  --code-property: light-dark(#005cc5, #79c0ff);
  --code-string:   light-dark(#032f62, #a5d6ff);
  --code-variable: light-dark(#e36209, #ffa657);
  --code-tag:      light-dark(#22863a, #7ee787);
}

/* Or override using a theme class */
html.dark a-code {
  --code-keyword: #ff7b72;
  --code-string: #a5d6ff;
}

/* Force a specific block into dark mode */
a-code.dark-card {
  color-scheme: dark;
}
```

You can also force light or dark mode directly in HTML:

```html
<a-code highlight="javascript" color-scheme="dark">
  const x = 42;
</a-code>
```

### Custom Color Palettes (`palette` attribute / property)

If you prefer configuring colors in HTML or JavaScript rather than CSS, use the `palette` attribute or property. You can supply:
- A plain object (`{ keyword: "purple" }`)
- A `{ light, dark }` pair (`{ keyword: { light: "#d73a49", dark: "#ff7b72" } }`)
- A `Map` or 2D `[token, color]` array
- A JSON string representing an object or 2D array

Any omitted token keys automatically fall back to the default palette (or external `--code-*` CSS custom properties).

```javascript
// Plain object with light/dark support
const el = document.querySelector('a-code');
el.palette = {
  argument: "orange",
  comment: "gray",
  function: "rgb(97, 175, 239)",
  keyword: { light: "#d73a49", dark: "#ff7b72" },
  string: "light-dark(#032f62, #a5d6ff)"
};
```

```javascript
// Map
const myColors = new Map([
  ["argument", "orange"],
  ["comment", "gray"],
  ["function", "dodgerblue"],
  ["keyword", "purple"],
  ["string", "darkgreen"]
]);
el.palette = myColors;
```

```html
<!-- JSON object or 2D array attribute -->
<a-code highlight="javascript" palette='{"keyword": "purple", "string": "light-dark(green, lightgreen)"}'>
  const msg = "hello";
</a-code>
```

### Custom Syntax Definitions

Syntax files are JavaScript modules imported dynamically when needed. The value of `highlight` corresponds to a syntax file: for example, `highlight="javascript"` imports `syntax.javascript.js` from the same directory as `a-code.js`. Passing a relative path or URL imports from that location instead.

A syntax definition file must default-export an object mapping token names to an `Array`, `RegExp` (with the `g` flag), `Function`, or `null`:

```javascript
// syntax.example.js
export default {
  argument: ...,
  comment: ...,
  function: ...,
  keyword: ['some', 'key', 'words'],
  number: /\b\d+\b/g,
  operator: ...,
  string: ...,
  tag: function (string, node) {
    const ranges = [];
    const regex = /<\/?[^>]+>/g;
    let match;
    while ((match = regex.exec(string))) {
      const range = new Range();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      ranges.push(range);
    }
    return ranges;
  },
  variable: ...,
  // Any custom token automatically gets a `--code-newProperty` CSS variable
  newProperty: /\bTODO\b/g
};
```

If your syntax file defines custom token names (like `newProperty`), you can style them directly in CSS or via `palette`:

```css
a-code {
  --code-newProperty: LemonChiffon;
}
```

Or in JS:

```javascript
el.palette = { newProperty: 'LemonChiffon' };
```

> **Note:** Earlier token definitions can be visually overridden by later ones if their ranges overlap (for instance, putting `string` after `tag` ensures strings inside HTML tags use the string color).

Under the hood, the component creates `Range` objects, registers them with [`Highlight`](https://developer.mozilla.org/en-US/docs/Web/API/Highlight), and stores them in [`CSS.highlights`](https://developer.mozilla.org/en-US/docs/Web/API/CSS/highlights_static).

## Changelog

- **v2.2**
  - Added `file` and `file-type` (`fileType`) attributes and properties to fetch and decode external text or binary files, with automatic `AbortController` cancellation.

  - Refactored syntax color theming to use `--code-*` CSS custom properties backed by `CSS.registerProperty()`, enabling reliable `light-dark()` and theme switching across browsers inside `::highlight()`.

  - Added `color-scheme` attribute support (`"light"` / `"dark"`).

  - Enhanced `palette` to accept plain objects and `{ light, dark }` color objects in addition to `Map`, 2D arrays, and JSON strings.

  - Fixed `highlight` attribute removal behavior, async `#update()` rendering, `disconnectedCallback()` timer/state cleanup, and `Highlighter.highlight()`/`destroy()` race conditions.

- **v2.1**
  - Added `raw-mode` and externalized component styles. The `raw-mode` option preserves code whitespace instead of normalizing it.

- **v2.0.3**
  - Normalized tabs to two spaces instead of a single space.

- **v2.0.2**
  - Repositioned default definition for `string` so quoted text in comments wouldn't get highlighted as a string.

- **v2.0.1**
  - Added `wrap` attribute to control CSS `white-space` (e.g., `pre-wrap`).
  - Added `value` getter/setter to change content programmatically.

- **v2.0.0**
  - Refactor: Styles are injected using `CSSStyleSheet` and `adoptedStyleSheets` into the Shadow DOM.
  - Refactor: Attributes are strictly synced with properties.

- **v1.2**
  - Fixed memory leaks and `AbortController` issues when removing the element from the DOM.

- **v1.1**
  - Default highlight set to `html` (covers HTML and CSS).

- **v1**
  - Initial Commit
