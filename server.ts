import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnswerStatus,
  ConfidenceLevel,
  DetectedOption,
  Exam,
  GradedResult,
  OptionLetter,
  QuestionResult,
  SheetQuality,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const SCANS_DIR = path.join(DATA_DIR, 'scans');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

interface StoreData {
  exams: Exam[];
  results: GradedResult[];
}

const VALID_OPTIONS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

function computeGrading(
  detections: Array<{
    questionNumber: number;
    selectedOption: DetectedOption;
    confidence: ConfidenceLevel;
    note?: string;
  }>,
  exam: Exam,
) {
  const allowedLetters = VALID_OPTIONS.slice(0, exam.optionCount);
  const questions: QuestionResult[] = [];
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  let multipleCount = 0;

  for (let i = 0; i < exam.questionCount; i++) {
    const qNum = i + 1;
    const found = detections.find((d) => d.questionNumber === qNum);
    const correctOption = exam.answerKey[i] || 'A';

    let selectedOption: DetectedOption = 'BLANK';
    if (found) {
      if (found.selectedOption === 'MULTIPLE' || found.selectedOption === 'BLANK') {
        selectedOption = found.selectedOption;
      } else if (allowedLetters.includes(found.selectedOption as OptionLetter)) {
        selectedOption = found.selectedOption;
      }
    }

    let status: AnswerStatus;
    if (selectedOption === 'BLANK') {
      status = 'BLANK';
      blankCount++;
    } else if (selectedOption === 'MULTIPLE') {
      status = 'MULTIPLE';
      multipleCount++;
    } else if (selectedOption === correctOption) {
      status = 'CORRECT';
      correctCount++;
    } else {
      status = 'WRONG';
      wrongCount++;
    }

    questions.push({
      questionNumber: qNum,
      selectedOption,
      correctOption,
      status,
      confidence: found?.confidence ?? 'MEDIUM',
      note: found?.note,
    });
  }

  const score =
    exam.questionCount > 0 ? Math.round((correctCount / exam.questionCount) * 100) : 0;
  const passed = score >= exam.passingScore;

  return {
    questions,
    correctCount,
    wrongCount,
    blankCount,
    multipleCount,
    totalQuestions: exam.questionCount,
    score,
    passed,
  };
}

