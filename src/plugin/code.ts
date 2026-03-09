/// <reference types="@figma/plugin-typings" />

import { DesignTree, DesignLayer } from '../shared/types';

figma.showUI(__html__, { width: 480, height: 640, title: 'Screenshot to Figma' });

// ─── Message Handler ───────────────────────────────────────────────────────────
figma.ui.onmessage = async (msg) => {
  switch (msg.type) {
    case 'get-api-key':
      const key = await figma.clientStorage.getAsync('openrouter-api-key');
      figma.ui.postMessage({ type: 'api-key-result', key: key || '' });
      break;

    case 'save-api-key':
      await figma.clientStorage.setAsync('openrouter-api-key', msg.key);
      figma.ui.postMessage({ type: 'api-key-saved' });
      break;

    case 'generate-design':
      await generateDesign(msg.designTree);
      break;

    case 'cancel':
      figma.closePlugin();
      break;
  }
};

// ─── Main Generation Function ──────────────────────────────────────────────────
async function generateDesign(designTree: DesignTree) {
  try {
    figma.ui.postMessage({ type: 'progress', message: 'Creating frame...', percent: 5 });

    const page = figma.currentPage;

    // Create root frame
    const rootFrame = figma.createFrame();
    rootFrame.name = designTree.name || 'Imported Design';
    rootFrame.resize(designTree.frame.width, designTree.frame.height);
    rootFrame.x = getNextXPosition();
    rootFrame.y = 100;

    // Background color
    if (designTree.frame.background) {
      const color = hexToRgb(designTree.frame.background);
      rootFrame.fills = [{ type: 'SOLID', color }];
    }

    page.appendChild(rootFrame);

    const total = designTree.layers.length;
    let processed = 0;

    // Process layers in order (back to front)
    for (const layer of designTree.layers) {
      const percent = 10 + Math.round((processed / total) * 85);
      figma.ui.postMessage({
        type: 'progress',
        message: `Creating layer: ${layer.name || layer.type}...`,
        percent
      });

      await createLayer(layer, rootFrame);
      processed++;
    }

    // Select and zoom to the new frame
    figma.currentPage.selection = [rootFrame];
    figma.viewport.scrollAndZoomIntoView([rootFrame]);

    figma.ui.postMessage({ type: 'done', message: 'Design generated successfully!' });

  } catch (err: any) {
    figma.ui.postMessage({ type: 'error', message: err.message || 'Generation failed' });
  }
}

// ─── Layer Creator ─────────────────────────────────────────────────────────────
async function createLayer(layer: DesignLayer, parent: FrameNode | GroupNode): Promise<SceneNode | null> {
  try {
    switch (layer.type) {
      case 'FRAME':
        return await createFrameNode(layer, parent);
      case 'RECTANGLE':
        return createRectangleNode(layer, parent);
      case 'TEXT':
        return await createTextNode(layer, parent);
      case 'ELLIPSE':
        return createEllipseNode(layer, parent);
      case 'LINE':
        return createLineNode(layer, parent);
      case 'IMAGE':
        return createImagePlaceholder(layer, parent);
      default:
        return createRectangleNode(layer, parent);
    }
  } catch (e) {
    console.error(`Failed to create layer ${layer.name}:`, e);
    return null;
  }
}

// ─── Frame Node ───────────────────────────────────────────────────────────────
async function createFrameNode(layer: DesignLayer, parent: FrameNode | GroupNode): Promise<FrameNode> {
  const frame = figma.createFrame();
  frame.name = layer.name || 'Frame';
  frame.resize(layer.width || 100, layer.height || 100);
  frame.x = layer.x || 0;
  frame.y = layer.y || 0;

  applyFills(frame, layer);
  applyCornerRadius(frame, layer);
  applyEffects(frame, layer);
  applyStroke(frame, layer);
  applyOpacity(frame, layer);

  if (layer.autoLayout) {
    frame.layoutMode = layer.autoLayout.direction === 'horizontal' ? 'HORIZONTAL' : 'VERTICAL';
    frame.paddingLeft = layer.autoLayout.paddingLeft || 0;
    frame.paddingRight = layer.autoLayout.paddingRight || 0;
    frame.paddingTop = layer.autoLayout.paddingTop || 0;
    frame.paddingBottom = layer.autoLayout.paddingBottom || 0;
    frame.itemSpacing = layer.autoLayout.gap || 0;
    frame.primaryAxisAlignItems = 'MIN';
    frame.counterAxisAlignItems = 'MIN';
  }

  parent.appendChild(frame);

  // Process children recursively
  if (layer.children && layer.children.length > 0) {
    for (const child of layer.children) {
      await createLayer(child, frame);
    }
  }

  return frame;
}

