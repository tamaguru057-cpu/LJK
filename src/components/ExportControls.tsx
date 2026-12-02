import { FileSpreadsheet, FileText } from 'lucide-react';
import type { Exam, GradedResult } from '../types.ts';
import { downloadResultsCsv, downloadResultsExcel } from '../utils/exportGrades.ts';

interface ExportControlsProps {
  exam: Exam;
  results: GradedResult[];
  compact?: boolean;
  labelSuffix?: string;
}

export function ExportControls({
  exam,
  results,
  compact = false,
  labelSuffix,
}: ExportControlsProps) {
  const disabled = results.length === 0;

  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => downloadResultsCsv(exam, results)}
        title="Unduh file CSV untuk dibuka di spreadsheet"
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-3.5 py-2 text-xs min-h-[38px]'
        }`}
      >
        <FileText className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
        <span>{compact ? 'CSV' : `Unduh CSV${labelSuffix ? ` ${labelSuffix}` : ''}`}</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => downloadResultsExcel(exam, results)}
        title="Unduh file Excel (.xlsx) lengkap dengan Rekap Nilai, Rincian Jawaban, dan Analisis Soal"
        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs min-h-[36px]' : 'px-4 py-2 text-xs min-h-[38px]'
        }`}
      >
        <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{compact ? 'Excel' : `Unduh Excel (.xlsx)${labelSuffix ? ` ${labelSuffix}` : ''}`}</span>
      </button>
    </div>
  );
}
