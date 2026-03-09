import { analyzeScreenshot, AVAILABLE_MODELS } from './openrouter';
import { DesignTree } from '../shared/types';

// ─── State ─────────────────────────────────────────────────────────────────────
let apiKey = '';
let selectedModel = AVAILABLE_MODELS[0].id;
let uploadedImageBase64 = '';
let currentState: 'settings' | 'upload' | 'analyzing' | 'preview' | 'generating' | 'done' | 'error' = 'upload';
let parsedDesign: DesignTree | null = null;
let progressPercent = 0;
let statusMessage = '';

// ─── Init ──────────────────────────────────────────────────────────────────────
window.onload = () => {
  injectStyles();
  render();
  parent.postMessage({ pluginMessage: { type: 'get-api-key' } }, '*');
};

// ─── Message from Plugin Sandbox ──────────────────────────────────────────────
window.onmessage = (event) => {
  const msg = event.data.pluginMessage;
  if (!msg) return;

  switch (msg.type) {
    case 'api-key-result':
      apiKey = msg.key || '';
      if (!apiKey) {
        currentState = 'settings';
      }
      render();
      break;
    case 'api-key-saved':
      currentState = 'upload';
      render();
      break;
    case 'progress':
      progressPercent = msg.percent;
      statusMessage = msg.message;
      render();
      break;
    case 'done':
      currentState = 'done';
      statusMessage = msg.message;
      render();
      break;
    case 'error':
      currentState = 'error';
      statusMessage = msg.message;
      render();
      break;
  }
};

// ─── Render ────────────────────────────────────────────────────────────────────
function render() {
  const root = document.getElementById('root')!;
  root.innerHTML = '';
  root.appendChild(buildUI());
}

function buildUI(): HTMLElement {
  const wrapper = el('div', 'wrapper');

  // Header
  wrapper.appendChild(buildHeader());

  // Content
  const content = el('div', 'content');

  if (currentState === 'settings') {
    content.appendChild(buildSettings());
  } else if (currentState === 'upload') {
    content.appendChild(buildUpload());
  } else if (currentState === 'analyzing') {
    content.appendChild(buildProgress('Analyzing with AI...'));
  } else if (currentState === 'preview') {
    content.appendChild(buildPreview());
  } else if (currentState === 'generating') {
    content.appendChild(buildProgress('Generating in Figma...'));
  } else if (currentState === 'done') {
    content.appendChild(buildDone());
  } else if (currentState === 'error') {
    content.appendChild(buildError());
  }

  wrapper.appendChild(content);
  return wrapper;
}

