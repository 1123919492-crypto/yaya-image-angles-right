
export interface GeneratedImage {
  id: string;
  version: number;
  url: string;
  timestamp: number;
  prompt: string;
}

export enum StylePreset {
  NONE = "无",
  CYBERPUNK = "赛博朋克 (Cyberpunk)",
  ANIME = "日系动漫 (Anime)",
  REALISTIC = "超写实 (Hyper Realistic)",
  WATERCOLOR = "水彩 (Watercolor)",
  OIL_PAINTING = "油画 (Oil Painting)",
  SKETCH = "素描 (Sketch)",
  CLAY = "粘土风 (Clay Animation)",
  FILM = "胶片感 (Vintage Film)",
  MINIMALIST = "极简主义 (Minimalist)",
  PIXEL_ART = "像素风 (Pixel Art)"
}

export enum ReferenceType {
  STYLE = "风格参考",
  SUBJECT = "主体参考",
  SCENE = "场景参考"
}

export interface SavedConfiguration {
  id: string;
  name: string;
  timestamp: number;
  // Camera
  pan: number;
  tilt: number;
  shotSize: ShotSize;
  focusMode: number;
  clarity: ClarityLevel;
  wideAngle: boolean;
  aspectRatio: AspectRatio;
  // Style
  stylePreset: StylePreset;
  // Prompt
  prompt: string;
}

export interface AppState {
  originalImage: File | null;
  originalImagePreview: string | null;
  styleImage: File | null; 
  styleImagePreview: string | null;
  referenceType: ReferenceType;
  stylePreset: StylePreset;
  prompt: string;
  isGenerating: boolean;
  error: string | null;
  resultImage: GeneratedImage | null;
  history: GeneratedImage[];
  autoUpdate: boolean;
  nextVersion: number;
  savedConfigs: SavedConfiguration[];
}

export enum AspectRatio {
  SQUARE = "1:1",
  PORTRAIT = "3:4",
  LANDSCAPE = "4:3",
  WIDE = "16:9",
  TALL = "9:16"
}

export enum ShotSize {
  EXTREME_LONG = "远景",
  LONG = "全景",
  MEDIUM = "中景",
  CLOSE_UP = "特写",
  EXTREME_CLOSE_UP = "极特写"
}

export enum FocusMode {
  DEEP = "全焦 (清晰)",
  SHALLOW = "浅景深 (虚化背景)",
  MACRO = "微距"
}

export enum ClarityLevel {
  STANDARD = "标准",
  HIGH = "高清",
  ULTRA = "超清 4K"
}