// ─── Rectangle Node ───────────────────────────────────────────────────────────
function createRectangleNode(layer: DesignLayer, parent: FrameNode | GroupNode): RectangleNode {
  const rect = figma.createRectangle();
  rect.name = layer.name || 'Rectangle';
  rect.resize(layer.width || 100, layer.height || 50);
  rect.x = layer.x || 0;
  rect.y = layer.y || 0;

  applyFills(rect, layer);
  applyCornerRadius(rect, layer);
  applyEffects(rect, layer);
  applyStroke(rect, layer);
  applyOpacity(rect, layer);

  parent.appendChild(rect);
  return rect;
}

// ─── Text Node ────────────────────────────────────────────────────────────────
async function createTextNode(layer: DesignLayer, parent: FrameNode | GroupNode): Promise<TextNode> {
  const fontFamily = layer.fontFamily || 'Inter';
  const fontStyle = layer.fontWeight === 'Bold' || (layer.fontWeight && parseInt(layer.fontWeight) >= 600)
    ? 'Bold'
    : layer.fontWeight === 'Medium' || (layer.fontWeight && parseInt(layer.fontWeight) >= 500)
      ? 'Medium'
      : 'Regular';

  try {
    await figma.loadFontAsync({ family: fontFamily, style: fontStyle });
  } catch {
    await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  }

  const text = figma.createText();
  text.name = layer.name || 'Text';
  text.x = layer.x || 0;
  text.y = layer.y || 0;

  try {
    text.fontName = { family: fontFamily, style: fontStyle };
  } catch {
    text.fontName = { family: 'Inter', style: 'Regular' };
  }

  text.fontSize = layer.fontSize || 14;
  text.characters = layer.content || '';

  if (layer.lineHeight) {
    text.lineHeight = { value: layer.lineHeight, unit: 'PIXELS' };
  }
  if (layer.letterSpacing) {
    text.letterSpacing = { value: layer.letterSpacing, unit: 'PIXELS' };
  }

  // Text alignment
  if (layer.textAlign) {
    const alignMap: Record<string, 'LEFT' | 'CENTER' | 'RIGHT' | 'JUSTIFIED'> = {
      left: 'LEFT', center: 'CENTER', right: 'RIGHT', justify: 'JUSTIFIED'
    };
    text.textAlignHorizontal = alignMap[layer.textAlign] || 'LEFT';
  }

  // Text color
  if (layer.color) {
    const color = hexToRgb(layer.color);
    text.fills = [{ type: 'SOLID', color, opacity: layer.opacity ?? 1 }];
  }

  if (layer.width) {
    text.textAutoResize = 'HEIGHT';
    text.resize(layer.width, text.height);
  }

  applyOpacity(text, layer);
  parent.appendChild(text);
  return text;
}

// ─── Ellipse Node ─────────────────────────────────────────────────────────────
function createEllipseNode(layer: DesignLayer, parent: FrameNode | GroupNode): EllipseNode {
  const ellipse = figma.createEllipse();
  ellipse.name = layer.name || 'Ellipse';
  ellipse.resize(layer.width || 50, layer.height || 50);
  ellipse.x = layer.x || 0;
  ellipse.y = layer.y || 0;

  applyFills(ellipse, layer);
  applyEffects(ellipse, layer);
  applyStroke(ellipse, layer);
  applyOpacity(ellipse, layer);

  parent.appendChild(ellipse);
  return ellipse;
}

// ─── Line Node ────────────────────────────────────────────────────────────────
function createLineNode(layer: DesignLayer, parent: FrameNode | GroupNode): LineNode {
  const line = figma.createLine();
  line.name = layer.name || 'Line';
  line.x = layer.x || 0;
  line.y = layer.y || 0;
  line.resize(layer.width || 100, 0);

  if (layer.color) {
    const color = hexToRgb(layer.color);
    line.strokes = [{ type: 'SOLID', color }];
  }
  line.strokeWeight = layer.strokeWidth || 1;

  parent.appendChild(line);
  return line;
}