// ─── Header ───────────────────────────────────────────────────────────────────
function buildHeader(): HTMLElement {
  const header = el('div', 'header');

  const logo = el('div', 'logo');
  logo.innerHTML = `
    <div class="logo-icon">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
        <rect width="20" height="20" rx="6" fill="#7C5CFC"/>
        <path d="M5 10L8.5 13.5L15 7" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
    <span class="logo-text">Screenshot <span class="accent">→</span> Figma</span>
  `;

  const actions = el('div', 'header-actions');

  if (currentState !== 'settings') {
    const settingsBtn = el('button', 'icon-btn');
    settingsBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M8 10a2 2 0 100-4 2 2 0 000 4z" fill="currentColor"/>
      <path d="M13.3 8.7l.9-.5a.8.8 0 000-1.4l-.9-.5a5 5 0 00-.3-1l.5-.9a.8.8 0 00-1-1l-.9.5a5 5 0 00-1-.3l-.5-.9a.8.8 0 00-1.4 0l-.5.9a5 5 0 00-1 .3l-.9-.5a.8.8 0 00-1 1l.5.9a5 5 0 00-.3 1l-.9.5a.8.8 0 000 1.4l.9.5a5 5 0 00.3 1l-.5.9a.8.8 0 001 1l.9-.5a5 5 0 001 .3l.5.9a.8.8 0 001.4 0l.5-.9a5 5 0 001-.3l.9.5a.8.8 0 001-1l-.5-.9a5 5 0 00.3-1z" stroke="currentColor" stroke-width="1.2"/>
    </svg>`;
    settingsBtn.title = 'Settings';
    settingsBtn.onclick = () => { currentState = 'settings'; render(); };
    actions.appendChild(settingsBtn);
  }

  header.appendChild(logo);
  header.appendChild(actions);
  return header;
}

// ─── Settings Screen ──────────────────────────────────────────────────────────
function buildSettings(): HTMLElement {
  const screen = el('div', 'screen');

  const title = el('h2', 'screen-title');
  title.textContent = 'Settings';

  const desc = el('p', 'screen-desc');
  desc.textContent = 'Configure your OpenRouter API key to get started.';

  const label = el('label', 'input-label');
  label.textContent = 'OpenRouter API Key';

  const inputRow = el('div', 'input-row');
  const input = document.createElement('input');
  input.type = 'password';
  input.className = 'text-input';
  input.placeholder = 'sk-or-v1-...';
  input.value = apiKey;

  const toggle = el('button', 'icon-btn');
  toggle.innerHTML = `👁`;
  toggle.onclick = () => {
    input.type = input.type === 'password' ? 'text' : 'password';
  };

  inputRow.appendChild(input);
  inputRow.appendChild(toggle);

  const hint = el('p', 'hint');
  hint.innerHTML = `Get your key at <a href="https://openrouter.ai/keys" target="_blank">openrouter.ai/keys</a>`;

  const modelLabel = el('label', 'input-label');
  modelLabel.textContent = 'AI Model';
  modelLabel.style.marginTop = '16px';

  const modelGrid = el('div', 'model-grid');
  AVAILABLE_MODELS.forEach(m => {
    const card = el('div', `model-card${selectedModel === m.id ? ' selected' : ''}`);
    card.innerHTML = `
      <span class="model-name">${m.name}</span>
      <span class="model-badge">${m.badge}</span>
    `;
    card.onclick = () => {
      selectedModel = m.id;
      render();
    };
    modelGrid.appendChild(card);
  });

  const saveBtn = el('button', 'btn btn-primary');
  saveBtn.textContent = 'Save & Continue';
  saveBtn.style.marginTop = '20px';
  saveBtn.onclick = () => {
    const val = input.value.trim();
    if (!val) { showInputError(input, 'Please enter your API key'); return; }
    apiKey = val;
    parent.postMessage({ pluginMessage: { type: 'save-api-key', key: apiKey } }, '*');
  };

  screen.append(title, desc, label, inputRow, hint, modelLabel, modelGrid, saveBtn);
  return screen;
}

// ─── Upload Screen ────────────────────────────────────────────────────────────
function buildUpload(): HTMLElement {
  const screen = el('div', 'screen');

  const title = el('h2', 'screen-title');
  title.textContent = uploadedImageBase64 ? 'Screenshot Ready' : 'Upload Screenshot';

  if (uploadedImageBase64) {
    // Preview
    const preview = el('div', 'img-preview');
    const img = document.createElement('img');
    img.src = `data:image/png;base64,${uploadedImageBase64}`;
    img.style.cssText = 'max-width:100%;max-height:200px;border-radius:8px;display:block;margin:0 auto;';

    const clearBtn = el('button', 'clear-btn');
    clearBtn.textContent = '✕ Remove';
    clearBtn.onclick = () => { uploadedImageBase64 = ''; render(); };

    preview.appendChild(img);
    preview.appendChild(clearBtn);
    screen.appendChild(preview);
  } else {
    // Drop zone
    const dropzone = el('div', 'dropzone');
    dropzone.innerHTML = `
      <div class="dropzone-icon">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <rect width="40" height="40" rx="12" fill="#F0EBFF"/>
          <path d="M20 12v12M14 18l6-6 6 6" stroke="#7C5CFC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12 28h16" stroke="#7C5CFC" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </div>
      <p class="dropzone-title">Drop screenshot here</p>
      <p class="dropzone-sub">or click to browse · PNG, JPG, WebP</p>
    `;

    dropzone.onclick = () => fileInput.click();

    dropzone.ondragover = (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    };
    dropzone.ondragleave = () => dropzone.classList.remove('drag-over');
    dropzone.ondrop = (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const file = e.dataTransfer?.files[0];
      if (file) loadFile(file);
    };

    screen.appendChild(dropzone);
  }

  // Hidden file input
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.style.display = 'none';
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    if (file) loadFile(file);
  };
  screen.appendChild(fileInput);

  // Paste hint
  const pasteHint = el('p', 'paste-hint');
  pasteHint.innerHTML = `💡 You can also press <kbd>Ctrl+V</kbd> / <kbd>⌘V</kbd> to paste`;
  screen.appendChild(pasteHint);

  // Analyze button
  if (uploadedImageBase64) {
    const analyzeBtn = el('button', 'btn btn-primary');
    analyzeBtn.textContent = '✨ Analyze & Generate';
    analyzeBtn.style.marginTop = '16px';
    analyzeBtn.onclick = startAnalysis;
    screen.appendChild(analyzeBtn);

    // Model badge
    const modelBadge = el('div', 'model-badge-display');
    const m = AVAILABLE_MODELS.find(m => m.id === selectedModel);
    modelBadge.textContent = `Model: ${m?.name || selectedModel}`;
    screen.appendChild(modelBadge);
  }

  // Clipboard paste
  document.onpaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) loadFile(file);
        break;
      }
    }
  };

  return screen;
}

// ─── Progress Screen ──────────────────────────────────────────────────────────
function buildProgress(title: string): HTMLElement {
  const screen = el('div', 'screen screen-center');

  const icon = el('div', 'progress-icon');
  icon.innerHTML = `
    <svg class="spin" width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="20" stroke="#EDE9FF" stroke-width="4"/>
      <path d="M24 4a20 20 0 0120 20" stroke="#7C5CFC" stroke-width="4" stroke-linecap="round"/>
    </svg>
  `;

  const h = el('h2', 'screen-title');
  h.textContent = title;

  const msg = el('p', 'progress-msg');
  msg.textContent = statusMessage || 'Please wait...';

  const bar = el('div', 'progress-bar');
  const fill = el('div', 'progress-fill');
  fill.style.width = `${progressPercent}%`;
  bar.appendChild(fill);

  const pct = el('p', 'progress-pct');
  pct.textContent = `${progressPercent}%`;

  screen.append(icon, h, msg, bar, pct);
  return screen;
}

// ─── Preview Screen ───────────────────────────────────────────────────────────
function buildPreview(): HTMLElement {
  const screen = el('div', 'screen');

  const title = el('h2', 'screen-title');
  title.textContent = 'Design Parsed ✓';

  const desc = el('p', 'screen-desc');
  desc.textContent = 'Review the detected elements before generating in Figma.';

  if (parsedDesign) {
    const stats = el('div', 'stats-grid');
    stats.innerHTML = `
      <div class="stat">
        <span class="stat-val">${parsedDesign.frame.width}×${parsedDesign.frame.height}</span>
        <span class="stat-label">Canvas Size</span>
      </div>
      <div class="stat">
        <span class="stat-val">${countLayers(parsedDesign.layers)}</span>
        <span class="stat-label">Total Layers</span>
      </div>
      <div class="stat">
        <span class="stat-val">${parsedDesign.layers.filter(l => l.type === 'TEXT').length}</span>
        <span class="stat-label">Text Layers</span>
      </div>
      <div class="stat" style="background:${parsedDesign.frame.background}22;border-color:${parsedDesign.frame.background}">
        <span class="stat-val" style="color:${parsedDesign.frame.background}">${parsedDesign.frame.background}</span>
        <span class="stat-label">Background</span>
      </div>
    `;

    // Layer tree preview
    const treeLabel = el('p', 'input-label');
    treeLabel.textContent = 'Layer Tree Preview';
    treeLabel.style.marginTop = '16px';

    const tree = el('div', 'layer-tree');
    parsedDesign.layers.slice(0, 12).forEach(layer => {
      const item = el('div', 'layer-item');
      const icon = getLayerIcon(layer.type);
      item.innerHTML = `
        <span class="layer-icon">${icon}</span>
        <span class="layer-name">${layer.name}</span>
        <span class="layer-type">${layer.type}</span>
      `;
      tree.appendChild(item);
    });

    if (parsedDesign.layers.length > 12) {
      const more = el('div', 'layer-more');
      more.textContent = `+${parsedDesign.layers.length - 12} more layers`;
      tree.appendChild(more);
    }

    screen.append(title, desc, stats, treeLabel, tree);
  }

  const btnRow = el('div', 'btn-row');

  const backBtn = el('button', 'btn btn-secondary');
  backBtn.textContent = '← Retake';
  backBtn.onclick = () => { currentState = 'upload'; parsedDesign = null; render(); };

  const genBtn = el('button', 'btn btn-primary');
  genBtn.textContent = '🎨 Generate in Figma';
  genBtn.onclick = startGeneration;

  btnRow.append(backBtn, genBtn);
  screen.appendChild(btnRow);

  return screen;
}

// ─── Done Screen ──────────────────────────────────────────────────────────────
function buildDone(): HTMLElement {
  const screen = el('div', 'screen screen-center');

  const icon = el('div', 'done-icon');
  icon.innerHTML = `
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
      <circle cx="28" cy="28" r="28" fill="#ECFDF5"/>
      <path d="M16 28l8 8 16-16" stroke="#22C55E" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  const h = el('h2', 'screen-title');
  h.textContent = 'Design Generated!';

  const msg = el('p', 'screen-desc');
  msg.textContent = 'Your design has been recreated as editable Figma layers.';

  const newBtn = el('button', 'btn btn-primary');
  newBtn.textContent = '+ New Screenshot';
  newBtn.onclick = () => {
    currentState = 'upload';
    uploadedImageBase64 = '';
    parsedDesign = null;
    statusMessage = '';
    progressPercent = 0;
    render();
  };

  screen.append(icon, h, msg, newBtn);
  return screen;
}

// ─── Error Screen ─────────────────────────────────────────────────────────────
function buildError(): HTMLElement {
  const screen = el('div', 'screen screen-center');

  const icon = el('div', 'error-icon');
  icon.innerHTML = `
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
      <circle cx="28" cy="28" r="28" fill="#FEF2F2"/>
      <path d="M20 20l16 16M36 20L20 36" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `;

  const h = el('h2', 'screen-title');
  h.textContent = 'Something went wrong';

  const msg = el('p', 'error-msg');
  msg.textContent = statusMessage || 'An unknown error occurred.';

  const retryBtn = el('button', 'btn btn-primary');
  retryBtn.textContent = 'Try Again';
  retryBtn.onclick = () => {
    currentState = 'upload';
    statusMessage = '';
    render();
  };

  screen.append(icon, h, msg, retryBtn);
  return screen;
}

// ─── Actions ──────────────────────────────────────────────────────────────────
async function startAnalysis() {
  if (!uploadedImageBase64) return;
  currentState = 'analyzing';
  progressPercent = 0;
  statusMessage = 'Connecting to OpenRouter...';
  render();

  try {
    parsedDesign = await analyzeScreenshot(
      uploadedImageBase64,
      apiKey,
      selectedModel,
      (msg) => { statusMessage = msg; render(); }
    );
    currentState = 'preview';
    render();
  } catch (err: any) {
    currentState = 'error';
    statusMessage = err.message;
    render();
  }
}

function startGeneration() {
  if (!parsedDesign) return;
  currentState = 'generating';
  progressPercent = 5;
  statusMessage = 'Starting generation...';
  render();

  parent.postMessage({ pluginMessage: { type: 'generate-design', designTree: parsedDesign } }, '*');
}

function loadFile(file: File) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const result = e.target?.result as string;
    uploadedImageBase64 = result.split(',')[1];
    render();
  };
  reader.readAsDataURL(file);
}

