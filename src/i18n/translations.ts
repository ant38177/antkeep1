import { AntScalePreset, DishShape, FootingPattern } from '../types/feeder';

export type AppLang = 'ja' | 'en';

export interface PresetCopy {
  name: string;
  summary: string;
}

export const PRESET_TRANSLATIONS: Record<AppLang, Record<string, PresetCopy>> = {
  ja: {
    'cross-20': {
      name: '十字拡散・20mm版（標準）',
      summary: '外径17mm / 底面20mm · 3リング · 取っ手20mm',
    },
    'cross-25': {
      name: '十字拡散・25mm版（大型）',
      summary: '外径22mm / 底面25mm · 4リング · 取っ手20mm',
    },
    'square-corrugated': {
      name: '角型・波板リブ（取っ手なし）',
      summary: '24×20mm角丸 · 並列ウェーブ溝 · 省スペース配置',
    },
    'pins-nano': {
      name: '突起グリッド（超小型アリ用）',
      summary: '外径18mm · 浅底1.6mm · ピン足場 · 高床3脚',
    },
    'hex-cross': {
      name: '六角形・十字拡散（6角形）',
      summary: '外径22mm · 6角形 · 3リング＋十字 · 高床4脚',
    },
  },
  en: {
    'cross-20': {
      name: 'Cross-Diffusion 20mm (Standard)',
      summary: 'Top 17mm / Base 20mm · 3 rings · 20mm handle',
    },
    'cross-25': {
      name: 'Cross-Diffusion 25mm (Large)',
      summary: 'Top 22mm / Base 25mm · 4 rings · 20mm handle',
    },
    'square-corrugated': {
      name: 'Square Corrugated (No Handle)',
      summary: '24×20mm rounded · Wave ribs · Compact',
    },
    'pins-nano': {
      name: 'Pin Grid (Nano Ants)',
      summary: '18mm OD · 1.6mm shallow · Pins · 3 legs',
    },
    'hex-cross': {
      name: 'Hexagon Cross-Diffusion (6-sided)',
      summary: '22mm OD · Hexagon · 3 rings + cross · 4 legs',
    },
  },
};

export const SWATCH_LABELS: Record<AppLang, Record<string, string>> = {
  ja: {
    white: 'マットホワイト',
    slate: 'チャコール',
    sand: 'サンドベージュ',
    amber: 'クリアアンバー',
    sage: 'セージグリーン',
  },
  en: {
    white: 'Matte White',
    slate: 'Charcoal',
    sand: 'Sand Beige',
    amber: 'Clear Amber',
    sage: 'Sage Green',
  },
};

export interface AppStrings {
  appTitle: string;
  pageTitle: string;
  creatorLabel: string;
  viewport: {
    contextLostTitle: string;
    contextLostDesc: string;
    baseLabel: string;
    heightLabel: string;
    capacityLabel: string;
    capacityApproxPrefix: string;
    hidePanel: string;
    showPanel: string;
    hideDock: string;
    showDock: string;
    camera: {
      iso: string;
      top: string;
      side: string;
      closeup: string;
    };
    nectarFill: string;
    antScale: string;
    antScales: Record<AntScalePreset, string>;
    crossSection: string;
    autoRotate: string;
    filamentAria: string;
  };
  panel: {
    presets: string;
    resetDefaults: string;
    customSettings: string;
    step1Title: string;
    shapes: Record<DishShape, string>;
    polygonBadge: (sides: number) => string;
    polygonPickSides: string;
    polygonSideChip: (sides: number) => string;
    polygonSliderLabel: string;
    polygonSideUnit: string;
    lockSquare: string;
    cornerRadius: string;
    step2Title: string;
    patterns: Record<FootingPattern, { label: string; desc: string }>;
    ribHeightRatio: string;
    ribHeightHint: (pct: number) => string;
    numRings: string;
    ringsUnit: string;
    ringThickness: string;
    crossSlitWidth: string;
    pinDiameter: string;
    pinSpacing: string;
    ribThickness: string;
    wavePitch: string;
    waveCrossSlit: string;
    centerChannelWidth: string;
    step3Title: string;
    legsTitle: string;
    legsDesc: string;
    legCount: string;
    legCountChip: (cnt: number) => string;
    legHeight: string;
    legDiameter: string;
    handleTitle: string;
    handleDesc: string;
    handleWidth: string;
    handleHeight: string;
    handleHeightHint: string;
    handleBothSides: string;
    step4Title: string;
    sizeSummary: (maxW: number, maxL: number | null, totalH: number) => string;
    outerDiameterRound: string;
    outerDiameterPolygon: string;
    outerWidthSquare: string;
    outerDepthSquare: string;
    slopeWidth: string;
    slopeHint: string;
    bottomThickness: string;
    bottomHint: string;
    dishDepth: string;
    wallThickness: string;
    slicerTitle: string;
    slicerBadge: string;
    slicerBodyPrefix: string;
    slicerBodyHighlight: string;
    slicerBodySuffix: string;
    meshMeta: (tris: string) => string;
    outputFormat: string;
    fileName: string;
    resetAutoName: string;
    saveStl: string;
    saveScad: string;
    saveAs: string;
    viewScad: string;
    copyScad: string;
    copied: string;
  };
  saveAsModal: {
    title: string;
    formatStl: string;
    formatScad: string;
    formatPrefix: string;
    fileNameLabel: string;
    resetAutoName: string;
    previewPrefix: string;
    cancel: string;
    confirm: string;
    closeAria: string;
  };
  scadModal: {
    title: string;
    copy: string;
    copied: string;
    saveAs: string;
    saveFile: string;
    closeAria: string;
  };
}

