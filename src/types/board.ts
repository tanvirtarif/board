export type ToolType =
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'eraser'
  | 'select'
  | 'lasso'
  | 'shape'
  | 'text'
  | 'sticky'
  | 'hand';

export type PenStyle = 'pen' | 'pencil' | 'marker' | 'brush' | 'dashed';
export type EraserMode = 'partial' | 'whole';
export type PageBackground =
  | 'black'
  | 'white'
  | 'grid'
  | 'lined'
  | 'dark-grid'
  | 'green'
  | 'dots';

export type CanvasMode = 'slides' | 'infinite';
export type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export type ShapeKind =
  // Basic
  | 'line'
  | 'arrow'
  | 'double-arrow'
  | 'curved-arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'callout'
  // Math & Data
  | 'table'
  | 'xy-axes'
  | 'graph-paper'
  | 'cube-3d'
  | 'cylinder-3d'
  | 'cone-3d'
  | 'sphere-3d'
  | 'pyramid-3d'
  | 'prism-3d'
  // Logic Gates
  | 'gate-and'
  | 'gate-or'
  | 'gate-not'
  | 'gate-nand'
  | 'gate-nor'
  | 'gate-xor'
  | 'gate-xnor'
  // Electrical Circuits
  | 'circuit-resistor'
  | 'circuit-capacitor'
  | 'circuit-battery'
  | 'circuit-switch'
  | 'circuit-bulb'
  | 'circuit-diode'
  | 'circuit-ground'
  | 'circuit-meter'
  // Biology Diagrams
  | 'bio-animal-cell'
  | 'bio-plant-cell'
  | 'bio-neuron'
  | 'bio-dna'
  | 'bio-heart'
  | 'bio-chloroplast';

export interface StrokePoint {
  x: number;
  y: number;
  p?: number; // pressure 0..1
}

export interface BaseElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // radians
  opacity: number;
  locked?: boolean;
  groupId?: string;
  flipX?: boolean;
  flipY?: boolean;
}

export interface StrokeElement extends BaseElement {
  type: 'stroke' | 'highlighter' | 'eraser-mask';
  points: StrokePoint[];
  color: string;
  strokeWidth: number;
  penStyle?: PenStyle;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeKind: ShapeKind;
  color: string;
  fillColor: string;
  strokeWidth: number;
  rows?: number;
  cols?: number;
  dashed?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  color: string;
  fontSize: number;
  fontFamily: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  bulleted?: boolean;
}

export interface StickyElement extends BaseElement {
  type: 'sticky';
  text: string;
  bgColor: string;
  textColor: string;
  fontSize: number;
  fontFamily: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string; // data URL
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface EquationElement extends BaseElement {
  type: 'equation';
  latex: string;
  color: string;
  fontSize: number;
}

export interface GraphElement extends BaseElement {
  type: 'graph';
  expression: string;
  color: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | TextElement
  | StickyElement
  | ImageElement
  | EquationElement
  | GraphElement;

export interface PdfTextBox {
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
}

export interface BoardPage {
  id: string;
  noteId: string;
  order: number;
  background: PageBackground;
  width: number;
  height: number;
  elements: BoardElement[];
  pdfBgDataUrl?: string;
  pdfTextBoxes?: PdfTextBox[];
  updatedAt: number;
}

export interface FolderItem {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export interface NoteMeta {
  id: string;
  ownerId: string;
  title: string;
  folderId: string | null;
  tags: string[];
  pinned: boolean;
  trashed: boolean;
  trashedAt: number | null;
  canvasMode: CanvasMode;
  defaultBg: PageBackground;
  pageCount: number;
  activePageIndex: number;
  thumbnail?: string;
  shareId?: string;
  isShared?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface PenPreset {
  id: string;
  label: string;
  color: string;
  strokeWidth: number;
  penStyle: PenStyle;
}

export interface GeometryToolState {
  ruler: { active: boolean; x: number; y: number; rotation: number; length: number };
  protractor: { active: boolean; x: number; y: number; rotation: number; radius: number };
  compass: { active: boolean; x: number; y: number; radius: number; angle: number };
  setSquare: { active: boolean; x: number; y: number; rotation: number; size: number };
}

export interface ClassroomToolsState {
  curtain: { active: boolean; side: 'top' | 'bottom' | 'left' | 'right'; ratio: number };
  spotlight: { active: boolean; x: number; y: number; radius: number; shape: 'circle' | 'rect' };
  timerOpen: boolean;
  calculatorOpen: boolean;
}