// ─── Utilities ────────────────────────────────────────────────────────────────
function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function showInputError(input: HTMLInputElement, msg: string) {
  input.style.borderColor = '#EF4444';
  setTimeout(() => input.style.borderColor = '', 2000);
}

function countLayers(layers: any[]): number {
  return layers.reduce((acc, l) => acc + 1 + (l.children ? countLayers(l.children) : 0), 0);
}

function getLayerIcon(type: string): string {
  const icons: Record<string, string> = {
    FRAME: '⬜',
    RECTANGLE: '▭',
    TEXT: 'T',
    ELLIPSE: '○',
    LINE: '—',
    IMAGE: '🖼',
    GROUP: '📁',
  };
  return icons[type] || '◆';
}

// ─── Styles ────────────────────────────────────────────────────────────────────
function injectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'DM Sans', system-ui, sans-serif;
      background: #0F0E15;
      color: #E8E4F0;
      font-size: 13px;
      line-height: 1.5;
      overflow: hidden;
    }

    .wrapper {
      display: flex;
      flex-direction: column;
      height: 100vh;
      background: #0F0E15;
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px 12px;
      border-bottom: 1px solid #1E1B2E;
      background: #0F0E15;
      flex-shrink: 0;
    }

    .logo { display: flex; align-items: center; gap: 8px; }
    .logo-icon { display: flex; }
    .logo-text { font-size: 13px; font-weight: 600; color: #E8E4F0; letter-spacing: -0.2px; }
    .accent { color: #7C5CFC; }

    .header-actions { display: flex; gap: 4px; }

    /* Content */
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 0;
    }

    .content::-webkit-scrollbar { width: 4px; }
    .content::-webkit-scrollbar-track { background: transparent; }
    .content::-webkit-scrollbar-thumb { background: #2A2540; border-radius: 4px; }

    /* Screen */
    .screen {
      padding: 20px 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .screen-center {
      align-items: center;
      text-align: center;
      padding-top: 40px;
      gap: 12px;
    }

    .screen-title {
      font-size: 17px;
      font-weight: 600;
      color: #F0ECF8;
      letter-spacing: -0.3px;
    }

    .screen-desc {
      font-size: 12px;
      color: #8A82A0;
      line-height: 1.6;
    }

    /* Buttons */
    .btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 18px;
      border-radius: 8px;
      font-family: 'DM Sans', sans-serif;
      font-size: 13px;
      font-weight: 500;
      border: none;
      cursor: pointer;
      transition: all 0.15s;
      width: 100%;
    }

    .btn-primary {
      background: linear-gradient(135deg, #7C5CFC 0%, #9B7BFF 100%);
      color: white;
    }
    .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 4px 20px #7C5CFC55; }
    .btn-primary:active { transform: translateY(0); }

    .btn-secondary {
      background: #1E1B2E;
      color: #C0B8D8;
      border: 1px solid #2A2540;
    }
    .btn-secondary:hover { background: #252238; }

    .btn-row { display: flex; gap: 8px; margin-top: 8px; }
    .btn-row .btn { flex: 1; }

    .icon-btn {
      background: #1A172A;
      border: 1px solid #2A2540;
      border-radius: 6px;
      color: #8A82A0;
      cursor: pointer;
      padding: 5px 7px;
      font-size: 12px;
      transition: all 0.15s;
      display: flex;
      align-items: center;
    }
    .icon-btn:hover { color: #E8E4F0; background: #252238; }

    /* Input */
    .input-label {
      font-size: 11px;
      font-weight: 500;
      color: #8A82A0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      display: block;
    }

    .input-row { display: flex; gap: 6px; align-items: center; }

    .text-input {
      flex: 1;
      background: #1A172A;
      border: 1px solid #2A2540;
      border-radius: 8px;
      color: #E8E4F0;
      padding: 9px 12px;
      font-family: 'DM Mono', monospace;
      font-size: 12px;
      outline: none;
      transition: border-color 0.15s;
    }
    .text-input:focus { border-color: #7C5CFC; }
    .text-input::placeholder { color: #4A4460; }

    .hint {
      font-size: 11px;
      color: #5A5275;
    }
    .hint a { color: #7C5CFC; text-decoration: none; }
    .hint a:hover { text-decoration: underline; }

    /* Model Grid */
    .model-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 4px;
    }

    .model-card {
      background: #1A172A;
      border: 1px solid #2A2540;
      border-radius: 8px;
      padding: 10px 12px;
      cursor: pointer;
      transition: all 0.15s;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .model-card:hover { border-color: #7C5CFC44; background: #1F1B30; }
    .model-card.selected { border-color: #7C5CFC; background: #1C1730; }

    .model-name { font-size: 12px; font-weight: 500; color: #D0C8E8; }
    .model-badge {
      font-size: 10px;
      font-weight: 500;
      color: #7C5CFC;
      background: #7C5CFC18;
      padding: 1px 6px;
      border-radius: 4px;
      width: fit-content;
    }

    /* Dropzone */
    .dropzone {
      border: 2px dashed #2A2540;
      border-radius: 12px;
      padding: 36px 24px;
      text-align: center;
      cursor: pointer;
      transition: all 0.2s;
      background: #13101F;
    }
    .dropzone:hover, .dropzone.drag-over {
      border-color: #7C5CFC;
      background: #1A1530;
    }

    .dropzone-icon { margin-bottom: 12px; }
    .dropzone-title { font-size: 14px; font-weight: 500; color: #D0C8E8; margin-bottom: 4px; }
    .dropzone-sub { font-size: 11px; color: #5A5275; }

    .paste-hint {
      font-size: 11px;
      color: #5A5275;
      text-align: center;
      margin-top: 4px;
    }
    kbd {
      font-family: 'DM Mono', monospace;
      background: #1E1B2E;
      border: 1px solid #2A2540;
      border-radius: 3px;
      padding: 0px 4px;
      font-size: 10px;
    }

    /* Image preview */
    .img-preview {
      background: #13101F;
      border: 1px solid #2A2540;
      border-radius: 12px;
      padding: 12px;
    }

    .clear-btn {
      background: none;
      border: none;
      color: #EF4444;
      font-size: 11px;
      cursor: pointer;
      margin-top: 8px;
      display: block;
      width: 100%;
      text-align: center;
    }
    .clear-btn:hover { text-decoration: underline; }

    .model-badge-display {
      font-size: 11px;
      color: #5A5275;
      text-align: center;
      margin-top: 4px;
    }

    /* Progress */
    .progress-icon { margin-bottom: 8px; }
    .progress-msg { font-size: 12px; color: #8A82A0; }

    .progress-bar {
      width: 100%;
      height: 4px;
      background: #1E1B2E;
      border-radius: 4px;
      overflow: hidden;
      margin-top: 8px;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #7C5CFC, #9B7BFF);
      border-radius: 4px;
      transition: width 0.4s ease;
    }

    .progress-pct { font-size: 12px; color: #7C5CFC; font-weight: 500; font-family: 'DM Mono', monospace; }

    @keyframes spin { to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; }

    /* Stats Grid */
    .stats-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 4px;
    }

    .stat {
      background: #1A172A;
      border: 1px solid #2A2540;
      border-radius: 8px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .stat-val {
      font-family: 'DM Mono', monospace;
      font-size: 13px;
      font-weight: 500;
      color: #D0C8E8;
    }
    .stat-label { font-size: 10px; color: #5A5275; text-transform: uppercase; letter-spacing: 0.4px; }

    /* Layer Tree */
    .layer-tree {
      background: #13101F;
      border: 1px solid #2A2540;
      border-radius: 8px;
      overflow: hidden;
      margin-top: 4px;
    }

    .layer-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 12px;
      border-bottom: 1px solid #1A172A;
      transition: background 0.1s;
    }
    .layer-item:last-child { border-bottom: none; }
    .layer-item:hover { background: #1A172A; }

    .layer-icon { font-size: 11px; width: 16px; text-align: center; color: #7C5CFC; }
    .layer-name { flex: 1; font-size: 12px; color: #C0B8D8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .layer-type { font-size: 10px; color: #5A5275; font-family: 'DM Mono', monospace; }

    .layer-more {
      padding: 7px 12px;
      font-size: 11px;
      color: #5A5275;
      text-align: center;
      font-style: italic;
    }

    /* Done/Error */
    .done-icon, .error-icon, .progress-icon { display: flex; justify-content: center; }
    .error-msg { font-size: 12px; color: #EF4444; background: #EF444415; border-radius: 6px; padding: 10px 14px; max-width: 300px; }
  `;
  document.head.appendChild(style);
}
