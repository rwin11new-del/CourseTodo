import React, { useRef, useState } from 'react';
import { Loader2, Upload } from '../icons';
import type { Exam } from '../../data/types';
import {
  parseAndMergeExcelExams,
  type ExcelExamImportSummary,
} from '../../data/excelExams';

interface ExamXlsxImportButtonProps {
  existingExams: Exam[];
  customExamTypes: string[];
  onImportComplete: (summary: ExcelExamImportSummary) => void;
  onError?: (message: string) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Glass button + hidden `.xlsx/.xls` file input for importing exam schedules via SheetJS.
 */
export const ExamXlsxImportButton: React.FC<ExamXlsxImportButtonProps> = ({
  existingExams,
  customExamTypes,
  onImportComplete,
  onError,
  label = '导入 Excel',
  compact = false,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);

  const openPicker = () => {
    if (loading) return;
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      if (inputRef.current) inputRef.current.value = '';
      onError?.('仅支持上传 .xlsx 或 .xls 格式的 Excel 文件。');
      return;
    }

    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const summary = parseAndMergeExcelExams(buffer, file.name, existingExams, customExamTypes);
      if (summary.error) {
        onError?.(summary.error);
      } else {
        onImportComplete(summary);
      }
    } catch {
      onError?.('读取 Excel 文件失败，请检查文件是否损坏或被占用。');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="exam-xlsx-input"
        onChange={handleFileChange}
      />
      <button
        type="button"
        className={`btn-glass pressable pdf-import-btn ${compact ? 'is-compact' : ''} ${className}`}
        aria-label={loading ? '正在解析考试 Excel' : label}
        aria-busy={loading}
        disabled={loading}
        onClick={openPicker}
      >
        {loading ? (
          <Loader2 size={compact ? 14 : 15} className="icon-spin" aria-hidden="true" />
        ) : (
          <Upload size={compact ? 14 : 15} strokeWidth={2} aria-hidden="true" />
        )}
        <span>{loading ? '解析中...' : label}</span>
      </button>
    </>
  );
};
