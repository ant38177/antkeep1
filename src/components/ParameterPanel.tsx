import React from 'react';
import { Check, Code2, Copy, Download, RotateCcw, Save } from 'lucide-react';
import {
  AppLang,
  PRESET_TRANSLATIONS,
  STRINGS,
} from '../i18n/translations';
import {
  DishShape,
  FEEDER_PRESETS,
  FeederParams,
  FootingPattern,
} from '../types/feeder';
import { DishMetrics } from '../utils/geometryBuilder';

export type ExportFormat = 'stl' | 'scad';

interface ParameterPanelProps {
  lang: AppLang;
  params: FeederParams;
  metrics: DishMetrics | null;
  activePresetId: string | null;
  exportFormat: ExportFormat;
  fileNameInput: string;
  autoFileName: string;
  isCustomFileName: boolean;
  onChangeFileName: (name: string) => void;
  onResetFileName: () => void;
  onChangeExportFormat: (fmt: ExportFormat) => void;
  onChange: (patch: Partial<FeederParams>) => void;
  onSelectPreset: (presetId: string) => void;
  onReset: () => void;
  onDownloadSTL: () => void;
  onDownloadScad: () => void;
  onSaveAs: () => void;
  onOpenScadModal: () => void;
  onQuickCopyScad: () => void;
  copiedQuick: boolean;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
  onChange: (v: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = 'mm',
  hint,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-baseline justify-between gap-2">
      <div className="flex items-baseline gap-1.5 min-w-0">
        <span className="text-xs font-medium text-slate-700 truncate">{label}</span>
        {hint && <span className="text-[11px] text-slate-400 truncate">{hint}</span>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            if (!Number.isNaN(parsed)) {
              onChange(Math.min(max, Math.max(min, parsed)));
            }
          }}
          className="w-14 px-1.5 py-0.5 text-right text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-amber-600"
        />
        <span className="text-[11px] font-mono text-slate-500 min-w-6 whitespace-nowrap">{unit}</span>
      </div>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
    />
  </div>
);

const PATTERN_IDS: FootingPattern[] = [
  'concentric_cross',
  'pins',
  'corrugated',
  'flat',
];

const POLYGON_QUICK_SIDES = [3, 5, 6, 8, 10, 12];

