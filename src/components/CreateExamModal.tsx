import { useState } from 'react';
import { X } from 'lucide-react';
import type { Exam, OptionLetter } from '../types.ts';

interface CreateExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (exam: Exam) => void;
}

export function CreateExamModal({ isOpen, onClose, onCreated }: CreateExamModalProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [className, setClassName] = useState('');
  const [schoolName, setSchoolName] = useState('SMA Negeri 1 Jakarta');
  const [questionCount, setQuestionCount] = useState(20);
  const [optionCount, setOptionCount] = useState<4 | 5>(4);
  const [passingScore, setPassingScore] = useState(75);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !subject.trim()) {
      setError('Judul ujian dan mata pelajaran wajib diisi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const defaultKey: OptionLetter[] = Array.from({ length: questionCount }, () => 'A');
      const res = await fetch('/api/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          subject: subject.trim(),
          className: className.trim() || 'Umum',
          schoolName: schoolName.trim() || 'SMA Negeri 1 Jakarta',
          questionCount,
          optionCount,
          passingScore,
          answerKey: defaultKey,
        }),
      });
      const data = (await res.json()) as { exam?: Exam; error?: string };
      if (!res.ok || !data.exam) {
        throw new Error(data.error || 'Gagal membuat ujian.');
      }
      onCreated(data.exam);
      setTitle('');
      setSubject('');
      setClassName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan ujian.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-exam-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="create-exam-title" className="text-lg font-semibold text-slate-900">
            Buat Paket Ujian Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="exam-title" className="mb-1.5 block text-sm font-medium text-slate-700">
              Judul Ujian
            </label>
            <input
              id="exam-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Penilaian Akhir Semester Fisika"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="exam-subject" className="mb-1.5 block text-sm font-medium text-slate-700">
                Mata Pelajaran
              </label>
              <input
                id="exam-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Contoh: Fisika"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label htmlFor="exam-class" className="mb-1.5 block text-sm font-medium text-slate-700">
                Kelas / Rombel
              </label>
              <input
                id="exam-class"
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: XI IPA 1"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exam-school" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nama Sekolah (untuk Header Template LJK)
            </label>
            <input
              id="exam-school"
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="exam-count" className="mb-1.5 block text-sm font-medium text-slate-700">
                Jumlah Soal
              </label>
              <input
                id="exam-count"
                type="number"
                min={5}
                max={50}
                value={questionCount}
                onChange={(e) => setQuestionCount(Math.min(50, Math.max(5, Number(e.target.value) || 5)))}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label htmlFor="exam-options" className="mb-1.5 block text-sm font-medium text-slate-700">
                Pilihan Opsi
              </label>
              <select
                id="exam-options"
                value={optionCount}
                onChange={(e) => setOptionCount(Number(e.target.value) === 5 ? 5 : 4)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value={4}>A – D (4 Opsi)</option>
                <option value={5}>A – E (5 Opsi)</option>
              </select>
            </div>

            <div>
              <label htmlFor="exam-kkm" className="mb-1.5 block text-sm font-medium text-slate-700">
                KKM / Lulus
              </label>
              <input
                id="exam-kkm"
                type="number"
                min={0}
                max={100}
                value={passingScore}
                onChange={(e) => setPassingScore(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 min-h-[40px] whitespace-nowrap shrink-0"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Atur Kunci'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
