import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, X } from 'lucide-react';
import { AppLang, STRINGS } from '../i18n/translations';
import { sanitizeBaseFileName, SaveFormat } from '../utils/fileSave';

interface SaveAsModalProps {
  open: boolean;
  lang: AppLang;
  format: SaveFormat;
  initialName: string;
  autoName: string;
  onClose: () => void;
  onConfirm: (baseName: string) => void;
}

export const SaveAsModal: React.FC<SaveAsModalProps> = ({
  open,
  lang,
  format,
  initialName,
  autoName,
  onClose,
  onConfirm,
}) => {
  const [draftName, setDraftName] = useState(initialName);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const m = STRINGS[lang].saveAsModal;

  useEffect(() => {
    if (!open) return;
    setDraftName(initialName);
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, initialName]);

  if (!open) return null;

  const ext = format === 'stl' ? '.stl' : '.scad';
  const sanitizedPreview = sanitizeBaseFileName(draftName, autoName);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(sanitizedPreview);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{m.title}</h2>
            <p className="text-[11px] text-slate-500">
              {m.formatPrefix} {format === 'stl' ? m.formatStl : m.formatScad}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={m.closeAria}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="save-as-filename"
                className="text-xs font-semibold text-slate-700"
              >
                {m.fileNameLabel}
              </label>
              {draftName !== autoName && (
                <button
                  type="button"
                  onClick={() => setDraftName(autoName)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{m.resetAutoName}</span>
                </button>
              )}
            </div>

            <div className="flex items-stretch rounded-lg border border-slate-300 focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-600/15 overflow-hidden bg-white">
              <input
                ref={inputRef}
                id="save-as-filename"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={autoName}
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none"
              />
              <span className="px-3 py-2 text-xs font-mono font-semibold text-slate-500 bg-slate-100 border-l border-slate-200 select-none">
                {ext}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 font-mono truncate">
              {m.previewPrefix} {sanitizedPreview}
              {ext}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {m.cancel}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{m.confirm}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
