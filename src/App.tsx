/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { DishViewport } from './components/DishViewport';
import { ExportFormat, ParameterPanel } from './components/ParameterPanel';
import { SaveAsModal } from './components/SaveAsModal';
import { ScadCodeModal } from './components/ScadCodeModal';
import { AppLang, STRINGS } from './i18n/translations';
import {
  DEFAULT_FEEDER_PARAMS,
  FEEDER_PRESETS,
  FeederParams,
  FILAMENT_SWATCHES,
  PreviewSettings,
} from './types/feeder';
import { DishMetrics, exportDishToBinarySTL } from './utils/geometryBuilder';
import { generateOpenSCAD } from './utils/scadGenerator';
import {
  copyTextToClipboard,
  sanitizeBaseFileName,
  triggerBlobDownload,
  tryNativeSaveAs,
} from './utils/fileSave';

const LANG_STORAGE_KEY = 'ant_nectar_dish_lang';

function getInitialLang(): AppLang {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ja') return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return 'ja';
}

export default function App() {
  const [lang, setLang] = useState<AppLang>(getInitialLang);
  const [params, setParams] = useState<FeederParams>(DEFAULT_FEEDER_PARAMS);
  const [activePresetId, setActivePresetId] = useState<string | null>('cross-20');
  const [preview, setPreview] = useState<PreviewSettings>({
    filamentColor: FILAMENT_SWATCHES[0].hex,
    nectarLevel: 0.45,
    antScale: 'medium',
    crossSection: false,
    autoRotate: false,
  });
  const [panelOpen, setPanelOpen] = useState(true);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('stl');
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [saveAsModalOpen, setSaveAsModalOpen] = useState(false);
  const [saveAsFormat, setSaveAsFormat] = useState<ExportFormat>('stl');
  const [scadModalOpen, setScadModalOpen] = useState(false);
  const [copiedQuick, setCopiedQuick] = useState(false);
  const [metrics, setMetrics] = useState<DishMetrics | null>(null);

  const builtGeoRef = useRef<THREE.BufferGeometry | null>(null);

  const handleParamsChange = useCallback((patch: Partial<FeederParams>) => {
    setParams((prev) => {
      const next = { ...prev, ...patch };
      // Ensure handleH always stays above dish body height when enabled
      const totalH = next.bottomT + next.dishDepth;
      if (next.hasHandle && next.handleH < totalH + 2) {
        next.handleH = Number((totalH + 2).toFixed(1));
      }
      return next;
    });
    setActivePresetId(null);
  }, []);

  const handleSelectPreset = useCallback((presetId: string) => {
    const found = FEEDER_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setParams({ ...found.params });
      setActivePresetId(found.id);
    }
  }, []);

  const handleReset = useCallback(() => {
    setParams({ ...DEFAULT_FEEDER_PARAMS });
    setActivePresetId('cross-20');
  }, []);

  const handleUpdatePreview = useCallback((patch: Partial<PreviewSettings>) => {
    setPreview((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleDishBuilt = useCallback(
    (geo: THREE.BufferGeometry, builtMetrics: DishMetrics) => {
      builtGeoRef.current = geo;
      setMetrics(builtMetrics);
    },
    []
  );

  const handleChangeLang = useCallback((nextLang: AppLang) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = STRINGS[lang].pageTitle;
  }, [lang]);

  const scadCode = useMemo(() => generateOpenSCAD(params, lang), [params, lang]);

  const autoFileName = useMemo(() => {
    const shapeTag =
      params.shapeType === 'polygon'
        ? `poly${Math.max(3, Math.round(params.polygonSides))}`
        : params.shapeType;
    const maxW = Math.round(params.outerW + params.slopeWidth * 2);
    return `ant_nectar_dish_${shapeTag}_${maxW}mm_${params.pattern}`;
  }, [params.shapeType, params.polygonSides, params.outerW, params.slopeWidth, params.pattern]);

  const effectiveBaseName = useMemo(
    () =>
      customFileName !== null
        ? sanitizeBaseFileName(customFileName, autoFileName)
        : autoFileName,
    [customFileName, autoFileName]
  );

  const buildExportBlob = useCallback(
    (format: ExportFormat): Blob | null => {
      if (format === 'stl') {
        const geo = builtGeoRef.current;
        if (!geo) return null;
        return exportDishToBinarySTL(geo);
      }
      return new Blob([scadCode], { type: 'text/plain;charset=utf-8' });
    },
    [scadCode]
  );

  const handleDownloadSTL = useCallback(() => {
    const blob = buildExportBlob('stl');
    if (!blob) return;
    triggerBlobDownload(blob, `${effectiveBaseName}.stl`);
  }, [buildExportBlob, effectiveBaseName]);

  const handleDownloadScad = useCallback(() => {
    const blob = buildExportBlob('scad');
    if (!blob) return;
    triggerBlobDownload(blob, `${effectiveBaseName}.scad`);
  }, [buildExportBlob, effectiveBaseName]);

  const handleSaveAs = useCallback(
    async (targetFormat?: ExportFormat) => {
      const fmt = targetFormat ?? exportFormat;
      const blob = buildExportBlob(fmt);
      if (!blob) return;
      const result = await tryNativeSaveAs(blob, effectiveBaseName, fmt);
      if (result === 'unavailable') {
        setSaveAsFormat(fmt);
        setSaveAsModalOpen(true);
      }
    },
    [exportFormat, buildExportBlob, effectiveBaseName]
  );

  const handleConfirmSaveAsModal = useCallback(
    (chosenBaseName: string) => {
      const sanitized = sanitizeBaseFileName(chosenBaseName, autoFileName);
      const blob = buildExportBlob(saveAsFormat);
      if (!blob) return;
      setCustomFileName(sanitized === autoFileName ? null : sanitized);
      triggerBlobDownload(blob, `${sanitized}.${saveAsFormat}`);
      setSaveAsModalOpen(false);
    },
    [autoFileName, buildExportBlob, saveAsFormat]
  );

  const handleQuickCopyScad = useCallback(async () => {
    const ok = await copyTextToClipboard(scadCode);
    if (ok) {
      setCopiedQuick(true);
      window.setTimeout(() => setCopiedQuick(false), 1800);
    } else {
      setScadModalOpen(true);
    }
  }, [scadCode]);

  return (
    <div className="min-h-screen w-full md:h-screen md:w-screen flex flex-col bg-[#F6F7F9] text-slate-900 md:overflow-hidden">
      {/* Main Split Studio Workspace */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row">
        <DishViewport
          lang={lang}
          onChangeLang={handleChangeLang}
          params={params}
          preview={preview}
          onUpdatePreview={handleUpdatePreview}
          onDishBuilt={handleDishBuilt}
          panelOpen={panelOpen}
          onTogglePanel={() => setPanelOpen((v) => !v)}
        />

        {panelOpen && (
          <ParameterPanel
            lang={lang}
            params={params}
            metrics={metrics}
            activePresetId={activePresetId}
            exportFormat={exportFormat}
            fileNameInput={customFileName ?? autoFileName}
            autoFileName={autoFileName}
            isCustomFileName={customFileName !== null}
            onChangeFileName={(name) => setCustomFileName(name)}
            onResetFileName={() => setCustomFileName(null)}
            onChangeExportFormat={setExportFormat}
            onChange={handleParamsChange}
            onSelectPreset={handleSelectPreset}
            onReset={handleReset}
            onDownloadSTL={handleDownloadSTL}
            onDownloadScad={handleDownloadScad}
            onSaveAs={() => handleSaveAs()}
            onOpenScadModal={() => setScadModalOpen(true)}
            onQuickCopyScad={handleQuickCopyScad}
            copiedQuick={copiedQuick}
          />
        )}
      </main>

      <ScadCodeModal
        open={scadModalOpen}
        lang={lang}
        code={scadCode}
        filename={`${effectiveBaseName}.scad`}
        onClose={() => setScadModalOpen(false)}
        onSaveAs={() => handleSaveAs('scad')}
      />

      <SaveAsModal
        open={saveAsModalOpen}
        lang={lang}
        format={saveAsFormat}
        initialName={effectiveBaseName}
        autoName={autoFileName}
        onClose={() => setSaveAsModalOpen(false)}
        onConfirm={handleConfirmSaveAsModal}
      />
    </div>
  );
}
