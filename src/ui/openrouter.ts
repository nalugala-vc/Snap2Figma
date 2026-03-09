import { DesignTree } from '../shared/types';

const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

export const AVAILABLE_MODELS = [
  { id: 'anthropic/claude-3.5-sonnet', name: 'Claude 3.5 Sonnet', badge: 'Best' },
  { id: 'openai/gpt-4o', name: 'GPT-4o', badge: 'Fast' },
  { id: 'google/gemini-pro-1.5', name: 'Gemini Pro 1.5', badge: 'Value' },
  { id: 'anthropic/claude-3-haiku', name: 'Claude 3 Haiku', badge: 'Fastest' },
];

const SYSTEM_PROMPT = `You are an expert UI/UX designer and front-end developer. 
Your task is to analyze a screenshot and output a precise JSON design tree that can be used to recreate the design in Figma.

CRITICAL RULES:
1. Output ONLY valid JSON — no markdown, no backticks, no explanation
2. Be pixel-precise with x, y, width, height values
3. Extract exact hex color codes from the image
4. Detect font sizes accurately (in pixels)
5. Identify ALL visible UI elements — containers, cards, navbars, buttons, text, inputs, icons, images
6. Nest children inside parent frames/groups logically
7. Layer order: background elements first, foreground last

OUTPUT FORMAT:
{
  "name": "Imported Design",
  "frame": {
    "width": <number>,
    "height": <number>,
    "background": "<hex color>"
  },
  "layers": [
    {
      "type": "RECTANGLE" | "FRAME" | "TEXT" | "ELLIPSE" | "LINE" | "IMAGE",
      "name": "<descriptive name>",
      "x": <number>,
      "y": <number>,
      "width": <number>,
      "height": <number>,
      "fill": "<hex>",
      "fillOpacity": <0-1>,
      "stroke": "<hex or null>",
      "strokeWidth": <number or null>,
      "cornerRadius": <number>,
      "opacity": <0-1>,
      "shadow": {
        "color": "<hex>",
        "x": <number>,
        "y": <number>,
        "blur": <number>,
        "spread": <number>,
        "opacity": <0-1>
      },
      "gradient": {
        "from": "<hex>",
        "to": "<hex>",
        "angle": <degrees>
      },
      "children": [],
      
      // TEXT ONLY:
      "content": "<text content>",
      "fontSize": <number>,
      "fontFamily": "<font name>",
      "fontWeight": "Regular" | "Medium" | "Bold" | "SemiBold",
      "color": "<hex>",
      "textAlign": "left" | "center" | "right",
      "lineHeight": <number>,
      "letterSpacing": <number>
    }
  ]
}

Analyze every visible element carefully. For complex UIs, include 20-60 layers with proper nesting.`;

export async function analyzeScreenshot(
  imageBase64: string,
  apiKey: string,
  model: string,
  onProgress?: (msg: string) => void
): Promise<DesignTree> {
  onProgress?.('Sending to AI for analysis...');

  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://figma.com',
      'X-Title': 'Screenshot to Figma Plugin',
    },
    body: JSON.stringify({
      model,
      max_tokens: 8000,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: SYSTEM_PROMPT,
        },
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${imageBase64}`,
                detail: 'high',
              },
            },
            {
              type: 'text',
              text: 'Analyze this UI screenshot and output the complete JSON design tree. Extract every visual element with precise coordinates, colors, and properties. Be thorough and accurate.',
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error((err as any).error?.message || `API error: ${response.status}`);
  }

  onProgress?.('Parsing AI response...');

  const data = await response.json();
  const rawText = data.choices?.[0]?.message?.content;

  if (!rawText) throw new Error('No response from AI model');

  return parseDesignTree(rawText);
}

function parseDesignTree(raw: string): DesignTree {
  // Strip any markdown code fences
  let clean = raw
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/gi, '')
    .trim();

  // Find JSON object boundaries
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Could not find JSON in AI response');

  clean = clean.slice(start, end + 1);

  try {
    const parsed = JSON.parse(clean);
    return validateAndNormalize(parsed);
  } catch (e: any) {
    throw new Error(`Failed to parse design tree: ${e.message}`);
  }
}

function validateAndNormalize(tree: any): DesignTree {
  if (!tree.frame) throw new Error('Missing frame in design tree');

  return {
    name: tree.name || 'Imported Design',
    frame: {
      width: Number(tree.frame.width) || 1440,
      height: Number(tree.frame.height) || 900,
      background: tree.frame.background || '#FFFFFF',
    },
    layers: Array.isArray(tree.layers) ? tree.layers.map(normLayer) : [],
  };
}

function normLayer(l: any): any {
  return {
    type: l.type || 'RECTANGLE',
    name: l.name || 'Layer',
    x: Number(l.x) || 0,
    y: Number(l.y) || 0,
    width: Math.max(Number(l.width) || 10, 1),
    height: Math.max(Number(l.height) || 10, 1),
    fill: l.fill || undefined,
    fillOpacity: l.fillOpacity !== undefined ? Number(l.fillOpacity) : undefined,
    stroke: l.stroke || undefined,
    strokeWidth: l.strokeWidth ? Number(l.strokeWidth) : undefined,
    cornerRadius: l.cornerRadius !== undefined ? l.cornerRadius : undefined,
    opacity: l.opacity !== undefined ? Number(l.opacity) : undefined,
    shadow: l.shadow || undefined,
    gradient: l.gradient || undefined,
    content: l.content || undefined,
    fontSize: l.fontSize ? Number(l.fontSize) : undefined,
    fontFamily: l.fontFamily || undefined,
    fontWeight: l.fontWeight || undefined,
    color: l.color || undefined,
    textAlign: l.textAlign || undefined,
    lineHeight: l.lineHeight ? Number(l.lineHeight) : undefined,
    letterSpacing: l.letterSpacing ? Number(l.letterSpacing) : undefined,
    autoLayout: l.autoLayout || undefined,
    children: Array.isArray(l.children) ? l.children.map(normLayer) : undefined,
  };
}
