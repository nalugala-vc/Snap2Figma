# Screenshot to Figma — AI Plugin

Convert any UI screenshot into a fully editable Figma file using AI vision via OpenRouter.

## Features
- 🖼 Upload or paste any screenshot
- 🤖 Powered by Claude 3.5 Sonnet, GPT-4o, Gemini, or Llama via OpenRouter
- 🎨 Generates native Figma layers: Frames, Rectangles, Text, Ellipses
- ⚡ Auto Layout detection
- 🌫 Shadow & border replication
- 🔑 API key stored locally in Figma (never leaves your device)

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Build
```bash
npm run build        # production build
npm run watch        # development with hot reload
```

### 3. Load in Figma
1. Open Figma Desktop
2. Go to **Plugins → Development → Import plugin from manifest**
3. Select the `manifest.json` file in this folder

### 4. Add your OpenRouter API key
1. Open the plugin → Settings tab
2. Paste your key from [openrouter.ai/keys](https://openrouter.ai/keys)
3. Click Save

## How It Works

```
Screenshot (base64)
       ↓
OpenRouter Vision API (Claude / GPT-4o / Gemini)
       ↓
Structured JSON design tree
       ↓
Figma Plugin API → Native layers
```

The AI analyzes the screenshot and returns a JSON tree describing every layer —
positions, sizes, colors, typography, nesting. The plugin then builds these as
real Figma nodes you can edit freely.

## Project Structure
```
├── manifest.json          # Figma plugin manifest
├── src/
│   ├── code.ts            # Plugin sandbox (Figma API calls)
│   └── ui.html            # Plugin UI (drag/drop, AI call, settings)
│   └── ui.ts              # UI entry (minimal, logic in ui.html)
├── dist/                  # Built output (generated)
├── webpack.config.js
├── tsconfig.json
└── package.json
```

## Models Supported (via OpenRouter)
| Model | Best For |
|-------|----------|
| `anthropic/claude-3.5-sonnet` | Best layout accuracy (recommended) |
| `openai/gpt-4o` | Fast, strong vision |
| `google/gemini-2.0-flash-exp:free` | Free tier option |
| `meta-llama/llama-3.2-11b-vision-instruct:free` | Open source, free |

Any vision-capable model on OpenRouter can be used via the Custom Model field in Settings.

## Tips for Best Results
- Use high-resolution screenshots (1x or 2x)
- Crop to just the UI — no browser chrome
- Claude 3.5 Sonnet gives the most accurate layer positions
- Enable "Verbose Log" to see what's being generated
