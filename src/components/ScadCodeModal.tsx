import React, { useState } from 'react';
import { Check, Copy, Download, Save, X } from 'lucide-react';
import { AppLang, STRINGS } from '../i18n/translations';
import { copyTextToClipboard, triggerBlobDownload } from '../utils/fileSave';

interface ScadCodeModalProps {
  open: boolean;
  lang: AppLang;
  code: string;
  filename: string;
  onClose: () => void;
  onSaveAs?: () => void;
}

export const ScadCodeModal: React.FC<ScadCodeModalProps> = ({
  open,
  lang,
  code,
  filename,
  onClose,
  onSaveAs,
}) => {
  const [copied, setCopied] = useState(false);
  const m = STRINGS[lang].scadModal;

  if (!open) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, filename);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{m.title}</h2>
            <p className="text-xs font-mono text-slate-500">{filename}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{m.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{m.copy}</span>
                </>
              )}
            </button>
            {onSaveAs && (
              <button
                type="button"
                onClick={onSaveAs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{m.saveAs}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{m.saveFile}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={m.closeAria}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed select-all">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};
