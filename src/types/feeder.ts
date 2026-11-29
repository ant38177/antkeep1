export type DishShape = 'round' | 'square' | 'polygon';

export type FootingPattern =
  | 'flat'
  | 'concentric_cross'
  | 'pins'
  | 'corrugated';

export type AntScalePreset = 'none' | 'small' | 'medium' | 'large';

export interface FeederParams {
  shapeType: DishShape;
  polygonSides: number;   // 多角形時の角数 (3 - 12)
  outerW: number;         // 上部外径 / 幅 (mm)
  outerL: number;         // 四角型時の奥行 (mm)
  lockSquare: boolean;    // 正方形に固定
  cornerRadius: number;   // 四角型時の角丸半径 (mm)
  slopeWidth: number;     // 片側スロープ拡張幅 (mm)
  bottomT: number;        // 底の厚み (mm)
  dishDepth: number;      // 皿の内側の深さ (mm)
  wallT: number;          // 外周壁の厚み (mm)

  pattern: FootingPattern;
  ribHeightRatio: number; // 足場の高さ比率 (0.4 - 1.0)

  // 同心リング＋十字スリット
  numRings: number;       // リング数
  ribT: number;           // リブ厚み (mm)
  channelW: number;       // 十字スリット幅 (mm)

  // 突起（ピン）
  pinD: number;           // 突起直径 (mm)
  pinSpacing: number;     // 突起間隔 (mm)

  // 波板状（並列リブ）
  wavePitch: number;      // 波板ピッチ (mm)
  waveCrossSlit: boolean; // 中央流路スリット

  // 脚（高床スタンド）
  hasLegs: boolean;
  legCount: 3 | 4 | 6;
  legH: number;           // 脚の高さ (mm)
  legD: number;           // 脚の太さ (mm)

  // 取っ手（外壁延長タイプ）
  hasHandle: boolean;
  handleW: number;        // 取っ手の幅 (mm)
  handleH: number;        // 取っ手の高さ (mm, 皿底面基準)
  handleBothSides: boolean;
}

export interface PreviewSettings {
  filamentColor: string;
  nectarLevel: number;    // 0.0 - 0.9
  antScale: AntScalePreset;
  crossSection: boolean;
  autoRotate: boolean;
}

export interface FeederPreset {
  id: string;
  name: string;
  summary: string;
  params: FeederParams;
}

export const DEFAULT_FEEDER_PARAMS: FeederParams = {
  shapeType: 'round',
  polygonSides: 6,
  outerW: 17.0,
  outerL: 17.0,
  lockSquare: true,
  cornerRadius: 3.0,
  slopeWidth: 1.5,
  bottomT: 2.0,
  dishDepth: 2.0,
  wallT: 1.2,

  pattern: 'concentric_cross',
  ribHeightRatio: 1.0,

  numRings: 3,
  ribT: 0.8,
  channelW: 1.8,

  pinD: 1.1,
  pinSpacing: 2.4,

  wavePitch: 2.2,
  waveCrossSlit: true,

  hasLegs: false,
  legCount: 4,
  legH: 2.5,
  legD: 2.8,

  hasHandle: true,
  handleW: 4.0,
  handleH: 20.0,
  handleBothSides: false,
};

export const FEEDER_PRESETS: FeederPreset[] = [
  {
    id: 'cross-20',
    name: '十字拡散・20mm版（標準）',
    summary: '外径17mm / 底面20mm · 3リング · 取っ手20mm',
    params: { ...DEFAULT_FEEDER_PARAMS },
  },
  {
    id: 'cross-25',
    name: '十字拡散・25mm版（大型）',
    summary: '外径22mm / 底面25mm · 4リング · 取っ手20mm',
    params: {
      ...DEFAULT_FEEDER_PARAMS,
      outerW: 22.0,
      outerL: 22.0,
      numRings: 4,
    },
  },
  {
    id: 'square-corrugated',
    name: '角型・波板リブ（取っ手なし）',
    summary: '24×20mm角丸 · 並列ウェーブ溝 · 省スペース配置',
    params: {
      ...DEFAULT_FEEDER_PARAMS,
      shapeType: 'square',
      outerW: 24.0,
      outerL: 20.0,
      lockSquare: false,
      cornerRadius: 3.5,
      slopeWidth: 1.5,
      pattern: 'corrugated',
      ribHeightRatio: 0.9,
      ribT: 0.8,
      wavePitch: 2.2,
      waveCrossSlit: true,
      channelW: 1.8,
      hasLegs: false,
      hasHandle: false,
    },
  },
  {
    id: 'pins-nano',
    name: '突起グリッド（超小型アリ用）',
    summary: '外径18mm · 浅底1.6mm · ピン足場 · 高床3脚',
    params: {
      ...DEFAULT_FEEDER_PARAMS,
      outerW: 18.0,
      outerL: 18.0,
      dishDepth: 1.6,
      pattern: 'pins',
      ribHeightRatio: 0.95,
      pinD: 1.0,
      pinSpacing: 2.2,
      hasLegs: true,
      legCount: 3,
      legH: 2.0,
      legD: 2.6,
      hasHandle: true,
      handleH: 16.0,
    },
  },
  {
    id: 'hex-cross',
    name: '六角形・十字拡散（6角形）',
    summary: '外径22mm · 6角形 · 3リング＋十字 · 高床4脚',
    params: {
      ...DEFAULT_FEEDER_PARAMS,
      shapeType: 'polygon',
      polygonSides: 6,
      outerW: 22.0,
      outerL: 22.0,
      slopeWidth: 1.5,
      pattern: 'concentric_cross',
      numRings: 3,
      hasLegs: true,
      legCount: 4,
      legH: 2.0,
      legD: 2.6,
      hasHandle: true,
      handleH: 18.0,
    },
  },
];

export const FILAMENT_SWATCHES = [
  { id: 'white', label: 'マットホワイト', hex: '#F4F3EE' },
  { id: 'slate', label: 'チャコール', hex: '#2B303A' },
  { id: 'sand', label: 'サンドベージュ', hex: '#D8CFC2' },
  { id: 'amber', label: 'クリアアンバー', hex: '#D9822B' },
  { id: 'sage', label: 'セージグリーン', hex: '#6B8F71' },
];
