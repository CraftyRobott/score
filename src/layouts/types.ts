/** Portable, data-only layout document types used by both the app renderer and Menu Studio. */
export type LayoutNodeType =
  | "screen" | "container" | "stack" | "grid" | "text" | "image"
  | "button" | "navigation" | "tabs" | "scoreboard-list" | "game-card" | "team-score" | "custom";

export type LayoutBreakpoint = "mobile" | "tablet" | "desktop";
export type LayoutLength = number | "auto" | "fill";

export interface LayoutStyle {
  width?: LayoutLength;
  height?: LayoutLength;
  minWidth?: number;
  minHeight?: number;
  padding?: number | [number, number] | [number, number, number, number];
  gap?: number;
  background?: string;
  color?: string;
  borderColor?: string;
  borderWidth?: number;
  radius?: number;
  fontSize?: number;
  fontWeight?: number | "normal" | "bold";
  textAlign?: "left" | "center" | "right";
  direction?: "row" | "column";
  align?: "start" | "center" | "end" | "stretch";
  justify?: "start" | "center" | "end" | "between";
  [property: string]: unknown;
}

export interface LayoutNode {
  /** Stable ID used by selection, layers, and history. */
  id: string;
  type: LayoutNodeType;
  name: string;
  visible?: boolean;
  locked?: boolean;
  style?: LayoutStyle;
  /** Style applied to each repeated item in collection components. */
  itemStyle?: LayoutStyle;
  /** A binding path such as game.home.score; never executable code. */
  binding?: string;
  text?: string;
  children?: LayoutNode[];
  responsive?: Partial<Record<LayoutBreakpoint, Partial<LayoutStyle>>>;
  props?: Record<string, string | number | boolean | null>;
}

export interface LayoutTheme { name: string; tokens: Record<string, string>; }
export interface LayoutDocument {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  canvas: { width: number; minHeight: number };
  themes: { light: LayoutTheme; dark: LayoutTheme };
  root: LayoutNode;
}
