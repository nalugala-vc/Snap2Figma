/// <reference types="@figma/plugin-typings" />

// ─── Types ──────────────────────────────────────────────────────────────────

interface DesignLayer {
  type: 'FRAME' | 'RECTANGLE' | 'TEXT' | 'ELLIPSE' | 'LINE' | 'GROUP';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  fills?: string[];
  gradient?: { type: string; colors: string[]; angle?: number };
  cornerRadius?: number;
  opacity?: number;
  shadow?: boolean;
  shadowColor?: string;
  shadowX?: number;
  shadowY?: number;
  shadowBlur?: number;
  border?: { color: string; width: number };
  // Text specific
  content?: string;
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
  color?: string;
  textAlign?: string;
  letterSpacing?: number;
  lineHeight?: number;
  // Layout
  layoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  gap?: number;
  children?: DesignLayer[];
}

interface DesignTree {
  frame: {
    width: number;
    height: number;
    background: string;
    name: string;
  };
  layers: DesignLayer[];
}

// ─── Main ────────────────────────────────────────────────────────────────────

figma.showUI(__html__, { width: 480, height: 640, title: 'Screenshot to Figma' });

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'generate-design') {
    try {
      const designTree: DesignTree = msg.designTree;
      await buildFigmaDesign(designTree);
      figma.ui.postMessage({ type: 'generation-complete' });
    } catch (err: any) {
      figma.ui.postMessage({ type: 'error', message: err.message });
    }
  }

  if (msg.type === 'save-api-key') {
    await figma.clientStorage.setAsync('openrouter-api-key', msg.key);
    figma.ui.postMessage({ type: 'api-key-saved' });
  }

  if (msg.type === 'get-api-key') {
    const key = await figma.clientStorage.getAsync('openrouter-api-key');
    figma.ui.postMessage({ type: 'api-key-loaded', key: key || '' });
  }

  if (msg.type === 'close') {
    figma.closePlugin();
  }
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b };
}

function applyFill(node: RectangleNode | FrameNode | EllipseNode | TextNode, color: string) {
  try {
    const rgb = hexToRgb(color);
    node.fills = [{ type: 'SOLID', color: rgb }];
  } catch {
    node.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  }
}

function applyShadow(node: RectangleNode | FrameNode | EllipseNode) {
  const shadow: DropShadowEffect = {
    type: 'DROP_SHADOW',
    color: { r: 0, g: 0, b: 0, a: 0.12 },
    offset: { x: 0, y: 4 },
    radius: 16,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  };
  node.effects = [shadow];
}

function applyBorder(node: RectangleNode | FrameNode | EllipseNode, border: { color: string; width: number }) {
  const rgb = hexToRgb(border.color);
  node.strokes = [{ type: 'SOLID', color: rgb }];
  node.strokeWeight = border.width;
  node.strokeAlign = 'INSIDE';
}

async function loadFont(fontFamily: string, fontWeight: string) {
  const weightMap: Record<string, string> = {
    '100': 'Thin',
    '200': 'ExtraLight',
    '300': 'Light',
    '400': 'Regular',
    '500': 'Medium',
    '600': 'SemiBold',
    '700': 'Bold',
    '800': 'ExtraBold',
    '900': 'Black',
    bold: 'Bold',
    semibold: 'SemiBold',
    medium: 'Medium',
    light: 'Light',
    regular: 'Regular',
    normal: 'Regular',
  };
  const style = weightMap[fontWeight?.toLowerCase()] || 'Regular';

  // Try exact font, fall back to Inter
  try {
    await figma.loadFontAsync({ family: fontFamily || 'Inter', style });
    return { family: fontFamily || 'Inter', style };
  } catch {
    try {
      await figma.loadFontAsync({ family: 'Inter', style });
      return { family: 'Inter', style };
    } catch {
      await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
      return { family: 'Inter', style: 'Regular' };
    }
  }
}

// ─── Layer Builders ──────────────────────────────────────────────────────────

async function buildLayer(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): Promise<SceneNode | null> {
  figma.ui.postMessage({ type: 'progress', message: `Creating: ${layer.name}` });

  switch (layer.type) {
    case 'FRAME':
      return await buildFrame(layer, parent);
    case 'RECTANGLE':
      return buildRectangle(layer, parent);
    case 'TEXT':
      return await buildText(layer, parent);
    case 'ELLIPSE':
      return buildEllipse(layer, parent);
    case 'LINE':
      return buildLine(layer, parent);
    case 'GROUP':
      return await buildGroup(layer, parent);
    default:
      return buildRectangle(layer, parent);
  }
}

async function buildFrame(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): Promise<FrameNode> {
  const frame = figma.createFrame();
  frame.name = layer.name;
  frame.x = layer.x;
  frame.y = layer.y;
  frame.resize(Math.max(layer.width, 1), Math.max(layer.height, 1));

  if (layer.fill) applyFill(frame, layer.fill);
  else frame.fills = [];

  if (layer.cornerRadius) frame.cornerRadius = layer.cornerRadius;
  if (layer.opacity !== undefined) frame.opacity = layer.opacity;
  if (layer.shadow) applyShadow(frame);
  if (layer.border) applyBorder(frame, layer.border);

  if (layer.layoutMode && layer.layoutMode !== 'NONE') {
    frame.layoutMode = layer.layoutMode;
    frame.paddingTop = layer.paddingTop || 0;
    frame.paddingBottom = layer.paddingBottom || 0;
    frame.paddingLeft = layer.paddingLeft || 0;
    frame.paddingRight = layer.paddingRight || 0;
    frame.itemSpacing = layer.gap || 0;
    frame.primaryAxisSizingMode = 'AUTO';
    frame.counterAxisSizingMode = 'AUTO';
  }

  // Add to parent first
  if (parent.type === 'PAGE' || parent.type === 'FRAME') {
    (parent as FrameNode | PageNode).appendChild(frame);
  }

  // Build children recursively
  if (layer.children) {
    for (const child of layer.children) {
      await buildLayer(child, frame);
    }
  }

  return frame;
}