export const ParameterPanel: React.FC<ParameterPanelProps> = ({
  lang,
  params,
  metrics,
  activePresetId,
  exportFormat,
  fileNameInput,
  autoFileName,
  isCustomFileName,
  onChangeFileName,
  onResetFileName,
  onChangeExportFormat,
  onChange,
  onSelectPreset,
  onReset,
  onDownloadSTL,
  onDownloadScad,
  onSaveAs,
  onOpenScadModal,
  onQuickCopyScad,
  copiedQuick,
}) => {
  const p = STRINGS[lang].panel;
  const presetText = PRESET_TRANSLATIONS[lang];
  const actualOuterL = params.shapeType === 'square' ? params.outerL : params.outerW;
  const polySides = Math.max(3, Math.round(params.polygonSides));
  const cosHalf = Math.cos(Math.PI / polySides);
  const maxW =
    params.shapeType === 'polygon'
      ? Number(((params.outerW / 2 + params.slopeWidth / cosHalf) * 2).toFixed(1))
      : Number((params.outerW + params.slopeWidth * 2).toFixed(1));
  const maxL =
    params.shapeType === 'polygon'
      ? maxW
      : Number((actualOuterL + params.slopeWidth * 2).toFixed(1));
  const totalH = Number((params.bottomT + params.dishDepth).toFixed(1));
  const minHandleH = Number((totalH + 2).toFixed(1));

  return (
    <aside className="w-full md:w-[360px] lg:w-[400px] xl:w-[420px] md:h-full bg-white border-t md:border-t-0 md:border-l border-slate-200 flex flex-col shrink-0 min-h-0">
      {/* Scrollable Inspector Body */}
      <div className="md:flex-1 md:min-h-0 md:overflow-y-auto md:overscroll-contain px-5 py-5 space-y-6">
        {/* Presets */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
              {p.presets}
            </h2>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{p.resetDefaults}</span>
            </button>
          </div>
          <select
            value={activePresetId ?? 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') {
                onSelectPreset(e.target.value);
              }
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-amber-600 cursor-pointer"
          >
            <option value="custom" disabled>
              {p.customSettings}
            </option>
            {FEEDER_PRESETS.map((preset) => {
              const localized = presetText[preset.id];
              return (
                <option key={preset.id} value={preset.id}>
                  {(localized?.name ?? preset.name)} — {(localized?.summary ?? preset.summary)}
                </option>
              );
            })}
          </select>
        </section>

        <hr className="border-slate-100" />

        {/* Step 1: Shape (Round / Square / Polygon) */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
              {p.step1Title}
            </h2>
            {params.shapeType === 'polygon' && (
              <span className="text-[11px] font-mono text-amber-700 font-semibold">
                {p.polygonBadge(polySides)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {(['round', 'square', 'polygon'] as DishShape[]).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => onChange({ shapeType: shape })}
                className={`py-2 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  params.shapeType === shape
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.shapes[shape]}
              </button>
            ))}
          </div>

          {params.shapeType === 'polygon' && (
            <div className="space-y-3 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                  {p.polygonPickSides}
                </span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {POLYGON_QUICK_SIDES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onChange({ polygonSides: s })}
                      className={`px-2 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                        polySides === s
                          ? 'bg-amber-600 text-white font-semibold'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {p.polygonSideChip(s)}
                    </button>
                  ))}
                </div>
              </div>
              <SliderRow
                label={p.polygonSliderLabel}
                value={polySides}
                min={3}
                max={12}
                step={1}
                unit={p.polygonSideUnit}
                onChange={(v) => onChange({ polygonSides: Math.round(v) })}
              />
            </div>
          )}

          {params.shapeType === 'square' && (
            <div className="space-y-3 pt-0.5">
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={params.lockSquare}
                    onChange={(e) =>
                      onChange({
                        lockSquare: e.target.checked,
                        outerL: e.target.checked ? params.outerW : params.outerL,
                      })
                    }
                    className="rounded border-slate-300 accent-amber-600"
                  />
                  <span>{p.lockSquare}</span>
                </label>
              </div>
              <SliderRow
                label={p.cornerRadius}
                value={params.cornerRadius}
                min={0.5}
                max={Math.min(12, Math.floor(Math.min(params.outerW, actualOuterL) / 2) - 0.5)}
                step={0.5}
                onChange={(v) => onChange({ cornerRadius: v })}
              />
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* Step 2: Internal Footing Pattern */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
              {p.step2Title}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {PATTERN_IDS.map((id) => {
              const active = params.pattern === id;
              const info = p.patterns[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ pattern: id })}
                  className={`px-3 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-600 bg-amber-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap truncate">
                    {info.label}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{info.desc}</div>
                </button>
              );
            })}
          </div>

          {params.pattern !== 'flat' && (
            <div className="space-y-3.5 pt-1">
              <SliderRow
                label={p.ribHeightRatio}
                hint={p.ribHeightHint(Math.round(params.ribHeightRatio * 100))}
                value={Math.round(params.ribHeightRatio * 100)}
                min={40}
                max={100}
                step={5}
                unit="%"
                onChange={(v) => onChange({ ribHeightRatio: v / 100 })}
              />

              {params.pattern === 'concentric_cross' && (
                <>
                  <SliderRow
                    label={p.numRings}
                    value={params.numRings}
                    min={1}
                    max={7}
                    step={1}
                    unit={p.ringsUnit}
                    onChange={(v) => onChange({ numRings: Math.round(v) })}
                  />
                  <SliderRow
                    label={p.ringThickness}
                    value={params.ribT}
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    onChange={(v) => onChange({ ribT: v })}
                  />
                  <SliderRow
                    label={p.crossSlitWidth}
                    value={params.channelW}
                    min={0.8}
                    max={4.0}
                    step={0.2}
                    onChange={(v) => onChange({ channelW: v })}
                  />
                </>
              )}

              {params.pattern === 'pins' && (
                <>
                  <SliderRow
                    label={p.pinDiameter}
                    value={params.pinD}
                    min={0.6}
                    max={2.6}
                    step={0.1}
                    onChange={(v) => onChange({ pinD: v })}
                  />
                  <SliderRow
                    label={p.pinSpacing}
                    value={params.pinSpacing}
                    min={1.4}
                    max={5.0}
                    step={0.2}
                    onChange={(v) => onChange({ pinSpacing: v })}
                  />
                </>
              )}

              {params.pattern === 'corrugated' && (
                <>
                  <SliderRow
                    label={p.ribThickness}
                    value={params.ribT}
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    onChange={(v) => onChange({ ribT: v })}
                  />
                  <SliderRow
                    label={p.wavePitch}
                    value={params.wavePitch}
                    min={1.4}
                    max={5.0}
                    step={0.2}
                    onChange={(v) => onChange({ wavePitch: v })}
                  />
                  <div className="flex items-center justify-between pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={params.waveCrossSlit}
                        onChange={(e) => onChange({ waveCrossSlit: e.target.checked })}
                        className="rounded border-slate-300 accent-amber-600"
                      />
                      <span>{p.waveCrossSlit}</span>
                    </label>
                  </div>
                  {params.waveCrossSlit && (
                    <SliderRow
                      label={p.centerChannelWidth}
                      value={params.channelW}
                      min={0.8}
                      max={4.0}
                      step={0.2}
                      onChange={(v) => onChange({ channelW: v })}
                    />
                  )}
                </>
              )}
            </div>
          )}
        </section>

        <hr className="border-slate-100" />

        {/* Step 3: Legs & Handle */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
            {p.step3Title}
          </h2>

          {/* Legs toggle & controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-800">{p.legsTitle}</div>
                <div className="text-[11px] text-slate-500">{p.legsDesc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={params.hasLegs}
                onClick={() => onChange({ hasLegs: !params.hasLegs })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  params.hasLegs ? 'bg-amber-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    params.hasLegs ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {params.hasLegs && (
              <div className="space-y-3 pl-3 border-l border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">{p.legCount}</span>
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
                    {([3, 4, 6] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onChange({ legCount: cnt })}
                        className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                          params.legCount === cnt
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {p.legCountChip(cnt)}
                      </button>
                    ))}
                  </div>
                </div>
                <SliderRow
                  label={p.legHeight}
                  value={params.legH}
                  min={1.0}
                  max={8.0}
                  step={0.5}
                  onChange={(v) => onChange({ legH: v })}
                />
                <SliderRow
                  label={p.legDiameter}
                  value={params.legD}
                  min={1.5}
                  max={5.0}
                  step={0.2}
                  onChange={(v) => onChange({ legD: v })}
                />
              </div>
            )}
          </div>

          {/* Handle toggle & controls */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-800">{p.handleTitle}</div>
                <div className="text-[11px] text-slate-500">{p.handleDesc}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={params.hasHandle}
                onClick={() => onChange({ hasHandle: !params.hasHandle })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  params.hasHandle ? 'bg-amber-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    params.hasHandle ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {params.hasHandle && (
              <div className="space-y-3 pl-3 border-l border-slate-200">
                <SliderRow
                  label={p.handleWidth}
                  value={params.handleW}
                  min={2.0}
                  max={8.0}
                  step={0.5}
                  onChange={(v) => onChange({ handleW: v })}
                />
                <SliderRow
                  label={p.handleHeight}
                  hint={p.handleHeightHint}
                  value={Math.max(minHandleH, params.handleH)}
                  min={minHandleH}
                  max={35}
                  step={1.0}
                  onChange={(v) => onChange({ handleH: v })}
                />
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={params.handleBothSides}
                    onChange={(e) => onChange({ handleBothSides: e.target.checked })}
                    className="rounded border-slate-300 accent-amber-600"
                  />
                  <span>{p.handleBothSides}</span>
                </label>
              </div>
            )}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* Step 4: Size & Dimensions */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-slate-900 tracking-wide">
              {p.step4Title}
            </h2>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 text-right">
              {p.sizeSummary(maxW, params.shapeType === 'square' ? maxL : null, totalH)}
            </span>
          </div>

          <SliderRow
            label={
              params.shapeType === 'round'
                ? p.outerDiameterRound
                : params.shapeType === 'polygon'
                ? p.outerDiameterPolygon
                : p.outerWidthSquare
            }
            value={params.outerW}
            min={10}
            max={45}
            step={0.5}
            onChange={(v) =>
              onChange({
                outerW: v,
                ...(params.shapeType === 'square' && params.lockSquare
                  ? { outerL: v }
                  : {}),
              })
            }
          />

          {params.shapeType === 'square' && !params.lockSquare && (
            <SliderRow
              label={p.outerDepthSquare}
              value={params.outerL}
              min={10}
              max={45}
              step={0.5}
              onChange={(v) => onChange({ outerL: v })}
            />
          )}

          <SliderRow
            label={p.slopeWidth}
            hint={p.slopeHint}
            value={params.slopeWidth}
            min={0}
            max={4}
            step={0.5}
            onChange={(v) => onChange({ slopeWidth: v })}
          />

          <div className="grid grid-cols-2 gap-4">
            <SliderRow
              label={p.bottomThickness}
              hint={p.bottomHint}
              value={params.bottomT}
              min={1.0}
              max={4.0}
              step={0.2}
              onChange={(v) => onChange({ bottomT: v })}
            />
            <SliderRow
              label={p.dishDepth}
              value={params.dishDepth}
              min={1.0}
              max={5.0}
              step={0.2}
              onChange={(v) => onChange({ dishDepth: v })}
            />
          </div>

          <SliderRow
            label={p.wallThickness}
            value={params.wallT}
            min={0.8}
            max={3.0}
            step={0.2}
            onChange={(v) => onChange({ wallT: v })}
          />
        </section>

        <hr className="border-slate-100" />

        {/* 3D Print Guidelines (100% Infill) */}
        <section className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900">
              {p.slicerTitle}
            </h3>
            <span className="text-xs font-mono font-semibold text-amber-700 whitespace-nowrap">
              {p.slicerBadge}
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-600">
            {p.slicerBodyPrefix}
            <strong className="text-slate-900 font-semibold">{p.slicerBodyHighlight}</strong>
            {p.slicerBodySuffix}
          </p>
          {metrics && (
            <div className="pt-1 text-[11px] font-mono tabular-nums text-slate-500">
              {p.meshMeta(metrics.triangleCount.toLocaleString())}
            </div>
          )}
        </section>
      </div>

      {/* Fixed Bottom Export Actions */}
      <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
            {p.outputFormat}
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/80 rounded-lg flex-1 max-w-[250px]">
            <button
              type="button"
              onClick={() => onChangeExportFormat('stl')}
              className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                exportFormat === 'stl'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              STL (.stl)
            </button>
            <button
              type="button"
              onClick={() => onChangeExportFormat('scad')}
              className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                exportFormat === 'scad'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              OpenSCAD (.scad)
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="panel-export-filename"
            className="text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            {p.fileName}
          </label>
          <div className="flex items-center flex-1 max-w-[250px] bg-white border border-slate-300 rounded-lg focus-within:border-amber-600 overflow-hidden">
            <input
              id="panel-export-filename"
              type="text"
              value={fileNameInput}
              onChange={(e) => onChangeFileName(e.target.value)}
              placeholder={autoFileName}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono text-slate-900 focus:outline-none"
            />
            {isCustomFileName && (
              <button
                type="button"
                onClick={onResetFileName}
                title={p.resetAutoName}
                aria-label={p.resetAutoName}
                className="p-1.5 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <span className="px-2 py-1.5 text-[11px] font-mono font-semibold text-slate-500 bg-slate-100 border-l border-slate-200 select-none">
              .{exportFormat}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportFormat === 'stl' ? onDownloadSTL : onDownloadScad}
            className="flex-1 py-2.5 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{exportFormat === 'stl' ? p.saveStl : p.saveScad}</span>
          </button>
          <button
            type="button"
            onClick={onSaveAs}
            className="py-2.5 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 shrink-0" />
            <span>{p.saveAs}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenScadModal}
            className="py-2 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span>{p.viewScad}</span>
          </button>
          <button
            type="button"
            onClick={onQuickCopyScad}
            className={`py-2 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              copiedQuick
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
            }`}
          >
            {copiedQuick ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{p.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>{p.copyScad}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
};