// ─── Image Placeholder ────────────────────────────────────────────────────────
function createImagePlaceholder(layer: DesignLayer, parent: FrameNode | GroupNode): RectangleNode {
  const rect = figma.createRectangle();
  rect.name = layer.name || 'Image';
  rect.resize(layer.width || 200, layer.height || 150);
  rect.x = layer.x || 0;
  rect.y = layer.y || 0;
  rect.fills = [{ type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.9 } }];
  rect.cornerRadius = typeof layer.cornerRadius === 'number' ? layer.cornerRadius : 0;

  parent.appendChild(rect);
  return rect;
}

// ─── Style Helpers ────────────────────────────────────────────────────────────
function applyFills(node: RectangleNode | FrameNode | EllipseNode, layer: DesignLayer) {
  if (layer.gradient) {
    const { from, to, angle } = layer.gradient;
    const rad = ((angle || 180) * Math.PI) / 180;
    const fromColor = hexToRgb(from);
    const toColor = hexToRgb(to);

    node.fills = [{
      type: 'GRADIENT_LINEAR',
      gradientTransform: [
        [Math.cos(rad), Math.sin(rad), 0.5 - 0.5 * Math.cos(rad) - 0.5 * Math.sin(rad)],
        [-Math.sin(rad), Math.cos(rad), 0.5 + 0.5 * Math.sin(rad) - 0.5 * Math.cos(rad)]
      ],
      gradientStops: [
        { position: 0, color: { ...fromColor, a: 1 } },
        { position: 1, color: { ...toColor, a: 1 } }
      ]
    }];
  } else if (layer.fill) {
    const color = hexToRgb(layer.fill);
    node.fills = [{ type: 'SOLID', color, opacity: layer.fillOpacity ?? 1 }];
  } else {
    node.fills = [];
  }
}

function applyCornerRadius(node: RectangleNode | FrameNode, layer: DesignLayer) {
  if (layer.cornerRadius !== undefined) {
    if (typeof layer.cornerRadius === 'number') {
      node.cornerRadius = layer.cornerRadius;
    } else if (typeof layer.cornerRadius === 'object') {
      const cr = layer.cornerRadius as any;
      node.cornerRadius = 0; // reset
      (node as any).topLeftRadius = cr.tl || 0;
      (node as any).topRightRadius = cr.tr || 0;
      (node as any).bottomRightRadius = cr.br || 0;
      (node as any).bottomLeftRadius = cr.bl || 0;
    }
  }
}

function applyEffects(node: RectangleNode | FrameNode | EllipseNode, layer: DesignLayer) {
  const effects: Effect[] = [];

  if (layer.shadow) {
    const s = layer.shadow;
    effects.push({
      type: 'DROP_SHADOW',
      color: { ...hexToRgb(s.color || '#000000'), a: s.opacity ?? 0.15 },
      offset: { x: s.x || 0, y: s.y || 4 },
      radius: s.blur || 8,
      spread: s.spread || 0,
      visible: true,
      blendMode: 'NORMAL'
    });
  }

  if (layer.blur) {
    effects.push({
      type: 'LAYER_BLUR',
      radius: layer.blur,
      visible: true,
      blurType: 'NORMAL',
    } as BlurEffectNormal);
  }

  node.effects = effects;
}

function applyStroke(node: RectangleNode | FrameNode | EllipseNode, layer: DesignLayer) {
  if (layer.stroke) {
    const color = hexToRgb(layer.stroke);
    node.strokes = [{ type: 'SOLID', color }];
    node.strokeWeight = layer.strokeWidth || 1;
    node.strokeAlign = 'INSIDE';
  }
}

function applyOpacity(node: SceneNode, layer: DesignLayer) {
  if (layer.opacity !== undefined && layer.opacity !== null) {
    (node as any).opacity = layer.opacity;
  }
}

// ─── Utils ────────────────────────────────────────────────────────────────────
function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean;
  const num = parseInt(full, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function getNextXPosition(): number {
  const nodes = figma.currentPage.children;
  if (nodes.length === 0) return 100;
  let maxX = 0;
  for (const node of nodes) {
    const right = node.x + ('width' in node ? (node as any).width : 0);
    if (right > maxX) maxX = right;
  }
  return maxX + 100;
}
