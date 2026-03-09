export interface DesignTree {
  name: string;
  frame: {
    width: number;
    height: number;
    background: string;
  };
  layers: DesignLayer[];
}

export interface AutoLayout {
  direction: 'horizontal' | 'vertical';
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  gap?: number;
}

export interface Shadow {
  color?: string;
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  opacity?: number;
}

export interface Gradient {
  from: string;
  to: string;
  angle?: number;
}

export interface DesignLayer {
  type: 'FRAME' | 'RECTANGLE' | 'TEXT' | 'ELLIPSE' | 'LINE' | 'IMAGE' | 'GROUP';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;

  // Fills
  fill?: string;
  fillOpacity?: number;
  gradient?: Gradient;

  // Stroke
  stroke?: string;
  strokeWidth?: number;

  // Shape
  cornerRadius?: number | { tl: number; tr: number; br: number; bl: number };
  opacity?: number;

  // Effects
  shadow?: Shadow;
  blur?: number;

  // Text-specific
  content?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  color?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: number;
  letterSpacing?: number;

  // Layout
  autoLayout?: AutoLayout;

  // Children (for FRAME/GROUP)
  children?: DesignLayer[];
}

export type PluginMessage =
  | { type: 'get-api-key' }
  | { type: 'save-api-key'; key: string }
  | { type: 'generate-design'; designTree: DesignTree }
  | { type: 'cancel' };

export type UIMessage =
  | { type: 'api-key-result'; key: string }
  | { type: 'api-key-saved' }
  | { type: 'progress'; message: string; percent: number }
  | { type: 'done'; message: string }
  | { type: 'error'; message: string };
