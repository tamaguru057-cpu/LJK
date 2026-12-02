import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import type { ActiveTab, Exam, GradedResult } from './types.ts';
import { TopBar } from './components/TopBar.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ScannerView } from './components/ScannerView.tsx';
import { AnswerKeyView } from './components/AnswerKeyView.tsx';
import { ResultsAnalysisView } from './components/ResultsAnalysisView.tsx';
import { CreateExamModal } from './components/CreateExamModal.tsx';
import { LjkTemplateModal } from './components/LjkTemplateModal.tsx';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [exams, setExams] = useState<Exam[]>([]);
  const [results, setResults] = useState<GradedResult[]>([]);
  const [activeExamId, setActiveExamId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

  useEffect(() => {
    async function loadInitialData() {
      setLoading(true);
      setLoadError(null);
      try {
        const [examsRes, resultsRes] = await Promise.all([
          fetch('/api/exams'),
          fetch('/api/results'),
        ]);
        if (!examsRes.ok || !resultsRes.ok) {
          throw new Error('Gagal memuat data ujian dari server.');
        }
        const examsData = (await examsRes.json()) as { exams: Exam[] };
        const resultsData = (await resultsRes.json()) as { results: GradedResult[] };
        setExams(examsData.exams);
        setResults(resultsData.results);
        if (examsData.exams.length > 0) {
          setActiveExamId(examsData.exams[0].id);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
      } finally {
        setLoading(false);
      }
    }
    void loadInitialData();
  }, []);

  const activeExam = exams.find((e) => e.id === activeExamId) || exams[0] || null;

  function handleExamCreated(exam: Exam) {
    setExams((prev) => [exam, ...prev]);
    setActiveExamId(exam.id);
    setActiveTab('keys');
  }

  function handleExamUpdated(updated: Exam, updatedResults?: GradedResult[]) {
    setExams((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    if (updatedResults) {
      setResults(updatedResults);
    }
  }

  async function handleDeleteExam(examId: string) {
    const res = await fetch(`/api/exams/${examId}`, { method: 'DELETE' });
    if (!res.ok) return;
    setExams((prev) => {
      const next = prev.filter((e) => e.id !== examId);
      if (activeExamId === examId) {
        setActiveExamId(next[0]?.id || '');
      }
      return next;
    });
    setResults((prev) => prev.filter((r) => r.examId !== examId));
  }

  function handleResultSaved(newResult: GradedResult) {
    setResults((prev) => [newResult, ...prev]);
  }

  function handleResultUpdated(updated: GradedResult) {
    setResults((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  }

  async function handleDeleteResult(resultId: string) {
    const res = await fetch(`/api/results/${resultId}`, { method: 'DELETE' });
    if (!res.ok) return;
    setResults((prev) => prev.filter((r) => r.id !== resultId));
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCreateExam={() => setIsCreateModalOpen(true)}
      />

      {/* Workspace Active Exam Context Toolbar */}
      {!loading && activeExam && (
        <div className="no-print border-b border-slate-200 bg-white/80">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="active-exam-select"
                className="text-xs font-medium text-slate-500 whitespace-nowrap"
              >
                Ujian Aktif:
              </label>
              <select
                id="active-exam-select"
                value={activeExam.id}
                onChange={(e) => setActiveExamId(e.target.value)}
                className="max-w-xs sm:max-w-md truncate rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title} ({exam.className})
                  </option>
                ))}
              </select>
              <span className="hidden text-xs text-slate-500 md:inline font-mono tabular-nums">
                {activeExam.questionCount} Soal · Opsi A–
                {activeExam.optionCount === 5 ? 'E' : 'D'} · KKM {activeExam.passingScore}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsTemplateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cetak LJK</span>
            </button>
          </div>
        </div>
      )}

      <main className="no-print mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {loading ? (
          <div className="space-y-6">
            <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
              <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
              <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
              <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
            </div>
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-red-700">{loadError}</p>
          </div>
        ) : activeTab === 'overview' ? (
          <OverviewView
            exams={exams}
            results={results}
            activeExam={activeExam}
            onSelectExam={setActiveExamId}
            onNavigate={setActiveTab}
            onOpenTemplate={() => setIsTemplateModalOpen(true)}
            onOpenCreateExam={() => setIsCreateModalOpen(true)}
            onDeleteExam={(id) => void handleDeleteExam(id)}
          />
        ) : !activeExam ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-900">Belum ada paket ujian</p>
            <p className="mt-1 text-sm text-slate-500">
              Buat paket ujian terlebih dahulu untuk mengatur kunci jawaban, memindai lembar, atau
              melihat analisis hasil.
            </p>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-4 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Buat Ujian Baru
            </button>
          </div>
        ) : (
          <>

            {activeTab === 'scanner' && (
              <ScannerView
                exam={activeExam}
                examResults={results.filter((r) => r.examId === activeExam.id)}
                onResultSaved={handleResultSaved}
                onResultUpdated={handleResultUpdated}
              />
            )}

            {activeTab === 'keys' && (
              <AnswerKeyView
                exam={activeExam}
                onExamUpdated={handleExamUpdated}
                onOpenTemplate={() => setIsTemplateModalOpen(true)}
              />
            )}

            {activeTab === 'results' && (
              <ResultsAnalysisView
                exam={activeExam}
                results={results}
                onUpdateResult={handleResultUpdated}
                onDeleteResult={(id) => void handleDeleteResult(id)}
                onGoToScanner={() => setActiveTab('scanner')}
              />
            )}
          </>
        )}
      </main>

      <CreateExamModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={handleExamCreated}
      />

      {activeExam && (
        <LjkTemplateModal
          exam={activeExam}
          isOpen={isTemplateModalOpen}
          onClose={() => setIsTemplateModalOpen(false)}
        />
      )}
    </div>
  );
}