function buildRectangle(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): RectangleNode {
  const rect = figma.createRectangle();
  rect.name = layer.name;
  rect.x = layer.x;
  rect.y = layer.y;
  rect.resize(Math.max(layer.width, 1), Math.max(layer.height, 1));

  if (layer.fill) applyFill(rect, layer.fill);
  if (layer.cornerRadius) rect.cornerRadius = layer.cornerRadius;
  if (layer.opacity !== undefined) rect.opacity = layer.opacity;
  if (layer.shadow) applyShadow(rect);
  if (layer.border) applyBorder(rect, layer.border);

  if (parent.type === 'PAGE' || parent.type === 'FRAME') {
    (parent as FrameNode | PageNode).appendChild(rect);
  }
  return rect;
}

async function buildText(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): Promise<TextNode> {
  const text = figma.createText();

  const font = await loadFont(layer.fontFamily || 'Inter', layer.fontWeight || 'Regular');
  text.fontName = font;
  text.name = layer.name;
  text.x = layer.x;
  text.y = layer.y;
  text.characters = layer.content || '';
  text.fontSize = layer.fontSize || 14;

  if (layer.color) {
    const rgb = hexToRgb(layer.color);
    text.fills = [{ type: 'SOLID', color: rgb }];
  }

  if (layer.textAlign) {
    const alignMap: Record<string, 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED'> = {
      left: 'LEFT', center: 'CENTER', right: 'RIGHT', justify: 'JUSTIFIED',
    };
    text.textAlignHorizontal = alignMap[layer.textAlign.toLowerCase()] || 'LEFT';
  }

  if (layer.letterSpacing) text.letterSpacing = { value: layer.letterSpacing, unit: 'PIXELS' };
  if (layer.lineHeight) text.lineHeight = { value: layer.lineHeight, unit: 'PIXELS' };
  if (layer.opacity !== undefined) text.opacity = layer.opacity;

  // Resize to fit or set width
  if (layer.width > 0) {
    text.textAutoResize = 'HEIGHT';
    text.resize(layer.width, text.height);
  }

  if (parent.type === 'PAGE' || parent.type === 'FRAME') {
    (parent as FrameNode | PageNode).appendChild(text);
  }
  return text;
}

function buildEllipse(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): EllipseNode {
  const ellipse = figma.createEllipse();
  ellipse.name = layer.name;
  ellipse.x = layer.x;
  ellipse.y = layer.y;
  ellipse.resize(Math.max(layer.width, 1), Math.max(layer.height, 1));

  if (layer.fill) applyFill(ellipse, layer.fill);
  if (layer.border) applyBorder(ellipse, layer.border);
  if (layer.opacity !== undefined) ellipse.opacity = layer.opacity;
  if (layer.shadow) applyShadow(ellipse);

  if (parent.type === 'PAGE' || parent.type === 'FRAME') {
    (parent as FrameNode | PageNode).appendChild(ellipse);
  }
  return ellipse;
}

function buildLine(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): LineNode {
  const line = figma.createLine();
  line.name = layer.name;
  line.x = layer.x;
  line.y = layer.y;
  line.resize(Math.max(layer.width, 1), 0);

  const color = layer.fill || layer.color || '#E0E0E0';
  const rgb = hexToRgb(color);
  line.strokes = [{ type: 'SOLID', color: rgb }];
  line.strokeWeight = layer.height || 1;

  if (parent.type === 'PAGE' || parent.type === 'FRAME') {
    (parent as FrameNode | PageNode).appendChild(line);
  }
  return line;
}

async function buildGroup(layer: DesignLayer, parent: FrameNode | GroupNode | PageNode): Promise<FrameNode> {
  // Use a frame without fill to simulate group
  return await buildFrame({ ...layer, fill: undefined }, parent);
}

// ─── Main Build Function ─────────────────────────────────────────────────────

async function buildFigmaDesign(designTree: DesignTree) {
  const page = figma.currentPage;

  // Create root frame
  const rootFrame = figma.createFrame();
  rootFrame.name = designTree.frame.name || 'Converted Design';
  rootFrame.resize(designTree.frame.width || 1440, designTree.frame.height || 900);
  rootFrame.x = 0;
  rootFrame.y = 0;

  if (designTree.frame.background) {
    applyFill(rootFrame, designTree.frame.background);
  }

  page.appendChild(rootFrame);

  // Build all layers
  let count = 0;
  const total = countLayers(designTree.layers);

  for (const layer of designTree.layers) {
    await buildLayer(layer, rootFrame);
    count++;
    figma.ui.postMessage({
      type: 'progress',
      message: `Building layers... ${count}/${total}`,
      percent: Math.round((count / total) * 100),
    });
  }

  // Zoom to fit
  figma.viewport.scrollAndZoomIntoView([rootFrame]);
  figma.currentPage.selection = [rootFrame];
}

function countLayers(layers: DesignLayer[]): number {
  return layers.reduce((sum, l) => sum + 1 + (l.children ? countLayers(l.children) : 0), 0);
}
