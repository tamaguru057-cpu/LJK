import { Download, Printer, X } from 'lucide-react';
import type { Exam, OptionLetter } from '../types.ts';
import { downloadBlankLjkPng } from '../utils/ljkGenerator.ts';

interface LjkTemplateModalProps {
  exam: Exam;
  isOpen: boolean;
  onClose: () => void;
}

export function LjkTemplateModal({ exam, isOpen, onClose }: LjkTemplateModalProps) {
  if (!isOpen) return null;

  const letters: OptionLetter[] = (['A', 'B', 'C', 'D', 'E'] as OptionLetter[]).slice(
    0,
    exam.optionCount,
  );
  const rowsPerCol = Math.ceil(exam.questionCount / 2);
  const leftQuestions = Array.from({ length: rowsPerCol }, (_, i) => i + 1);
  const rightQuestions = Array.from(
    { length: Math.max(0, exam.questionCount - rowsPerCol) },
    (_, i) => rowsPerCol + i + 1,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ljk-template-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl print:max-h-none print:border-none print:shadow-none">
        <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="ljk-template-title" className="text-lg font-semibold text-slate-900">
              Template Lembar Jawaban Komputer (LJK)
            </h2>
            <p className="text-xs text-slate-500">
              {exam.title} · {exam.questionCount} Soal ({letters[0]}–{letters[letters.length - 1]})
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadBlankLjkPng(exam)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh PNG</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 LJK Sheet */}
        <div className="overflow-y-auto bg-slate-100 p-6 print:overflow-visible print:bg-white print:p-0">
          <div className="relative mx-auto max-w-[740px] border border-slate-300 bg-white p-8 text-slate-950 shadow-sm print:border-none print:p-4 print:shadow-none">
            {/* Corner Alignment Fiducial Markers */}
            <div className="mb-4 flex items-center justify-between">
              <div className="h-4 w-8 bg-slate-950" aria-hidden="true" />
              <div className="h-4 w-8 bg-slate-950" aria-hidden="true" />
            </div>

            <div className="text-center">
              <p className="text-xs font-medium tracking-wide text-slate-600">
                PETUNJUK: Hitamkan satu bulatan jawaban dengan pensil 2B atau pulpen hitam.
              </p>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-slate-950">
                LEMBAR JAWABAN UJIAN
              </h3>
              <p className="text-sm font-semibold text-slate-800">{exam.schoolName}</p>
              <p className="text-xs text-slate-600">
                {exam.title} · Tahun Ajaran {exam.academicYear}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 border border-slate-800 p-4 text-sm">
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">Nama Siswa:</span>
                <span className="flex-1 border-b border-slate-400 pb-0.5" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">NIS / No. Peserta:</span>
                <span className="flex-1 border-b border-slate-400 pb-0.5" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">Kelas:</span>
                <span className="flex-1 border-b border-slate-400 pb-0.5 text-slate-700">
                  {exam.className}
                </span>
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium whitespace-nowrap">Mata Pelajaran:</span>
                <span className="flex-1 border-b border-slate-400 pb-0.5 text-slate-700">
                  {exam.subject}
                </span>
              </div>
            </div>

            {/* Bubble Grid */}
            <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 print:grid-cols-2">
              {[leftQuestions, rightQuestions].map((colNums, colIdx) =>
                colNums.length > 0 ? (
                  <div key={colIdx}>
                    <div className="mb-2 flex items-center gap-3 pl-9">
                      {letters.map((letter) => (
                        <span
                          key={letter}
                          className="w-7 text-center text-xs font-bold text-slate-900"
                        >
                          {letter}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-2">
                      {colNums.map((qNum) => (
                        <div key={qNum} className="flex items-center gap-3">
                          <span className="w-6 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                            {String(qNum).padStart(2, '0')}
                          </span>
                          {letters.map((letter) => (
                            <span
                              key={letter}
                              className="flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-slate-900 text-[11px] font-medium text-slate-700"
                            >
                              {letter}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null,
              )}
            </div>

            <div className="mt-8 flex items-center justify-between">
              <div className="h-4 w-8 bg-slate-950" aria-hidden="true" />
              <span className="text-[11px] text-slate-500">
                PeriksaLJK · Format Standar {exam.questionCount} Soal
              </span>
              <div className="h-4 w-8 bg-slate-950" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
