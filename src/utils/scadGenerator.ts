import { AppLang } from '../i18n/translations';
import { FeederParams } from '../types/feeder';

function f(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function generateOpenSCAD(params: FeederParams, lang: AppLang = 'ja'): string {
  const actualL = params.shapeType === 'square' ? params.outerL : params.outerW;
  const polySides = Math.max(3, Math.round(params.polygonSides));
  const cosHalf = Math.cos(Math.PI / polySides);
  const maxW =
    params.shapeType === 'polygon'
      ? (params.outerW / 2 + params.slopeWidth / cosHalf) * 2
      : params.outerW + params.slopeWidth * 2;
  const maxL =
    params.shapeType === 'polygon'
      ? maxW
      : actualL + params.slopeWidth * 2;
  const totalH = params.bottomT + params.dishDepth;
  const ribH = Math.max(0.3, params.dishDepth * params.ribHeightRatio);

  const shapeLabel =
    lang === 'en'
      ? params.shapeType === 'round'
        ? 'Round'
        : params.shapeType === 'square'
        ? 'Square'
        : `${polySides}-gon`
      : params.shapeType === 'round'
      ? '丸型'
      : params.shapeType === 'square'
      ? '四角型'
      : `${polySides}角形`;
  const patternLabels: Record<FeederParams['pattern'], string> =
    lang === 'en'
      ? {
          flat: 'Plain Flat Dish',
          concentric_cross: 'Concentric Rings + Cross Slit',
          pins: 'Pin Grid',
          corrugated: 'Corrugated Wave Ribs',
        }
      : {
          flat: 'フラット（ただの皿）',
          concentric_cross: '同心リング＋十字スリット',
          pins: '突起（ピン）グリッド',
          corrugated: '波板状（並列リブ）',
        };

  const lines: string[] =
    lang === 'en'
      ? [
          `// --- Ant Nectar Dish Maker (${shapeLabel} / ${patternLabels[params.pattern]}) ---`,
          `//`,
          `// [Recommended Slicer Settings (Leak-Proof)]`,
          `// - Infill         : 100% Recommended`,
          `// - Layer Height   : 0.12mm - 0.20mm`,
          `// - Wall Loops     : 3+ perimeters`,
          `// - Filament       : PETG or PLA`,
          `// - Supports       : ${params.hasLegs ? 'Enable if leg span requires support' : 'None'}`,
          ``,
          `// [Base Dimensions (mm)]`,
        ]
      : [
          `// --- アリ用 蜜エサ皿メーカー (${shapeLabel} / ${patternLabels[params.pattern]}) ---`,
          `//`,
          `// 【推奨スライサー設定（蜜の水漏れ・滲み出し防止）】`,
          `// ・充填率 (Infill)   : 100% 推奨`,
          `// ・積層ピッチ        : 0.12mm 〜 0.20mm`,
          `// ・壁ライン数        : 3周以上`,
          `// ・推奨フィラメント  : PETG または PLA`,
          `// ・サポート材        : ${params.hasLegs ? '脚の隙間が広い場合は必要に応じてオン' : '不要'}`,
          ``,
          `// 【基本寸法パラメータ（mm）】`,
        ];

  const isEn = lang === 'en';
  lines.push(
    `shape_type    = "${params.shapeType}";`,
    `poly_sides    = ${polySides}; // ${isEn ? 'Polygon side count' : '多角形時の角数'}`,
    `outer_w       = ${f(params.outerW)}; // ${isEn ? 'Top outer diameter / width' : '上部皿部分の外径/幅'}`,
    `outer_l       = ${f(actualL)}; // ${isEn ? 'Top outer depth (square)' : '上部皿部分の奥行'}`,
    `slope_width   = ${f(params.slopeWidth)}; // ${isEn ? 'Climbing slope width per side' : '片側スロープ幅'}`,
    `max_outer_w   = ${f(maxW)}; // ${isEn ? 'Max bottom outer diameter / width' : '底面の最大外径/幅'}`,
    `max_outer_l   = ${f(maxL)}; // ${isEn ? 'Max bottom outer depth' : '底面の最大奥行'}`,
    `corner_r      = ${f(params.cornerRadius)}; // ${isEn ? 'Corner radius (square)' : '四角型時の角丸半径'}`,
    `bottom_t      = ${f(params.bottomT)}; // ${isEn ? 'Bottom thickness (leak-proof)' : '底の厚み（水漏れ防止）'}`,
    `dish_depth    = ${f(params.dishDepth)}; // ${isEn ? 'Inner dish depth' : 'エサ皿の内側の深さ'}`,
    `total_h       = bottom_t + dish_depth; // ${isEn ? `Main body height (${f(totalH)}mm)` : `本体部分の高さ (${f(totalH)}mm)`}`,
    `wall_t        = ${f(params.wallT)}; // ${isEn ? 'Outer wall thickness' : '外周壁の厚み'}`,
    `rib_h         = ${f(ribH)}; // ${isEn ? 'Internal footing height' : '内部足場の高さ'}`
  );

  if (params.pattern === 'concentric_cross') {
    lines.push(
      ``,
      `// ${isEn ? '[Diffusion Footing: Concentric Rings + Cross Slit]' : '【拡散構造パラメータ（同心リング＋十字スリット）】'}`,
      `rib_t         = ${f(params.ribT)}; // ${isEn ? 'Ring thickness' : '同心リングの厚み'}`,
      `num_rings     = ${params.numRings}; // ${isEn ? 'Number of concentric rings' : '同心リングの数'}`,
      `channel_w     = ${f(params.channelW)}; // ${isEn ? 'Cross slit channel width' : '十字スリット（流路）の幅'}`
    );
  } else if (params.pattern === 'pins') {
    lines.push(
      ``,
      `// ${isEn ? '[Diffusion Footing: Pin Grid]' : '【拡散構造パラメータ（突起ピン）】'}`,
      `pin_d         = ${f(params.pinD)}; // ${isEn ? 'Pin diameter' : '突起の直径'}`,
      `pin_spacing   = ${f(params.pinSpacing)}; // ${isEn ? 'Pin center-to-center spacing' : '突起の中心間隔'}`
    );
  } else if (params.pattern === 'corrugated') {
    lines.push(
      ``,
      `// ${isEn ? '[Diffusion Footing: Corrugated Wave Ribs]' : '【拡散構造パラメータ（波板状リブ）】'}`,
      `rib_t         = ${f(params.ribT)}; // ${isEn ? 'Rib thickness' : 'リブの厚み'}`,
      `wave_pitch    = ${f(params.wavePitch)}; // ${isEn ? 'Wave pitch' : '波板ピッチ'}`,
      `wave_slit     = ${params.waveCrossSlit ? 'true' : 'false'}; // ${isEn ? 'Center flow slit' : '中央交差スリット'}`,
      `channel_w     = ${f(params.channelW)}; // ${isEn ? 'Slit width' : 'スリット幅'}`
    );
  }

  if (params.hasLegs) {
    lines.push(
      ``,
      `// ${isEn ? '[Elevated Legs]' : '【脚パラメータ（高床スタンド）】'}`,
      `leg_count     = ${params.legCount}; // ${isEn ? 'Number of legs' : '脚の本数'}`,
      `leg_h         = ${f(params.legH)}; // ${isEn ? 'Leg height' : '脚の高さ'}`,
      `leg_d         = ${f(params.legD)}; // ${isEn ? 'Leg diameter' : '脚の直径'}`
    );
  }

  if (params.hasHandle) {
    lines.push(
      ``,
      `// ${isEn ? '[Wall-Extension Handle]' : '【取っ手パラメータ（外壁延長タイプ）】'}`,
      `handle_w      = ${f(params.handleW)}; // ${isEn ? 'Handle width' : '取っ手の幅'}`,
      `handle_h      = ${f(params.handleH)}; // ${isEn ? 'Handle height (from dish base)' : '取っ手の高さ（皿底面基準）'}`,
      `handle_both   = ${params.handleBothSides ? 'true' : 'false'}; // ${isEn ? 'Symmetrical both sides' : '両側配置'}`
    );
  }

  lines.push(
    ``,
    `$fn = 80;`,
    ``,
    `module rounded_rect_2d(w, l, r) {`,
    `    safe_r = min(r, w/2 - 0.01, l/2 - 0.01);`,
    `    offset(r = safe_r)`,
    `        square([max(0.02, w - safe_r * 2), max(0.02, l - safe_r * 2)], center = true);`,
    `}`,
    ``,
    `module inner_cavity_2d(inset = 0) {`,
    `    iw = max(1.0, outer_w - wall_t * 2 - inset * 2);`,
    `    il = max(1.0, outer_l - wall_t * 2 - inset * 2);`,
    `    if (shape_type == "round") {`,
    `        circle(d = iw);`,
    `    } else if (shape_type == "polygon") {`,
    `        r_in = max(0.8, outer_w / 2 - (wall_t + inset) / cos(180 / poly_sides));`,
    `        rotate([0, 0, 180 / poly_sides])`,
    `            circle(r = r_in, $fn = poly_sides);`,
    `    } else {`,
    `        ir = max(0.2, corner_r - wall_t - inset);`,
    `        rounded_rect_2d(iw, il, ir);`,
    `    }`,
    `}`,
    ``,
    `module feeder_dish() {`,
    `    base_z = ${params.hasLegs ? 'leg_h' : '0'};`,
    `    inner_w = outer_w - wall_t * 2;`,
    `    inner_l = outer_l - wall_t * 2;`,
    `    inner_r = inner_w / 2;`,
    `    inner_poly_r = max(1.0, outer_w / 2 - wall_t / cos(180 / poly_sides));`,
    ``,
    `    union() {`,
    `        // ${isEn ? '1. Main dish body with climbing slope' : '1. ベース本体（スロープ付き皿）'}`,
    `        translate([0, 0, base_z])`,
    `        difference() {`,
    `            if (shape_type == "round") {`,
    `                cylinder(r1 = max_outer_w / 2, r2 = outer_w / 2, h = total_h);`,
    `            } else if (shape_type == "polygon") {`,
    `                rotate([0, 0, 180 / poly_sides])`,
    `                    cylinder(r1 = max_outer_w / 2, r2 = outer_w / 2, h = total_h, $fn = poly_sides);`,
    `            } else {`,
    `                hull() {`,
    `                    linear_extrude(0.01)`,
    `                        rounded_rect_2d(max_outer_w, max_outer_l, corner_r + slope_width);`,
    `                    translate([0, 0, total_h - 0.01])`,
    `                        linear_extrude(0.01)`,
    `                            rounded_rect_2d(outer_w, outer_l, corner_r);`,
    `                }`,
    `            }`,
    `            translate([0, 0, bottom_t])`,
    `                linear_extrude(dish_depth + 0.1)`,
    `                    inner_cavity_2d(0);`,
    `        }`
  );

  // 2. Internal Footing Pattern
  if (params.pattern === 'concentric_cross') {
    lines.push(
      ``,
      `        // ${isEn ? '2. Concentric rings with cross slit footing' : '2. 十字スリット付きの同心リング足場'}`,
      `        translate([0, 0, base_z + bottom_t - 0.05])`,
      `        difference() {`,
      `            linear_extrude(rib_h + 0.05)`,
      `            intersection() {`,
      `                inner_cavity_2d(0.05);`,
      `                union() {`,
      `                    for (i = [1 : num_rings]) {`,
      `                        frac = i / (num_rings + 1);`,
      `                        if (shape_type == "round") {`,
      `                            r = inner_r * frac;`,
      `                            difference() {`,
      `                                circle(r = r + rib_t / 2);`,
      `                                circle(r = max(0.05, r - rib_t / 2));`,
      `                            }`,
      `                        } else if (shape_type == "polygon") {`,
      `                            r = inner_poly_r * frac;`,
      `                            half_rad = (rib_t / 2) / cos(180 / poly_sides);`,
      `                            rotate([0, 0, 180 / poly_sides])`,
      `                            difference() {`,
      `                                circle(r = r + half_rad, $fn = poly_sides);`,
      `                                circle(r = max(0.05, r - half_rad), $fn = poly_sides);`,
      `                            }`,
      `                        } else {`,
      `                            rw = inner_w * frac;`,
      `                            rl = inner_l * frac;`,
      `                            rr = max(0.15, (corner_r - wall_t) * frac);`,
      `                            difference() {`,
      `                                rounded_rect_2d(rw + rib_t, rl + rib_t, rr + rib_t / 2);`,
      `                                rounded_rect_2d(max(0.2, rw - rib_t), max(0.2, rl - rib_t), max(0.1, rr - rib_t / 2));`,
      `                            }`,
      `                        }`,
      `                    }`,
      `                }`,
      `            }`,
      `            // ${isEn ? 'Cross slit distribution channels' : '十字スリット流路'}`,
      `            translate([0, 0, rib_h / 2]) {`,
      `                cube([channel_w, outer_l + 2, rib_h + 0.2], center = true);`,
      `                cube([outer_w + 2, channel_w, rib_h + 0.2], center = true);`,
      `            }`,
      `        }`
    );
  } else if (params.pattern === 'pins') {
    lines.push(
      ``,
      `        // ${isEn ? '2. Staggered pin grid footing' : '2. 突起（ピン）グリッド足場'}`,
      `        dx = pin_spacing;`,
      `        dy = pin_spacing * sqrt(3) / 2;`,
      `        cols = ceil((inner_w / 2) / dx);`,
      `        rows = ceil((inner_l / 2) / dy);`,
      `        translate([0, 0, base_z + bottom_t - 0.05])`,
      `        intersection() {`,
      `            linear_extrude(rib_h + 0.1) inner_cavity_2d(pin_d / 2 + 0.25);`,
      `            union() {`,
      `                for (row = [-rows : rows]) {`,
      `                    x_off = (abs(row) % 2) * (dx / 2);`,
      `                    for (col = [-cols : cols]) {`,
      `                        translate([col * dx + x_off, row * dy, 0])`,
      `                            cylinder(d1 = pin_d, d2 = pin_d * 0.9, h = rib_h + 0.05, $fn = 16);`,
      `                    }`,
      `                }`,
      `            }`,
      `        }`
    );
  } else if (params.pattern === 'corrugated') {
    lines.push(
      ``,
      `        // ${isEn ? '2. Corrugated wave rib footing' : '2. 波板状（並列リブ）足場'}`,
      `        num_ribs = ceil((inner_l / 2) / wave_pitch);`,
      `        translate([0, 0, base_z + bottom_t - 0.05])`,
      `        difference() {`,
      `            linear_extrude(rib_h + 0.05)`,
      `            intersection() {`,
      `                inner_cavity_2d(0.05);`,
      `                for (r = [-num_ribs : num_ribs]) {`,
      `                    translate([0, r * wave_pitch])`,
      `                        square([inner_w + 2, rib_t], center = true);`,
      `                }`,
      `            }`,
      `            if (wave_slit) {`,
      `                translate([0, 0, rib_h / 2])`,
      `                    cube([channel_w, outer_l + 2, rib_h + 0.2], center = true);`,
      `            }`,
      `        }`
    );
  }

  // 3. Legs
  if (params.hasLegs) {
    lines.push(
      ``,
      `        // ${isEn ? '3. Elevated stand legs' : '3. 高床用の脚'}`,
      `        if (shape_type == "round") {`,
      `            ring_r = max(leg_d / 2 + 0.5, max_outer_w / 2 - leg_d / 2 - min(wall_t, 1.0) * 0.5);`,
      `            for (i = [0 : leg_count - 1]) {`,
      `                a = (360 / leg_count) * i + 45;`,
      `                translate([ring_r * cos(a), ring_r * sin(a), 0])`,
      `                    cylinder(d1 = leg_d * 0.92, d2 = leg_d, h = leg_h + 0.25, $fn = 20);`,
      `            }`,
      `        } else if (shape_type == "polygon") {`,
      `            max_apothem = (outer_w / 2) * cos(180 / poly_sides) + slope_width;`,
      `            ring_r = max(leg_d / 2 + 0.4, max_apothem - leg_d / 2 - 0.5);`,
      `            offset_a = (leg_count == poly_sides) ? (180 / poly_sides) : 45;`,
      `            for (i = [0 : leg_count - 1]) {`,
      `                a = (360 / leg_count) * i + offset_a;`,
      `                translate([ring_r * cos(a), ring_r * sin(a), 0])`,
      `                    cylinder(d1 = leg_d * 0.92, d2 = leg_d, h = leg_h + 0.25, $fn = 20);`,
      `            }`,
      `        } else {`,
      `            ox = max(leg_d / 2 + 0.5, max_outer_w / 2 - leg_d / 2 - 0.8);`,
      `            oy = max(leg_d / 2 + 0.5, max_outer_l / 2 - leg_d / 2 - 0.8);`,
      `            coords = leg_count == 3`,
      `                ? [[ox, 0], [-ox * 0.85, oy], [-ox * 0.85, -oy]]`,
      `                : (leg_count == 6`,
      `                    ? [[ox, oy], [0, oy], [-ox, oy], [ox, -oy], [0, -oy], [-ox, -oy]]`,
      `                    : [[ox, oy], [-ox, oy], [-ox, -oy], [ox, -oy]]);`,
      `            for (p = coords) {`,
      `                translate([p[0], p[1], 0])`,
      `                    cylinder(d1 = leg_d * 0.92, d2 = leg_d, h = leg_h + 0.25, $fn = 20);`,
      `            }`,
      `        }`
    );
  }

  // 4. Handle
  if (params.hasHandle) {
    lines.push(
      ``,
      `        // ${isEn ? '4. Wall-extension handle(s)' : '4. 外壁延長タイプの取っ手'}`,
      `        if (handle_h > total_h) {`,
      `            sides = handle_both ? [1, -1] : [1];`,
      `            for (s = sides) {`,
      `                translate([0, 0, base_z])`,
      `                intersection() {`,
      `                    linear_extrude(handle_h)`,
      `                    difference() {`,
      `                        if (shape_type == "round") {`,
      `                            circle(d = outer_w);`,
      `                        } else if (shape_type == "polygon") {`,
      `                            rotate([0, 0, 180 / poly_sides])`,
      `                                circle(d = outer_w, $fn = poly_sides);`,
      `                        } else {`,
      `                            rounded_rect_2d(outer_w, outer_l, corner_r);`,
      `                        }`,
      `                        inner_cavity_2d(0);`,
      `                    }`,
      `                    translate([s * (outer_w / 2), 0, handle_h / 2])`,
      `                        cube([outer_w, handle_w, handle_h + 0.2], center = true);`,
      `                }`,
      `            }`,
      `        }`
    );
  }

  lines.push(`    }`, `}`, ``, `feeder_dish();`, ``);
  return lines.join('\n');
}