export const STRINGS: Record<AppLang, AppStrings> = {
  ja: {
    appTitle: 'アリ用 蜜エサ皿メーカー',
    pageTitle: 'アリ用 蜜エサ皿メーカー | 3Dモデル作成',
    creatorLabel: 'by',
    viewport: {
      contextLostTitle: '3Dビューポートを一時停止中',
      contextLostDesc:
        'WebGLコンテキストが解放されました。再読み込みするとプレビューが復帰します。',
      baseLabel: '底面',
      heightLabel: '全高',
      capacityLabel: '容量目安',
      capacityApproxPrefix: '約',
      hidePanel: '設定パネルを隠す',
      showPanel: '設定パネルを開く',
      hideDock: '▾ 表示ツールを畳む',
      showDock: '▴ 表示ツールを開く',
      camera: {
        iso: '斜め',
        top: '上面',
        side: '側面',
        closeup: '拡大',
      },
      nectarFill: '蜜の試注',
      antScale: 'アリ比較',
      antScales: {
        none: 'なし',
        small: '小型種 (2.5mm)',
        medium: '中型種 (5.2mm)',
        large: '大型種 (11mm)',
      },
      crossSection: '断面チェック',
      autoRotate: '回転',
      filamentAria: 'フィラメント色',
    },
    panel: {
      presets: 'プリセット',
      resetDefaults: '初期値に戻す',
      customSettings: 'カスタム設定',
      step1Title: '1. 基本形状（丸 / 四角 / 多角形）',
      shapes: {
        round: '丸型',
        square: '四角型',
        polygon: '多角形',
      },
      polygonBadge: (sides) => `正${sides}角形`,
      polygonPickSides: '角数を選択',
      polygonSideChip: (sides) => `${sides}角`,
      polygonSliderLabel: '何角形（3〜12角形）',
      polygonSideUnit: '角',
      lockSquare: '正方形に固定',
      cornerRadius: '角丸の半径',
      step2Title: '2. 内部の足場（十字・グリッド等）',
      patterns: {
        concentric_cross: { label: '同心リング＋十字', desc: '4方向へ均一拡散' },
        pins: { label: '突起グリッド', desc: '小型種向けの点足場' },
        corrugated: { label: '波板リブ', desc: '毛細管で薄く広げる' },
        flat: { label: 'ただの皿', desc: 'フラット・コットン併用' },
      },
      ribHeightRatio: '足場の高さ比率',
      ribHeightHint: (pct) => `深さに対し ${pct}%`,
      numRings: '同心リングの数',
      ringsUnit: '本',
      ringThickness: 'リングの厚み',
      crossSlitWidth: '十字スリット幅',
      pinDiameter: '突起（ピン）の太さ',
      pinSpacing: '突起の中心間隔',
      ribThickness: 'リブ（畝）の厚み',
      wavePitch: '波板ピッチ（間隔）',
      waveCrossSlit: '中央に導液スリットを入れる',
      centerChannelWidth: '中央スリット幅',
      step3Title: '3. 脚・取っ手の有無',
      legsTitle: '高床用の脚',
      legsDesc: '群れを潰さず置きやすく、床面の湿気対策にも有効',
      legCount: '脚の本数',
      legCountChip: (cnt) => `${cnt}本`,
      legHeight: '脚の高さ',
      legDiameter: '脚の直径',
      handleTitle: '取っ手（外壁延長タイプ）',
      handleDesc: 'ピンセットや指で安全に出し入れ可能',
      handleWidth: '取っ手の幅',
      handleHeight: '取っ手の高さ',
      handleHeightHint: '皿底面基準',
      handleBothSides: '両側に対称配置する',
      step4Title: '4. サイズ・スロープ・厚み',
      sizeSummary: (maxW, maxL, totalH) =>
        `底面 ${maxW}${maxL !== null ? `×${maxL}` : ''} mm · 本体高 ${totalH} mm`,
      outerDiameterRound: '上部皿の外径',
      outerDiameterPolygon: '上部外接直径',
      outerWidthSquare: '上部の幅 (X)',
      outerDepthSquare: '上部の奥行 (Y)',
      slopeWidth: '登り用スロープ幅',
      slopeHint: '片側広がり',
      bottomThickness: '底の厚み',
      bottomHint: '漏れ防止',
      dishDepth: '皿の内深さ',
      wallThickness: '外周壁の厚み',
      slicerTitle: '推奨スライサー設定',
      slicerBadge: '充填率 100% 推奨',
      slicerBodyPrefix: '液体の蜜が積層の隙間から滲み出すのを防ぐため、スライサーでは',
      slicerBodyHighlight: '充填率（Infill）100%',
      slicerBodySuffix:
        '・壁ライン数3周以上・積層ピッチ 0.12〜0.20mm での出力を推奨します（素材：PETG / PLA）。',
      meshMeta: (tris) => `メッシュポリゴン数: ${tris} tris · STL座標: Z-up (mm)`,
      outputFormat: '出力形式',
      fileName: 'ファイル名',
      resetAutoName: '自動生成名に戻す',
      saveStl: 'STLを保存',
      saveScad: 'SCADを保存',
      saveAs: '名前を付けて保存',
      viewScad: 'OpenSCADを表示',
      copyScad: 'OpenSCADをコピー',
      copied: 'コピーしました',
    },
    saveAsModal: {
      title: '名前を付けて保存',
      formatStl: 'バイナリ STL (.stl)',
      formatScad: 'OpenSCAD (.scad)',
      formatPrefix: '出力形式:',
      fileNameLabel: 'ファイル名',
      resetAutoName: '自動生成名に戻す',
      previewPrefix: '保存ファイル名:',
      cancel: 'キャンセル',
      confirm: '保存する',
      closeAria: '閉じる',
    },
    scadModal: {
      title: 'OpenSCAD ソースコード',
      copy: 'コピー',
      copied: 'コピーしました',
      saveAs: '名前を付けて保存',
      saveFile: '.scad 保存',
      closeAria: '閉じる',
    },
  },
  en: {
    appTitle: 'Ant Nectar Dish Maker',
    pageTitle: 'Ant Nectar Dish Maker | 3D Print Designer',
    creatorLabel: 'by',
    viewport: {
      contextLostTitle: '3D Viewport Paused',
      contextLostDesc:
        'The WebGL context was released. Reload the page to restore the 3D preview.',
      baseLabel: 'Base',
      heightLabel: 'Height',
      capacityLabel: 'Est. Vol',
      capacityApproxPrefix: '~',
      hidePanel: 'Hide Panel',
      showPanel: 'Show Panel',
      hideDock: '▾ Hide View Tools',
      showDock: '▴ Show View Tools',
      camera: {
        iso: 'Iso',
        top: 'Top',
        side: 'Side',
        closeup: 'Zoom',
      },
      nectarFill: 'Nectar Fill',
      antScale: 'Ant Scale',
      antScales: {
        none: 'None',
        small: 'Small (2.5mm)',
        medium: 'Medium (5.2mm)',
        large: 'Large (11mm)',
      },
      crossSection: 'Cross-Section',
      autoRotate: 'Rotate',
      filamentAria: 'Filament color',
    },
    panel: {
      presets: 'Presets',
      resetDefaults: 'Reset Defaults',
      customSettings: 'Custom Settings',
      step1Title: '1. Base Shape (Round / Square / Polygon)',
      shapes: {
        round: 'Round',
        square: 'Square',
        polygon: 'Polygon',
      },
      polygonBadge: (sides) => `${sides}-gon`,
      polygonPickSides: 'Sides',
      polygonSideChip: (sides) => `${sides}`,
      polygonSliderLabel: 'Polygon Sides (3–12)',
      polygonSideUnit: 'sides',
      lockSquare: 'Lock to square',
      cornerRadius: 'Corner Radius',
      step2Title: '2. Internal Footing Pattern',
      patterns: {
        concentric_cross: { label: 'Concentric + Cross', desc: '4-way nectar flow' },
        pins: { label: 'Pin Grid', desc: 'Footing for tiny ants' },
        corrugated: { label: 'Wave Ribs', desc: 'Thin capillary spread' },
        flat: { label: 'Plain Dish', desc: 'Flat / cotton ready' },
      },
      ribHeightRatio: 'Footing Height Ratio',
      ribHeightHint: (pct) => `${pct}% of depth`,
      numRings: 'Concentric Rings',
      ringsUnit: 'rings',
      ringThickness: 'Ring Thickness',
      crossSlitWidth: 'Cross Slit Width',
      pinDiameter: 'Pin Diameter',
      pinSpacing: 'Pin Spacing',
      ribThickness: 'Rib Thickness',
      wavePitch: 'Wave Pitch',
      waveCrossSlit: 'Add center distribution channel',
      centerChannelWidth: 'Center Channel Width',
      step3Title: '3. Legs & Handle',
      legsTitle: 'Elevated Legs',
      legsDesc: 'Easier placement around ants and keeps dish off damp floors',
      legCount: 'Leg Count',
      legCountChip: (cnt) => `${cnt}`,
      legHeight: 'Leg Height',
      legDiameter: 'Leg Diameter',
      handleTitle: 'Wall-Extension Handle',
      handleDesc: 'Safe handling with tweezers or fingers',
      handleWidth: 'Handle Width',
      handleHeight: 'Handle Height',
      handleHeightHint: 'From dish base',
      handleBothSides: 'Symmetrical dual handles',
      step4Title: '4. Size, Slope & Wall Thickness',
      sizeSummary: (maxW, maxL, totalH) =>
        `Base ${maxW}${maxL !== null ? `×${maxL}` : ''} mm · Body ${totalH} mm`,
      outerDiameterRound: 'Top Outer Diameter',
      outerDiameterPolygon: 'Top Circumscribed Ø',
      outerWidthSquare: 'Top Width (X)',
      outerDepthSquare: 'Top Depth (Y)',
      slopeWidth: 'Climbing Slope Width',
      slopeHint: 'Per side',
      bottomThickness: 'Bottom Thickness',
      bottomHint: 'Leak-proof',
      dishDepth: 'Inner Dish Depth',
      wallThickness: 'Outer Wall Thickness',
      slicerTitle: 'Recommended Slicer Settings',
      slicerBadge: '100% Infill Recommended',
      slicerBodyPrefix: 'To prevent liquid nectar from seeping through layer lines, slice with ',
      slicerBodyHighlight: '100% Infill',
      slicerBodySuffix:
        ', 3+ wall loops, and 0.12–0.20mm layer height (PETG or PLA).',
      meshMeta: (tris) => `Mesh: ${tris} tris · STL coordinates: Z-up (mm)`,
      outputFormat: 'Format',
      fileName: 'File Name',
      resetAutoName: 'Reset to auto name',
      saveStl: 'Save STL',
      saveScad: 'Save SCAD',
      saveAs: 'Save As...',
      viewScad: 'View OpenSCAD',
      copyScad: 'Copy OpenSCAD',
      copied: 'Copied!',
    },
    saveAsModal: {
      title: 'Save As',
      formatStl: 'Binary STL (.stl)',
      formatScad: 'OpenSCAD (.scad)',
      formatPrefix: 'Format:',
      fileNameLabel: 'File Name',
      resetAutoName: 'Reset to auto name',
      previewPrefix: 'Output file:',
      cancel: 'Cancel',
      confirm: 'Save',
      closeAria: 'Close',
    },
    scadModal: {
      title: 'OpenSCAD Source Code',
      copy: 'Copy',
      copied: 'Copied!',
      saveAs: 'Save As...',
      saveFile: 'Save .scad',
      closeAria: 'Close',
    },
  },
};
