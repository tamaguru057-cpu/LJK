import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Save,
  SwitchCamera,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  DetectedOption,
  Exam,
  GradedResult,
  OptionLetter,
} from '../types.ts';
import { ExportControls } from './ExportControls.tsx';

interface ScannerViewProps {
  exam: Exam;
  examResults: GradedResult[];
  onResultSaved: (result: GradedResult) => void;
  onResultUpdated: (result: GradedResult) => void;
}

type InputMode = 'upload' | 'camera';

interface BatchItem {
  id: string;
  fileName: string;
  dataUrl: string;
  mimeType: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  result?: GradedResult;
  error?: string;
}

const VALID_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

function fileToDataUrl(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        dataUrl: String(reader.result || ''),
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export function ScannerView({
  exam,
  examResults,
  onResultSaved,
  onResultUpdated,
}: ScannerViewProps) {
  const [mode, setMode] = useState<InputMode>('upload');
  const [batchQueue, setBatchQueue] = useState<BatchItem[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Active review edits
  const [editedName, setEditedName] = useState('');
  const [editedId, setEditedId] = useState('');
  const [editedClass, setEditedClass] = useState('');
  const [editedAnswers, setEditedAnswers] = useState<Map<number, DetectedOption>>(new Map());
  const [savingEdit, setSavingEdit] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const selectedBatchItem = batchQueue.find((b) => b.id === selectedBatchId) || null;
  const currentResult = selectedBatchItem?.result || null;
  const allowedLetters = VALID_LETTERS.slice(0, exam.optionCount);

  useEffect(() => {
    if (currentResult) {
      setEditedName(currentResult.studentName);
      setEditedId(currentResult.studentId);
      setEditedClass(currentResult.className);
      const map = new Map<number, DetectedOption>();
      currentResult.questions.forEach((q) => map.set(q.questionNumber, q.selectedOption));
      setEditedAnswers(map);
      setSaveMessage(null);
    }
  }, [currentResult?.id]);

  // Camera lifecycle
  useEffect(() => {
    if (mode !== 'camera') {
      stopCamera();
      return;
    }
    startCamera(facingMode);
    return () => {
      stopCamera();
    };
  }, [mode, facingMode]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera(targetFacing: 'environment' | 'user') {
    stopCamera();
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Peramban ini tidak mendukung akses kamera langsung. Silakan gunakan tab Unggah Foto / Scan.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: targetFacing,
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Izin kamera ditolak oleh peramban. Berikan izin kamera atau gunakan unggah foto.'
          : 'Kamera tidak tersedia pada perangkat ini. Silakan unggah foto lembar jawaban.';
      setCameraError(msg);
      setCameraActive(false);
    }
  }

  async function gradeSingleItem(item: BatchItem): Promise<BatchItem> {
    try {
      const res = await fetch('/api/grade-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examId: exam.id,
          imageBase64: item.dataUrl,
          mimeType: item.mimeType,
          saveResult: true,
        }),
      });
      const data = (await res.json()) as { result?: GradedResult; error?: string };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Gagal memeriksa lembar jawaban.');
      }
      onResultSaved(data.result);
      return {
        ...item,
        status: 'done',
        result: data.result,
      };
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : 'Terjadi kesalahan pemindaian.';
      return {
        ...item,
        status: 'error',
        error: errorMsg,
      };
    }
  }

  async function processItems(newItems: BatchItem[]) {
    if (newItems.length === 0) return;
    setScanError(null);
    setIsScanning(true);
    setBatchQueue((prev) => [...newItems, ...prev]);
    setSelectedBatchId(newItems[0].id);

    for (const item of newItems) {
      setBatchQueue((prev) =>
        prev.map((b) => (b.id === item.id ? { ...b, status: 'processing' } : b)),
      );
      const completed = await gradeSingleItem(item);
      setBatchQueue((prev) => prev.map((b) => (b.id === item.id ? completed : b)));
      if (completed.status === 'error' && completed.error) {
        setScanError(completed.error);
      }
    }
    setIsScanning(false);
  }

  async function handleFileInput(files: FileList | null) {
    if (!files || files.length === 0) return;
    const validFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      setScanError('Mohon pilih berkas gambar (JPG, PNG, atau WebP).');
      return;
    }

    const items: BatchItem[] = [];
    for (const file of validFiles) {
      const { dataUrl, mimeType } = await fileToDataUrl(file);
      items.push({
        id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fileName: file.name,
        dataUrl,
        mimeType,
        status: 'pending',
      });
    }
    await processItems(items);
  }

  async function handleCaptureCamera() {
    if (!videoRef.current || !cameraActive) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    const item: BatchItem = {
      id: `cam-${Date.now()}`,
      fileName: `Kamera ${new Date().toLocaleTimeString('id-ID')}`,
      dataUrl,
      mimeType: 'image/jpeg',
      status: 'pending',
    };
    await processItems([item]);
  }

  async function handleSaveCorrections() {
    if (!currentResult) return;
    setSavingEdit(true);
    setSaveMessage(null);
    try {
      const questionsPayload = Array.from(editedAnswers.entries()).map(
        ([questionNumber, selectedOption]) => ({
          questionNumber,
          selectedOption,
        }),
      );
      const res = await fetch(`/api/results/${currentResult.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: editedName,
          studentId: editedId,
          className: editedClass,
          questions: questionsPayload,
        }),
      });
      const data = (await res.json()) as { result?: GradedResult; error?: string };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Gagal menyimpan koreksi.');
      }
      setBatchQueue((prev) =>
        prev.map((b) =>
          b.result?.id === data.result?.id ? { ...b, result: data.result } : b,
        ),
      );
      onResultUpdated(data.result);
      setSaveMessage('Koreksi berhasil disimpan dan nilai diperbarui.');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Gagal menyimpan koreksi.');
    } finally {
      setSavingEdit(false);
    }
  }

  // Live preview score calculation from editedAnswers
  const liveStats = (() => {
    if (!currentResult) return null;
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    let multiple = 0;
    for (let i = 0; i < exam.questionCount; i++) {
      const qNum = i + 1;
      const ans = editedAnswers.get(qNum) ?? 'BLANK';
      const key = exam.answerKey[i];
      if (ans === 'BLANK') blank++;
      else if (ans === 'MULTIPLE') multiple++;
      else if (ans === key) correct++;
      else wrong++;
    }
    const score = exam.questionCount > 0 ? Math.round((correct / exam.questionCount) * 100) : 0;
    const passed = score >= exam.passingScore;
    return { correct, wrong, blank, multiple, score, passed };
  })();

  const qualityLabel: Record<string, string> = {
    CLEAR: 'Gambar Jelas',
    SLIGHTLY_SKEWED: 'Sedikit Miring (Masih Terbaca)',
    BLURRY: 'Agak Buram (Periksa Manual Disarankan)',
    UNREADABLE: 'Sulit Dibaca (Harap Pindai Ulang)',
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              mode === 'upload'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unggah Foto / Scan</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('camera')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              mode === 'camera'
                ? 'bg-white text-slate-900 shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kamera Langsung</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-slate-500">
            Ujian aktif: <span className="font-semibold text-slate-800">{exam.title}</span> ·{' '}
            <span className="font-mono tabular-nums">{examResults.length} terpindai</span>
          </p>
          {examResults.length > 0 && (
            <ExportControls exam={exam} results={examResults} compact />
          )}
        </div>
      </div>

      {scanError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-medium">Pemindaian Gagal</p>
            <p className="mt-0.5 text-xs text-red-700">{scanError}</p>
          </div>
        </div>
      )}

      {/* Main Two-Zone Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Zone: Scanner / Preview Stage */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            {mode === 'upload' && (
              <div>
                <label
                  htmlFor="ljk-file-input"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleFileInput(e.dataTransfer.files);
                  }}
                  className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40"
                >
                  <Upload className="h-8 w-8 text-blue-700" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    Pilih atau seret foto lembar jawaban ke sini
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Mendukung JPG, PNG, WebP · Bisa pilih banyak file sekaligus (batch)
                  </p>
                  <span className="mt-4 inline-flex items-center rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">
                    Pilih Berkas Gambar
                  </span>
                  <input
                    id="ljk-file-input"
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      void handleFileInput(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            )}

            {mode === 'camera' && (
              <div className="space-y-3">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-slate-900">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                  {/* Alignment guide frame */}
                  {cameraActive && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-5 rounded border-2 border-dashed border-white/75"
                    >
                      <span className="absolute left-2 top-2 h-4 w-4 border-l-2 border-t-2 border-white" />
                      <span className="absolute right-2 top-2 h-4 w-4 border-r-2 border-t-2 border-white" />
                      <span className="absolute bottom-2 left-2 h-4 w-4 border-b-2 border-l-2 border-white" />
                      <span className="absolute bottom-2 right-2 h-4 w-4 border-b-2 border-r-2 border-white" />
                    </div>
                  )}
                  {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 p-6 text-center text-white">
                      <Camera className="h-8 w-8 text-slate-400" aria-hidden="true" />
                      <p className="mt-3 text-sm font-medium">{cameraError}</p>
                      <button
                        type="button"
                        onClick={() => setMode('upload')}
                        className="mt-4 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900"
                      >
                        Beralih ke Unggah Foto
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px]"
                  >
                    <SwitchCamera className="h-4 w-4" aria-hidden="true" />
                    <span>Ganti Kamera</span>
                  </button>

                  <button
                    type="button"
                    disabled={!cameraActive || isScanning}
                    onClick={() => void handleCaptureCamera()}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[40px]"
                  >
                    {isScanning ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{isScanning ? 'Memeriksa...' : 'Tangkap & Periksa'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Batch Queue / Preview Image */}
          {batchQueue.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  Antrean Pemindaian ({batchQueue.length})
                </h3>
                {isScanning && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-blue-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Memproses...</span>
                  </span>
                )}
              </div>

              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {batchQueue.map((item) => {
                  const isSel = item.id === selectedBatchId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedBatchId(item.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        isSel
                          ? 'border-blue-600 bg-blue-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">
                          {item.result ? item.result.studentName : item.fileName}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {item.status === 'processing' && 'Sedang dianalisis...'}
                          {item.status === 'pending' && 'Menunggu giliran'}
                          {item.status === 'error' && (item.error || 'Gagal')}
                          {item.status === 'done' &&
                            item.result &&
                            `Nilai ${item.result.score} · ${item.result.correctCount}/${item.result.totalQuestions} benar`}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
                        {item.status === 'processing' && (
                          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                        )}
                        {item.status === 'done' && item.result && (
                          <span
                            className={
                              item.result.passed ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {item.result.score}
                          </span>
                        )}
                        {item.status === 'error' && (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedBatchItem && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <p className="mb-2 text-xs font-medium text-slate-600">
                    Pratinjau Lembar Jawaban
                  </p>
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    <img
                      src={selectedBatchItem.dataUrl}
                      alt={`Pratinjau ${selectedBatchItem.fileName}`}
                      referrerPolicy="no-referrer"
                      className="max-h-[420px] w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Zone: Grading Result & Manual Review */}
        <div className="lg:col-span-7">
          {!selectedBatchItem ? (
            <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center">
              <FileCheck2 className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                Belum ada lembar jawaban yang dipindai
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-slate-500">
                Unggah foto lembar jawaban siswa atau tangkap langsung lewat kamera di sebelah kiri
                untuk memulai pemeriksaan otomatis.
              </p>
            </div>
          ) : selectedBatchItem.status === 'processing' || selectedBatchItem.status === 'pending' ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-blue-700" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Membaca bulatan jawaban &amp; identitas siswa...
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sistem sedang mencocokkan {exam.questionCount} butir soal terhadap kunci
                    jawaban.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
              </div>
              <div className="space-y-2">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            </div>
          ) : selectedBatchItem.status === 'error' ? (
            <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
              <XCircle className="mx-auto h-10 w-10 text-red-500" aria-hidden="true" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                Lembar gagal diproses
              </h3>
              <p className="mt-1 text-sm text-red-700">{selectedBatchItem.error}</p>
            </div>
          ) : currentResult && liveStats ? (
            <div className="rounded-xl border border-slate-200 bg-white">
              {/* Score & Student Metadata Header */}
              <div className="border-b border-slate-200 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Nama Siswa
                      </label>
                      <input
                        type="text"
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        NIS / No. Peserta
                      </label>
                      <input
                        type="text"
                        value={editedId}
                        onChange={(e) => setEditedId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500">
                        Kelas
                      </label>
                      <input
                        type="text"
                        value={editedClass}
                        onChange={(e) => setEditedClass(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-xs font-medium text-slate-500">Nilai Akhir</p>
                    <p className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                      {liveStats.score}
                      <span className="text-sm font-normal text-slate-400">/100</span>
                    </p>
                    <p
                      className={`mt-0.5 inline-flex items-center gap-1 text-xs font-semibold ${
                        liveStats.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {liveStats.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {liveStats.passed
                          ? `Lulus (KKM ${exam.passingScore})`
                          : `Remedial (< ${exam.passingScore})`}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Summary metrics bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                    <span className="text-emerald-700 font-semibold">
                      {liveStats.correct} Benar
                    </span>
                    <span className="text-red-700 font-semibold">{liveStats.wrong} Salah</span>
                    <span className="text-amber-700 font-semibold">
                      {liveStats.blank} Kosong
                    </span>
                    {liveStats.multiple > 0 && (
                      <span className="text-amber-800 font-semibold">
                        {liveStats.multiple} Ganda
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">
                    Kualitas: {qualityLabel[currentResult.sheetQuality] || currentResult.sheetQuality}
                  </span>
                </div>
              </div>

              {/* Per-question review & manual override */}
              <div className="p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Rincian &amp; Koreksi Per Butir Soal
                    </h3>
                    <p className="text-xs text-slate-500">
                      Klik huruf opsi bila ingin mengoreksi hasil pembacaan secara manual.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveCorrections()}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[38px]"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{savingEdit ? 'Menyimpan...' : 'Simpan Koreksi'}</span>
                  </button>
                </div>

                {saveMessage && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                <div className="max-h-[480px] overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5 font-semibold">No</th>
                        <th className="px-3 py-2.5 font-semibold">Jawaban Terbaca</th>
                        <th className="px-3 py-2.5 font-semibold">Kunci</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Array.from({ length: exam.questionCount }, (_, i) => {
                        const qNum = i + 1;
                        const currentVal = editedAnswers.get(qNum) ?? 'BLANK';
                        const keyVal = exam.answerKey[i];
                        const isCorrect = currentVal === keyVal;
                        const isBlank = currentVal === 'BLANK';
                        const isMultiple = currentVal === 'MULTIPLE';

                        return (
                          <tr key={qNum} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-mono font-semibold tabular-nums text-slate-900">
                              {String(qNum).padStart(2, '0')}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-1">
                                {allowedLetters.map((letter) => {
                                  const active = currentVal === letter;
                                  return (
                                    <button
                                      key={letter}
                                      type="button"
                                      onClick={() => {
                                        setEditedAnswers((prev) => {
                                          const next = new Map(prev);
                                          next.set(qNum, letter);
                                          return next;
                                        });
                                      }}
                                      className={`h-7 w-7 rounded border font-mono text-xs font-semibold transition-colors ${
                                        active
                                          ? 'border-blue-700 bg-blue-700 text-white'
                                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                                      }`}
                                    >
                                      {letter}
                                    </button>
                                  );
                                })}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditedAnswers((prev) => {
                                      const next = new Map(prev);
                                      next.set(qNum, 'BLANK');
                                      return next;
                                    });
                                  }}
                                  className={`ml-1 rounded border px-2 h-7 text-[11px] font-medium transition-colors ${
                                    isBlank
                                      ? 'border-amber-600 bg-amber-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-400'
                                  }`}
                                >
                                  Kosong
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-slate-900">
                              {keyVal}
                            </td>
                            <td className="px-3 py-2">
                              {isCorrect ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Benar</span>
                                </span>
                              ) : isMultiple ? (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Ganda</span>
                                </span>
                              ) : isBlank ? (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Kosong</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-red-700">
                                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Salah</span>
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
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
