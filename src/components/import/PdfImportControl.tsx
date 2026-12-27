import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Upload, X } from '../icons';
import {
  formatPdfImportError,
  parseTimetableFile,
  type ParseTimetableResult,
} from '../../data/pdfImport';

export interface PdfImportButtonHandle {
  openPicker: () => void;
}

interface PdfImportButtonProps {
  onParsed: (result: ParseTimetableResult, triggerEl: HTMLElement | null) => void;
  label?: string;
  compact?: boolean;
  className?: string;
  showInlineError?: boolean;
  onErrorChange?: (error: string | null) => void;
}

/**
 * Accessible glass button + hidden `<input type="file" accept="application/pdf">`
 * used on Calendar toolbar and Settings page.
 */
export const PdfImportButton = forwardRef<PdfImportButtonHandle, PdfImportButtonProps>(
  (
    {
      onParsed,
      label = '导入课表 PDF',
      compact = false,
      className = '',
      showInlineError = true,
      onErrorChange,
    },
    ref
  ) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const reportError = (msg: string | null) => {
      setError(msg);
      onErrorChange?.(msg);
    };

    const openPicker = () => {
      if (loading) return;
      if (inputRef.current) {
        inputRef.current.value = '';
        inputRef.current.click();
      }
    };

    useImperativeHandle(ref, () => ({ openPicker }), [loading]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      reportError(null);
      setLoading(true);
      try {
        const result = await parseTimetableFile(file);
        if (result.parsed.courses.length === 0) {
          reportError('未从该 PDF 中识别到课程记录，请确认文件是否为教务系统导出的课表 PDF。');
          return;
        }
        onParsed(result, buttonRef.current);
      } catch (err) {
        reportError(formatPdfImportError(err));
      } finally {
        setLoading(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    };

    return (
      <div className={`pdf-import-control ${compact ? 'is-compact' : ''}`}>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFileChange}
        />
        <button
          ref={buttonRef}
          type="button"
          className={`btn-glass pressable pdf-import-btn ${compact ? 'is-compact' : ''} ${className}`}
          aria-label={loading ? '正在解析课表 PDF' : label}
          aria-busy={loading}
          disabled={loading}
          onClick={openPicker}
        >
          {loading ? (
            <Loader2 size={compact ? 14 : 15} className="icon-spin" aria-hidden="true" />
          ) : (
            <Upload size={compact ? 14 : 15} strokeWidth={2} aria-hidden="true" />
          )}
          <span>{loading ? '正在解析...' : label}</span>
        </button>

        {showInlineError && error ? (
          <div className="form-error-banner pdf-import-error" role="alert">
            <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="pdf-import-error-text">{error}</span>
            <button
              type="button"
              className="btn-glass pdf-import-retry-btn"
              onClick={openPicker}
            >
              <span>重试</span>
            </button>
            <button
              type="button"
              className="btn-icon pdf-import-dismiss-btn"
              aria-label="关闭导入错误提示"
              onClick={() => reportError(null)}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    );
  }
);

PdfImportButton.displayName = 'PdfImportButton';
