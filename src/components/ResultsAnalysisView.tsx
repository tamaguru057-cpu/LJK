import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DetectedOption,
  Exam,
  GradedResult,
  OptionLetter,
} from '../types.ts';
import { ExportControls } from './ExportControls.tsx';

interface ResultsAnalysisViewProps {
  exam: Exam;
  results: GradedResult[];
  onUpdateResult: (result: GradedResult) => void;
  onDeleteResult: (resultId: string) => void;
  onGoToScanner: () => void;
}

type SubView = 'grades' | 'items';
type StatusFilter = 'all' | 'passed' | 'remedial';
type SortMode = 'recent' | 'score-desc' | 'score-asc' | 'name-asc';

const ALL_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

export function ResultsAnalysisView({
  exam,
  results,
  onUpdateResult,
  onDeleteResult,
  onGoToScanner,
}: ResultsAnalysisViewProps) {
  const [subView, setSubView] = useState<SubView>('grades');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('recent');

  // Detail drawer state
  const [inspecting, setInspecting] = useState<GradedResult | null>(null);
  const [drawerAnswers, setDrawerAnswers] = useState<Map<number, DetectedOption>>(new Map());
  const [savingDrawer, setSavingDrawer] = useState(false);

  const examResults = useMemo(
    () => results.filter((r) => r.examId === exam.id),
    [results, exam.id],
  );

  const filteredResults = useMemo(() => {
    const query = search.trim().toLowerCase();
    return examResults
      .filter((r) => {
        if (statusFilter === 'passed' && !r.passed) return false;
        if (statusFilter === 'remedial' && r.passed) return false;
        if (!query) return true;
        return (
          r.studentName.toLowerCase().includes(query) ||
          r.studentId.toLowerCase().includes(query) ||
          r.className.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (sortMode === 'score-desc') return b.score - a.score;
        if (sortMode === 'score-asc') return a.score - b.score;
        if (sortMode === 'name-asc') return a.studentName.localeCompare(b.studentName);
        return new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime();
      });
  }, [examResults, search, statusFilter, sortMode]);

  const stats = useMemo(() => {
    if (examResults.length === 0) {
      return { avg: 0, max: 0, min: 0, passed: 0, passRate: 0 };
    }
    const scores = examResults.map((r) => r.score);
    const passed = examResults.filter((r) => r.passed).length;
    return {
      avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      max: Math.max(...scores),
      min: Math.min(...scores),
      passed,
      passRate: Math.round((passed / examResults.length) * 100),
    };
  }, [examResults]);

  const itemAnalysis = useMemo(() => {
    const letters = ALL_LETTERS.slice(0, exam.optionCount);
    return Array.from({ length: exam.questionCount }, (_, i) => {
      const qNum = i + 1;
      const key = exam.answerKey[i];
      let correctCount = 0;
      const counts: Record<string, number> = { BLANK: 0, MULTIPLE: 0 };
      letters.forEach((l) => {
        counts[l] = 0;
      });

      examResults.forEach((r) => {
        const q = r.questions.find((item) => item.questionNumber === qNum);
        const opt = q?.selectedOption ?? 'BLANK';
        counts[opt] = (counts[opt] || 0) + 1;
        if (opt === key) correctCount++;
      });

      const accuracy =
        examResults.length > 0
          ? Math.round((correctCount / examResults.length) * 100)
          : 0;

      return {
        questionNumber: qNum,
        correctOption: key,
        correctCount,
        accuracy,
        counts,
      };
    });
  }, [exam, examResults]);

  function openInspector(res: GradedResult) {
    setInspecting(res);
    const map = new Map<number, DetectedOption>();
    res.questions.forEach((q) => map.set(q.questionNumber, q.selectedOption));
    setDrawerAnswers(map);
  }

  async function handleSaveDrawer() {
    if (!inspecting) return;
    setSavingDrawer(true);
    try {
      const payload = Array.from(drawerAnswers.entries()).map(
        ([questionNumber, selectedOption]) => ({
          questionNumber,
          selectedOption,
        }),
      );
      const res = await fetch(`/api/results/${inspecting.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: payload }),
      });
      const data = (await res.json()) as { result?: GradedResult };
      if (res.ok && data.result) {
        onUpdateResult(data.result);
        setInspecting(data.result);
      }
    } finally {
      setSavingDrawer(false);
    }
  }

  const allowedLetters = ALL_LETTERS.slice(0, exam.optionCount);

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Export toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubView('grades')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              subView === 'grades'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Nilai Siswa ({examResults.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('items')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              subView === 'items'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Analisis Butir Soal
          </button>
        </div>

        <ExportControls
          exam={exam}
          results={
            subView === 'grades' && (search.trim() !== '' || statusFilter !== 'all')
              ? filteredResults
              : examResults
          }
          labelSuffix={
            subView === 'grades' && (search.trim() !== '' || statusFilter !== 'all')
              ? `(${filteredResults.length})`
              : undefined
          }
        />
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Rata-Rata Kelas</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {examResults.length > 0 ? stats.avg : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Nilai Tertinggi</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {examResults.length > 0 ? stats.max : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Nilai Terendah</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-red-700">
            {examResults.length > 0 ? stats.min : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Ketuntasan (KKM {exam.passingScore})</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {examResults.length > 0 ? `${stats.passRate}%` : '—'}
          </p>
        </div>
      </div>

      {examResults.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Belum ada lembar jawaban yang dipindai untuk ujian ini
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Pindai lembar jawaban siswa untuk melihat daftar nilai dan analisis butir soal.
          </p>
          <button
            type="button"
            onClick={onGoToScanner}
            className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 min-h-[40px]"
          >
            Buka Pemindai LJK
          </button>
        </div>
      ) : subView === 'grades' ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          {/* Filter & Search Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama siswa atau NIS..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['all', 'passed', 'remedial'] as StatusFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === f
                        ? 'bg-white text-slate-900 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f === 'all' ? 'Semua' : f === 'passed' ? 'Lulus' : 'Remedial'}
                  </button>
                ))}
              </div>

              <select
                aria-label="Urutkan hasil"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="recent">Terbaru Dipindai</option>
                <option value="score-desc">Nilai Tertinggi</option>
                <option value="score-asc">Nilai Terendah</option>
                <option value="name-asc">Nama A–Z</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Nama Siswa</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3 text-right">Benar</th>
                  <th className="px-4 py-3 text-right">Salah</th>
                  <th className="px-4 py-3 text-right">Kosong</th>
                  <th className="px-4 py-3 text-right">Nilai</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResults.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3 font-medium text-slate-900">{r.studentName}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                      {r.studentId}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.className}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                      {r.correctCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-red-700">
                      {r.wrongCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-amber-700">
                      {r.blankCount + r.multipleCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                      {r.score}
                    </td>
                    <td className="px-4 py-3">
                      {r.passed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lulus</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remedial</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInspector(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Detail</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteResult(r.id)}
                          aria-label={`Hapus hasil ${r.studentName}`}
                          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Item Analysis Table */
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Analisis Tingkat Ketuntasan Per Butir Soal
            </h3>
            <p className="text-xs text-slate-500">
              Mengidentifikasi soal yang paling sering dijawab salah oleh siswa untuk bahan evaluasi
              pembelajaran.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Soal</th>
                  <th className="px-4 py-3">Kunci</th>
                  <th className="px-4 py-3">Distribusi Jawaban Siswa</th>
                  <th className="px-4 py-3 text-right">Benar (%)</th>
                  <th className="px-5 py-3">Evaluasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {itemAnalysis.map((row) => {
                  const needsReview = row.accuracy < 50;
                  const moderate = row.accuracy >= 50 && row.accuracy < 80;
                  return (
                    <tr key={row.questionNumber} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono font-bold tabular-nums text-slate-900">
                        No. {String(row.questionNumber).padStart(2, '0')}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-blue-700">
                        {row.correctOption}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-slate-600">
                          {allowedLetters.map((l) => (
                            <span
                              key={l}
                              className={
                                l === row.correctOption ? 'font-bold text-emerald-700' : ''
                              }
                            >
                              {l}:{row.counts[l] || 0}
                            </span>
                          ))}
                          {(row.counts.BLANK > 0 || row.counts.MULTIPLE > 0) && (
                            <span className="text-amber-700">
                              Lainnya:{(row.counts.BLANK || 0) + (row.counts.MULTIPLE || 0)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {row.accuracy}% ({row.correctCount}/{examResults.length})
                      </td>
                      <td className="px-5 py-3">
                        {needsReview ? (
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Perlu Pembahasan</span>
                          </span>
                        ) : moderate ? (
                          <span className="font-medium text-amber-700">Cukup Baik</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Dikuasai</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Student Detail & Correction Drawer */}
      {inspecting && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-student-title"
        >
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="drawer-student-title" className="text-base font-semibold text-slate-900">
                  {inspecting.studentName}
                </h3>
                <p className="text-xs text-slate-500">
                  NIS {inspecting.studentId} · Kelas {inspecting.className} · Nilai{' '}
                  <span className="font-mono font-bold text-slate-900">{inspecting.score}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                aria-label="Tutup detail"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {inspecting.imagePreview && (
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <img
                    src={inspecting.imagePreview}
                    alt={`Lembar jawaban ${inspecting.studentName}`}
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-full object-contain"
                  />
                </div>
              )}

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Jawaban Per Soal (Klik untuk Koreksi)
                  </h4>
                  <button
                    type="button"
                    disabled={savingDrawer}
                    onClick={() => void handleSaveDrawer()}
                    className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    {savingDrawer ? 'Menyimpan...' : 'Simpan Koreksi'}
                  </button>
                </div>

                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {Array.from({ length: exam.questionCount }, (_, i) => {
                    const qNum = i + 1;
                    const val = drawerAnswers.get(qNum) ?? 'BLANK';
                    const key = exam.answerKey[i];
                    const isCorrect = val === key;
                    return (
                      <div
                        key={qNum}
                        className="flex items-center justify-between px-4 py-2 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-10 font-mono font-bold tabular-nums text-slate-700">
                            No. {String(qNum).padStart(2, '0')}
                          </span>
                          <div className="flex items-center gap-1">
                            {allowedLetters.map((letter) => (
                              <button
                                key={letter}
                                type="button"
                                onClick={() =>
                                  setDrawerAnswers((prev) => {
                                    const next = new Map(prev);
                                    next.set(qNum, letter);
                                    return next;
                                  })
                                }
                                className={`h-7 w-7 rounded border font-mono text-xs font-semibold ${
                                  val === letter
                                    ? 'border-blue-700 bg-blue-700 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                                }`}
                              >
                                {letter}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerAnswers((prev) => {
                                  const next = new Map(prev);
                                  next.set(qNum, 'BLANK');
                                  return next;
                                })
                              }
                              className={`ml-1 rounded border px-2 h-7 text-[11px] font-medium ${
                                val === 'BLANK'
                                  ? 'border-amber-600 bg-amber-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-500'
                              }`}
                            >
                              Kosong
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-slate-500">
                            Kunci: <strong className="font-mono text-slate-900">{key}</strong>
                          </span>
                          {isCorrect ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-500" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
