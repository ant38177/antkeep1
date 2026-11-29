export type SaveFormat = 'stl' | 'scad';

interface SaveFilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: SaveFilePickerAcceptType[];
}

interface FileSystemWritableFileStreamLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

interface FileSystemFileHandleLike {
  createWritable(): Promise<FileSystemWritableFileStreamLike>;
}

type WindowWithSavePicker = Window & {
  showSaveFilePicker?: (
    options?: SaveFilePickerOptions
  ) => Promise<FileSystemFileHandleLike>;
};

/**
 * Sanitizes a user-provided filename (without extension) into a safe cross-platform base name.
 */
export function sanitizeBaseFileName(raw: string, fallback = 'ant_nectar_dish'): string {
  const withoutExt = raw.trim().replace(/\.(stl|scad)$/i, '');
  const cleaned = withoutExt
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function triggerBlobDownload(blob: Blob, fullFileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fullFileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type NativeSaveResult = 'saved' | 'cancelled' | 'unavailable';

/**
 * Attempts to open the browser's native Save As dialog via File System Access API.
 * Gracefully reports 'unavailable' when blocked (e.g., cross-origin iframe or unsupported browser)
 * so the caller can show an in-app Save As modal instead.
 */
export async function tryNativeSaveAs(
  blob: Blob,
  baseName: string,
  format: SaveFormat
): Promise<NativeSaveResult> {
  if (typeof window === 'undefined') return 'unavailable';
  const picker = (window as WindowWithSavePicker).showSaveFilePicker;
  if (typeof picker !== 'function') return 'unavailable';

  const safeBase = sanitizeBaseFileName(baseName);
  const ext = format === 'stl' ? 'stl' : 'scad';
  const suggestedName = `${safeBase}.${ext}`;

  try {
    const handle = await picker({
      suggestedName,
      types: [
        format === 'stl'
          ? {
              description: 'STL 3Dモデルファイル',
              accept: { 'model/stl': ['.stl'], 'application/octet-stream': ['.stl'] },
            }
          : {
              description: 'OpenSCAD スクリプト',
              accept: { 'text/plain': ['.scad'] },
            },
      ],
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return 'saved';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    // SecurityError (inside iframe), NotAllowedError, or other unsupported states
    return 'unavailable';
  }
}

/**
 * Copies text to the clipboard using Clipboard API with a DOM textarea fallback
 * for iframe / restricted environments.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

