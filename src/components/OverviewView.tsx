import { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type { ActiveTab, Exam, GradedResult } from '../types.ts';
import { ExportControls } from './ExportControls.tsx';

interface OverviewViewProps {
  exams: Exam[];
  results: GradedResult[];
  activeExam: Exam | null;
  onSelectExam: (examId: string) => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenTemplate: () => void;
  onOpenCreateExam: () => void;
  onDeleteExam: (examId: string) => void;
}

export function OverviewView({
  exams,
  results,
  activeExam,
  onSelectExam,
  onNavigate,
  onOpenTemplate,
  onOpenCreateExam,
  onDeleteExam,
}: OverviewViewProps) {
  const [bannerError, setBannerError] = useState(false);

  const activeResults = activeExam
    ? results.filter((r) => r.examId === activeExam.id)
    : [];
  const totalScanned = results.length;
  const averageScore =
    activeResults.length > 0
      ? Math.round(
          activeResults.reduce((acc, r) => acc + r.score, 0) / activeResults.length,
        )
      : 0;
  const passCount = activeResults.filter((r) => r.passed).length;
  const passRate =
    activeResults.length > 0
      ? Math.round((passCount / activeResults.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Split Hero Workspace Card */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Pemeriksaan Lembar Jawaban Otomatis · Untuk Guru
              </p>
              <h1 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl [text-wrap:balance]">
                Periksa puluhan lembar jawaban siswa dalam hitungan detik
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Siapkan kunci jawaban, pindai lembar LJK menggunakan kamera atau unggah foto hasil
                scan, lalu tinjau nilai dan analisis butir soal secara otomatis.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-semibold text-slate-900">01. Atur Kunci</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Tentukan jumlah soal, KKM, dan cetak template LJK siap pakai.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">02. Pindai Lembar</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Tangkap lewat kamera atau unggah banyak foto sekaligus.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">03. Unduh Rekap</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Koreksi manual bila perlu dan ekspor daftar nilai ke Excel CSV.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {activeExam ? (
                <button
                  type="button"
                  onClick={() => onNavigate('scanner')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 min-h-[42px]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Mulai Pindai Lembar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenCreateExam}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 min-h-[42px]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Ujian Pertama</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenTemplate}
                disabled={!activeExam}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[42px]"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Cetak Template LJK</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[240px] border-t border-slate-200 bg-slate-100 lg:col-span-5 lg:border-l lg:border-t-0">
            {!bannerError ? (
              <img
                src="/src/assets/images/teacher_desk_banner_1796213476433.jpg"
                alt="Meja kerja guru dengan tumpukan lembar jawaban ujian dan pensil 2B"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center text-slate-500">
                <ClipboardCheck className="h-10 w-10 text-slate-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Siap Memeriksa Lembar Jawaban
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Ringkasan statistik ujian" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Paket Ujian</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {exams.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tersimpan di ruang kerja</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Lembar Terpindai</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {totalScanned}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeExam ? `${activeResults.length} pada ujian aktif` : 'Semua ujian'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Rata-Rata Nilai Aktif</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {activeResults.length > 0 ? averageScore : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeExam ? `KKM target ${activeExam.passingScore}` : 'Pilih ujian'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Kelulusan KKM</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {activeResults.length > 0 ? `${passRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeResults.length > 0
              ? `${passCount} dari ${activeResults.length} siswa lulus`
              : 'Belum ada hasil pindai'}
          </p>
        </div>
      </section>

      {/* Exam Packages List */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Daftar Paket Ujian</h2>
            <p className="text-xs text-slate-500">
              Pilih ujian aktif untuk memindai lembar jawaban atau melihat rekap nilai siswa.
            </p>
          </div>
        </div>

        {exams.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Belum ada paket ujian.</p>
            <p className="mt-1 text-xs text-slate-500">
              Buat paket ujian pertama Anda untuk mengatur kunci jawaban dan mulai memindai LJK.
            </p>
            <button
              type="button"
              onClick={onOpenCreateExam}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 min-h-[38px]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buat Ujian Baru</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {exams.map((exam) => {
              const isSelected = activeExam?.id === exam.id;
              const examResults = results.filter((r) => r.examId === exam.id);
              const avg =
                examResults.length > 0
                  ? Math.round(
                      examResults.reduce((sum, r) => sum + r.score, 0) / examResults.length,
                    )
                  : null;

              return (
                <div
                  key={exam.id}
                  className={`flex flex-col justify-between gap-4 px-6 py-4 transition-colors sm:flex-row sm:items-center ${
                    isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectExam(exam.id)}
                        className="truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-700"
                      >
                        {exam.title}
                      </button>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aktif</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{exam.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>Kelas {exam.className}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{exam.questionCount} Soal</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Opsi A–{exam.optionCount === 5 ? 'E' : 'D'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">KKM {exam.passingScore}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {examResults.length} lembar{avg !== null ? ` (Rata-rata ${avg})` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectExam(exam.id);
                        onNavigate('scanner');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[36px]"
                    >
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pindai</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectExam(exam.id);
                        onNavigate('keys');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[36px]"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kunci</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectExam(exam.id);
                        onNavigate('results');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 min-h-[36px]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hasil</span>
                    </button>
                    {examResults.length > 0 && (
                      <ExportControls exam={exam} results={examResults} compact />
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteExam(exam.id)}
                      aria-label={`Hapus ujian ${exam.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 min-h-[36px] min-w-[36px]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