function createEmptyStore(): StoreData {
  return {
    exams: [],
    results: [],
  };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const empty = createEmptyStore();
      writeStore(empty);
      return empty;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.exams) || !Array.isArray(parsed.results)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const empty = createEmptyStore();
    writeStore(empty);
    return empty;
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastErr = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      if (attempt < maxRetries && (status >= 500 || status === 0)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  if (!fs.existsSync(SCANS_DIR)) {
    fs.mkdirSync(SCANS_DIR, { recursive: true });
  }
  app.use('/api/scans', express.static(SCANS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/exams', (_req, res) => {
    const store = readStore();
    res.json({ exams: store.exams });
  });

  app.post('/api/exams', (req, res) => {
    const body = req.body as Partial<Exam>;
    const title = String(body.title || '').trim();
    const subject = String(body.subject || '').trim();
    const className = String(body.className || '').trim();
    if (!title || !subject) {
      res.status(400).json({ error: 'Judul ujian dan mata pelajaran wajib diisi.' });
      return;
    }
    const questionCount = Math.min(50, Math.max(5, Number(body.questionCount) || 20));
    const optionCount: 4 | 5 = Number(body.optionCount) === 5 ? 5 : 4;
    const passingScore = Math.min(100, Math.max(0, Number(body.passingScore) || 75));
    const allowed = VALID_OPTIONS.slice(0, optionCount);
    const rawKeys = Array.isArray(body.answerKey) ? body.answerKey : [];
    const answerKey: OptionLetter[] = Array.from({ length: questionCount }, (_, idx) => {
      const candidate = rawKeys[idx];
      return allowed.includes(candidate as OptionLetter) ? (candidate as OptionLetter) : 'A';
    });

    const now = new Date().toISOString();
    const newExam: Exam = {
      id: `exam-${Date.now()}`,
      title,
      subject,
      className: className || 'Umum',
      schoolName: String(body.schoolName || 'SMA Negeri 1').trim(),
      academicYear: String(body.academicYear || '2026/2027').trim(),
      questionCount,
      optionCount,
      passingScore,
      answerKey,
      createdAt: now,
      updatedAt: now,
    };

    const store = readStore();
    store.exams.unshift(newExam);
    writeStore(store);
    res.status(201).json({ exam: newExam });
  });

  app.put('/api/exams/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body as Partial<Exam>;
    const store = readStore();
    const idx = store.exams.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ujian tidak ditemukan.' });
      return;
    }

    const existing = store.exams[idx];
    const questionCount = body.questionCount
      ? Math.min(50, Math.max(5, Number(body.questionCount)))
      : existing.questionCount;
    const optionCount: 4 | 5 =
      body.optionCount === 5 ? 5 : body.optionCount === 4 ? 4 : existing.optionCount;
    const allowed = VALID_OPTIONS.slice(0, optionCount);
    const sourceKey = Array.isArray(body.answerKey) ? body.answerKey : existing.answerKey;
    const answerKey: OptionLetter[] = Array.from({ length: questionCount }, (_, i) => {
      const k = sourceKey[i];
      return allowed.includes(k as OptionLetter) ? (k as OptionLetter) : 'A';
    });

    const updated: Exam = {
      ...existing,
      title: body.title !== undefined ? String(body.title).trim() || existing.title : existing.title,
      subject:
        body.subject !== undefined ? String(body.subject).trim() || existing.subject : existing.subject,
      className:
        body.className !== undefined ? String(body.className).trim() : existing.className,
      schoolName:
        body.schoolName !== undefined ? String(body.schoolName).trim() : existing.schoolName,
      academicYear:
        body.academicYear !== undefined ? String(body.academicYear).trim() : existing.academicYear,
      questionCount,
      optionCount,
      passingScore:
        body.passingScore !== undefined
          ? Math.min(100, Math.max(0, Number(body.passingScore)))
          : existing.passingScore,
      answerKey,
      updatedAt: new Date().toISOString(),
    };

    store.exams[idx] = updated;

    // Recompute scores for existing results under this exam
    store.results = store.results.map((r) => {
      if (r.examId !== id) return r;
      const detections = r.questions.map((q) => ({
        questionNumber: q.questionNumber,
        selectedOption: q.selectedOption,
        confidence: q.confidence,
        note: q.note,
      }));
      const regraded = computeGrading(detections, updated);
      return {
        ...r,
        ...regraded,
      };
    });

    writeStore(store);
    res.json({ exam: updated, results: store.results });
  });

  app.delete('/api/exams/:id', (req, res) => {
    const { id } = req.params;
    const store = readStore();
    const exists = store.exams.some((e) => e.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Ujian tidak ditemukan.' });
      return;
    }
    store.exams = store.exams.filter((e) => e.id !== id);
    store.results = store.results.filter((r) => r.examId !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  app.get('/api/results', (req, res) => {
    const examId = typeof req.query.examId === 'string' ? req.query.examId : undefined;
    const store = readStore();
    const results = examId ? store.results.filter((r) => r.examId === examId) : store.results;
    res.json({ results });
  });

  app.put('/api/results/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body as {
      studentName?: string;
      studentId?: string;
      className?: string;
      questions?: Array<{ questionNumber: number; selectedOption: DetectedOption }>;
    };
    const store = readStore();
    const idx = store.results.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Hasil pindai tidak ditemukan.' });
      return;
    }

    const existing = store.results[idx];
    const exam = store.exams.find((e) => e.id === existing.examId);
    if (!exam) {
      res.status(404).json({ error: 'Ujian terkait tidak ditemukan.' });
      return;
    }

    const mergedDetections = existing.questions.map((q) => {
      const override = body.questions?.find((oq) => oq.questionNumber === q.questionNumber);
      return {
        questionNumber: q.questionNumber,
        selectedOption: override ? override.selectedOption : q.selectedOption,
        confidence: override ? ('HIGH' as ConfidenceLevel) : q.confidence,
        note: override ? 'Dikoreksi manual oleh guru' : q.note,
      };
    });

    const regraded = computeGrading(mergedDetections, exam);
    const updated: GradedResult = {
      ...existing,
      studentName:
        body.studentName !== undefined
          ? String(body.studentName).trim() || existing.studentName
          : existing.studentName,
      studentId:
        body.studentId !== undefined ? String(body.studentId).trim() : existing.studentId,
      className:
        body.className !== undefined ? String(body.className).trim() : existing.className,
      ...regraded,
    };

    store.results[idx] = updated;
    writeStore(store);
    res.json({ result: updated });
  });

  app.delete('/api/results/:id', (req, res) => {
    const { id } = req.params;
    const store = readStore();
    store.results = store.results.filter((r) => r.id !== id);
    writeStore(store);
    res.json({ ok: true });
  });

  app.post('/api/grade-sheet', async (req, res) => {
    const body = req.body as {
      examId?: string;
      imageBase64?: string;
      mimeType?: string;
      saveResult?: boolean;
    };

    if (!body.examId || !body.imageBase64) {
      res.status(400).json({ error: 'ID ujian dan gambar lembar jawaban wajib disertakan.' });
      return;
    }

    const store = readStore();
    const exam = store.exams.find((e) => e.id === body.examId);
    if (!exam) {
      res.status(404).json({ error: 'Ujian tidak ditemukan.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum tersedia di server. Silakan periksa konfigurasi kunci API di panel Settings > Secrets.',
      });
      return;
    }

    const base64Clean = body.imageBase64.includes(',')
      ? body.imageBase64.split(',')[1]
      : body.imageBase64;
    const mimeType = body.mimeType || 'image/jpeg';
    const allowedLetters = VALID_OPTIONS.slice(0, exam.optionCount).join(', ');

    const prompt = `Anda adalah sistem OMR (Optical Mark Recognition) dan pemeriksa lembar jawaban ujian sekolah yang sangat teliti.

Periksa gambar lembar jawaban siswa ini untuk ujian:
- Judul: ${exam.title}
- Mata Pelajaran: ${exam.subject}
- Jumlah Soal: ${exam.questionCount} nomor (nomor 1 sampai ${exam.questionCount})
- Pilihan Opsi per Soal: ${allowedLetters}

INSTRUKSI PEMBACAAN SANGAT KETAT:
1. Baca identitas siswa di bagian atas lembar (Nama Lengkap, NIS/Nomor Peserta, Kelas) jika tertulis. Jika tidak terbaca atau kosong, isi studentName dengan "Siswa Tanpa Nama" dan studentId dengan "-".
2. Periksa setiap nomor soal dari 1 sampai ${exam.questionCount} secara berurutan, kolom demi kolom (perhatikan susunan kolom kiri lalu kolom kanan jika format dua kolom).
3. Untuk setiap nomor soal:
   - Jika tepat SATU bulatan dihitamkan/disilang/dilingkari atau satu huruf jawaban ditulis jelas, isi selectedOption dengan huruf tersebut (${allowedLetters}).
   - Jika TIDAK ADA jawaban yang diisi pada nomor tersebut (semua bulatan putih/kosong), WAJIB isi selectedOption dengan "BLANK".
   - Jika ada DUA ATAU LEBIH bulatan yang dihitamkan/ditandai pada nomor yang sama, WAJIB isi selectedOption dengan "MULTIPLE".
   - Periksa dengan cermat perbedaan antara bulatan hitam terisi penuh dan bulatan kosong yang hanya memiliki huruf A/B/C/D tercetak di dalamnya.
4. Tetapkan confidence ("HIGH", "MEDIUM", atau "LOW") untuk setiap soal. Gunakan "LOW" jika coretan samar, terpotong, atau meragukan.
5. Pastikan array answers memiliki tepat ${exam.questionCount} elemen untuk questionNumber 1 hingga ${exam.questionCount}.`;

    try {
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Clean,
                },
              },
              {
                text: prompt,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                studentName: {
                  type: Type.STRING,
                  description: 'Nama lengkap siswa yang tertulis di lembar jawaban.',
                },
                studentId: {
                  type: Type.STRING,
                  description: 'NIS atau nomor peserta siswa yang tertulis di lembar.',
                },
                className: {
                  type: Type.STRING,
                  description: 'Kelas siswa yang tertulis di lembar.',
                },
                sheetQuality: {
                  type: Type.STRING,
                  description: 'Salah satu dari: CLEAR, SLIGHTLY_SKEWED, BLURRY, UNREADABLE',
                },
                summaryNote: {
                  type: Type.STRING,
                  description: 'Ringkasan singkat kondisi lembar jawaban dalam Bahasa Indonesia.',
                },
                answers: {
                  type: Type.ARRAY,
                  description: `Daftar jawaban terdeteksi untuk nomor 1 sampai ${exam.questionCount}.`,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      questionNumber: { type: Type.INTEGER },
                      selectedOption: {
                        type: Type.STRING,
                        description: `Salah satu dari: ${allowedLetters}, BLANK, MULTIPLE`,
                      },
                      confidence: {
                        type: Type.STRING,
                        description: 'HIGH, MEDIUM, atau LOW',
                      },
                      note: {
                        type: Type.STRING,
                        description: 'Catatan singkat jika ada tanda meragukan/ganda.',
                      },
                    },
                    required: ['questionNumber', 'selectedOption', 'confidence'],
                  },
                },
              },
              required: ['studentName', 'studentId', 'sheetQuality', 'summaryNote', 'answers'],
            },
          },
        }),
      );

      const rawText = (response.text || '{}').trim();
      const parsed = JSON.parse(rawText) as {
        studentName?: string;
        studentId?: string;
        className?: string;
        sheetQuality?: string;
        summaryNote?: string;
        answers?: Array<{
          questionNumber: number;
          selectedOption: string;
          confidence: string;
          note?: string;
        }>;
      };

      const validQualities: SheetQuality[] = ['CLEAR', 'SLIGHTLY_SKEWED', 'BLURRY', 'UNREADABLE'];
      const sheetQuality: SheetQuality = validQualities.includes(parsed.sheetQuality as SheetQuality)
        ? (parsed.sheetQuality as SheetQuality)
        : 'CLEAR';

      const detections = (parsed.answers || []).map((a) => {
        const upper = String(a.selectedOption || 'BLANK').trim().toUpperCase();
        const allowed = VALID_OPTIONS.slice(0, exam.optionCount);
        let selectedOption: DetectedOption = 'BLANK';
        if (upper === 'MULTIPLE' || upper === 'BLANK') {
          selectedOption = upper;
        } else if (allowed.includes(upper as OptionLetter)) {
          selectedOption = upper as OptionLetter;
        }
        const confUpper = String(a.confidence || 'MEDIUM').trim().toUpperCase();
        const confidence: ConfidenceLevel =
          confUpper === 'HIGH' || confUpper === 'LOW' ? confUpper : 'MEDIUM';

        return {
          questionNumber: Number(a.questionNumber),
          selectedOption,
          confidence,
          note: a.note,
        };
      });

      const graded = computeGrading(detections, exam);

      const resultId = `res-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
      const scanFilename = `${resultId}.${ext}`;
      fs.writeFileSync(path.join(SCANS_DIR, scanFilename), Buffer.from(base64Clean, 'base64'));

      const resultRecord: GradedResult = {
        id: resultId,
        examId: exam.id,
        studentName: String(parsed.studentName || 'Siswa Tanpa Nama').trim() || 'Siswa Tanpa Nama',
        studentId: String(parsed.studentId || '-').trim() || '-',
        className: String(parsed.className || exam.className).trim() || exam.className,
        sheetQuality,
        summaryNote:
          String(parsed.summaryNote || 'Pemindaian selesai.').trim() || 'Pemindaian selesai.',
        ...graded,
        imagePreview: `/api/scans/${scanFilename}`,
        scannedAt: new Date().toISOString(),
      };

      if (body.saveResult !== false) {
        const latestStore = readStore();
        latestStore.results.unshift(resultRecord);
        writeStore(latestStore);
      }

      res.json({ result: resultRecord });
    } catch (err: unknown) {
      console.error('Gemini grade-sheet error:', err);
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 500;
      const message = err instanceof Error ? err.message : 'Gagal memproses gambar lembar jawaban.';

      if (status === 403 || status === 400) {
        res.status(status).json({
          error:
            'Akses API ditolak atau kunci API tidak valid. Silakan periksa GEMINI_API_KEY di panel Settings > Secrets.',
          details: message,
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'Batas permintaan API terlampaui sementara (429). Mohon tunggu beberapa detik lalu coba pindai ulang.',
          details: message,
        });
        return;
      }
      res.status(500).json({
        error: `Terjadi kesalahan saat menganalisis lembar jawaban: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PeriksaLJK server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
