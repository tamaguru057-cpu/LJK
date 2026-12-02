import { useEffect, useState } from 'react';
import { Check, ClipboardPaste, Printer, Save } from 'lucide-react';
import type { Exam, GradedResult, OptionLetter } from '../types.ts';

interface AnswerKeyViewProps {
  exam: Exam;
  onExamUpdated: (exam: Exam, updatedResults?: GradedResult[]) => void;
  onOpenTemplate: () => void;
}

const ALL_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

export function AnswerKeyView({
  exam,
  onExamUpdated,
  onOpenTemplate,
}: AnswerKeyViewProps) {
  const [title, setTitle] = useState(exam.title);
  const [subject, setSubject] = useState(exam.subject);
  const [className, setClassName] = useState(exam.className);
  const [schoolName, setSchoolName] = useState(exam.schoolName);
  const [questionCount, setQuestionCount] = useState(exam.questionCount);
  const [optionCount, setOptionCount] = useState<4 | 5>(exam.optionCount);
  const [passingScore, setPassingScore] = useState(exam.passingScore);
  const [answerKey, setAnswerKey] = useState<OptionLetter[]>(exam.answerKey);

  const [bulkInput, setBulkInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setTitle(exam.title);
    setSubject(exam.subject);
    setClassName(exam.className);
    setSchoolName(exam.schoolName);
    setQuestionCount(exam.questionCount);
    setOptionCount(exam.optionCount);
    setPassingScore(exam.passingScore);
    setAnswerKey(exam.answerKey);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [exam.id]);

  const allowedLetters = ALL_LETTERS.slice(0, optionCount);

  function handleQuestionCountChange(nextCount: number) {
    const clamped = Math.min(50, Math.max(5, nextCount));
    setQuestionCount(clamped);
    setAnswerKey((prev) =>
      Array.from({ length: clamped }, (_, i) => prev[i] || 'A'),
    );
  }

  function handleOptionCountChange(nextOpt: 4 | 5) {
    setOptionCount(nextOpt);
    if (nextOpt === 4) {
      setAnswerKey((prev) => prev.map((k) => (k === 'E' ? 'A' : k)));
    }
  }

  function handleApplyBulkPaste() {
    const matches = bulkInput.toUpperCase().match(/[A-E]/g);
    if (!matches || matches.length === 0) {
      setErrorMsg('Tidak ditemukan huruf A–E pada teks kunci jawaban yang ditempel.');
      return;
    }
    setErrorMsg(null);
    setAnswerKey((prev) =>
      Array.from({ length: questionCount }, (_, idx) => {
        const candidate = matches[idx] as OptionLetter | undefined;
        if (!candidate) return prev[idx] || 'A';
        if (optionCount === 4 && candidate === 'E') return 'A';
        return candidate;
      }),
    );
    setBulkInput('');
    setStatusMsg(
      `${Math.min(matches.length, questionCount)} kunci jawaban berhasil diterapkan.`,
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/exams/${exam.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          subject,
          className,
          schoolName,
          questionCount,
          optionCount,
          passingScore,
          answerKey: answerKey.slice(0, questionCount),
        }),
      });
      const data = (await res.json()) as {
        exam?: Exam;
        results?: GradedResult[];
        error?: string;
      };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'Gagal menyimpan kunci jawaban.');
      }
      onExamUpdated(data.exam, data.results);
      setStatusMsg('Kunci jawaban disimpan dan seluruh nilai siswa diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Pengaturan Ujian &amp; Kunci Jawaban
          </h2>
          <p className="text-xs text-slate-500">
            Perubahan kunci jawaban otomatis menghitung ulang nilai lembar yang sudah dipindai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak Template LJK</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Kunci'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-medium text-emerald-800">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Exam metadata card */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <h3 className="text-sm font-semibold text-slate-900">Identitas Ujian</h3>

          <div>
            <label htmlFor="key-title" className="mb-1 block text-xs font-medium text-slate-700">
              Judul Ujian
            </label>
            <input
              id="key-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="key-subject" className="mb-1 block text-xs font-medium text-slate-700">
                Mata Pelajaran
              </label>
              <input
                id="key-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="key-class" className="mb-1 block text-xs font-medium text-slate-700">
                Kelas
              </label>
              <input
                id="key-class"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="key-school" className="mb-1 block text-xs font-medium text-slate-700">
              Nama Sekolah
            </label>
            <input
              id="key-school"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="key-qcount" className="mb-1 block text-xs font-medium text-slate-700">
                Jumlah Soal
              </label>
              <input
                id="key-qcount"
                type="number"
                min={5}
                max={50}
                value={questionCount}
                onChange={(e) => handleQuestionCountChange(Number(e.target.value) || 5)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="key-ocount" className="mb-1 block text-xs font-medium text-slate-700">
                Opsi
              </label>
              <select
                id="key-ocount"
                value={optionCount}
                onChange={(e) => handleOptionCountChange(Number(e.target.value) === 5 ? 5 : 4)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value={4}>A–D</option>
                <option value={5}>A–E</option>
              </select>
            </div>
            <div>
              <label htmlFor="key-kkm" className="mb-1 block text-xs font-medium text-slate-700">
                KKM
              </label>
              <input
                id="key-kkm"
                type="number"
                min={0}
                max={100}
                value={passingScore}
                onChange={(e) =>
                  setPassingScore(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Bulk paste helper */}
          <div className="border-t border-slate-100 pt-4">
            <label htmlFor="bulk-paste" className="mb-1 block text-xs font-semibold text-slate-900">
              Tempel Kunci Massal (Opsional)
            </label>
            <p className="mb-2 text-[11px] text-slate-500">
              Tempel daftar huruf kunci (misal: <span className="font-mono">B A D A B...</span>{' '}
              atau <span className="font-mono">1.B 2.A 3.D</span>)
            </p>
            <textarea
              id="bulk-paste"
              rows={3}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder="Contoh: B A D A B A C C D B..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyBulkPaste}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[36px]"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Terapkan ke Matriks</span>
            </button>
          </div>
        </div>

        {/* Interactive Answer Key Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Matriks Kunci Jawaban ({questionCount} Soal)
            </h3>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              Opsi {allowedLetters[0]}–{allowedLetters[allowedLetters.length - 1]}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {Array.from({ length: questionCount }, (_, idx) => {
              const current = answerKey[idx] || 'A';
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                >
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-700">
                    No. {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {allowedLetters.map((letter) => {
                      const active = current === letter;
                      return (
                        <button
                          key={letter}
                          type="button"
                          onClick={() => {
                            setAnswerKey((prev) => {
                              const next = [...prev];
                              next[idx] = letter;
                              return next;
                            });
                          }}
                          className={`h-8 w-8 rounded-full border font-mono text-xs font-semibold transition-colors ${
                            active
                              ? 'border-blue-700 bg-blue-700 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </form>
  );
}
