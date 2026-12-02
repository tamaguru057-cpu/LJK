import * as XLSX from 'xlsx';
import type { Exam, GradedResult, OptionLetter } from '../types.ts';

const ALL_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

function getSafeFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'ujian'
  );
}

export function downloadResultsCsv(exam: Exam, results: GradedResult[]): void {
  const headers = [
    'No',
    'Nama Siswa',
    'NIS',
    'Kelas',
    'Benar',
    'Salah',
    'Kosong',
    'Ganda',
    'Nilai Akhir',
    `Status (KKM ${exam.passingScore})`,
    'Waktu Pindai',
    ...Array.from({ length: exam.questionCount }, (_, i) => `Soal ${i + 1}`),
  ];

  const escapeCell = (val: string | number): string => {
    const s = String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = results.map((r, idx) => {
    const answers = Array.from({ length: exam.questionCount }, (_, i) => {
      const q = r.questions.find((item) => item.questionNumber === i + 1);
      if (!q || q.selectedOption === 'BLANK') return '-';
      if (q.selectedOption === 'MULTIPLE') return 'GANDA';
      return q.selectedOption;
    });
    return [
      idx + 1,
      r.studentName,
      r.studentId,
      r.className,
      r.correctCount,
      r.wrongCount,
      r.blankCount,
      r.multipleCount,
      r.score,
      r.passed ? 'Lulus' : 'Remedial',
      new Date(r.scannedAt).toLocaleString('id-ID'),
      ...answers,
    ]
      .map(escapeCell)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rekap-nilai-${getSafeFilename(exam.title)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadResultsExcel(exam: Exam, results: GradedResult[]): void {
  const wb = XLSX.utils.book_new();
  const scores = results.map((r) => r.score);
  const avg =
    results.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / results.length) * 10) / 10
      : 0;
  const max = results.length > 0 ? Math.max(...scores) : 0;
  const min = results.length > 0 ? Math.min(...scores) : 0;
  const passedCount = results.filter((r) => r.passed).length;
  const passRate = results.length > 0 ? Math.round((passedCount / results.length) * 100) : 0;

  // Sheet 1: Rekap Nilai
  const summaryRows: Array<Array<string | number>> = [
    ['REKAPITULASI NILAI UJIAN SISWA'],
    ['Judul Ujian', exam.title],
    ['Mata Pelajaran', exam.subject],
    ['Kelas', exam.className],
    ['Sekolah', exam.schoolName],
    ['KKM / Batas Lulus', exam.passingScore],
    ['Jumlah Soal', exam.questionCount],
    ['Total Peserta', results.length],
    ['Rata-Rata Nilai', avg],
    ['Nilai Tertinggi', max],
    ['Nilai Terendah', min],
    ['Ketuntasan KKM (%)', `${passRate}% (${passedCount}/${results.length})`],
    ['Tanggal Ekspor', new Date().toLocaleString('id-ID')],
    [],
    [
      'No',
      'Nama Siswa',
      'NIS',
      'Kelas',
      'Benar',
      'Salah',
      'Kosong',
      'Ganda',
      'Nilai Akhir',
      'Status KKM',
      'Waktu Pindai',
    ],
    ...results.map((r, idx) => [
      idx + 1,
      r.studentName,
      r.studentId,
      r.className,
      r.correctCount,
      r.wrongCount,
      r.blankCount,
      r.multipleCount,
      r.score,
      r.passed ? 'Lulus' : 'Remedial',
      new Date(r.scannedAt).toLocaleString('id-ID'),
    ]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 18 },
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 8 },
    { wch: 12 },
    { wch: 14 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Nilai');

  // Sheet 2: Rincian Jawaban
  const questionHeaders = Array.from({ length: exam.questionCount }, (_, i) => `S${i + 1}`);
  const detailRows: Array<Array<string | number>> = [
    ['No', 'Nama Siswa', 'NIS', 'Kelas', 'Nilai', ...questionHeaders],
    ['-', 'KUNCI JAWABAN', '-', '-', 100, ...exam.answerKey.slice(0, exam.questionCount)],
    ...results.map((r, idx) => {
      const answers = Array.from({ length: exam.questionCount }, (_, i) => {
        const q = r.questions.find((item) => item.questionNumber === i + 1);
        if (!q || q.selectedOption === 'BLANK') return '-';
        if (q.selectedOption === 'MULTIPLE') return 'GANDA';
        return q.selectedOption;
      });
      return [idx + 1, r.studentName, r.studentId, r.className, r.score, ...answers];
    }),
  ];

  const wsDetails = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetails['!cols'] = [
    { wch: 6 },
    { wch: 26 },
    { wch: 14 },
    { wch: 12 },
    { wch: 8 },
    ...Array.from({ length: exam.questionCount }, () => ({ wch: 6 })),
  ];
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Rincian Jawaban');

  // Sheet 3: Analisis Butir Soal
  const allowedLetters = ALL_LETTERS.slice(0, exam.optionCount);
  const itemRows: Array<Array<string | number>> = [
    [
      'No Soal',
      'Kunci',
      'Jumlah Benar',
      'Ketuntasan (%)',
      ...allowedLetters.map((l) => `Pilih ${l}`),
      'Kosong/Ganda',
      'Evaluasi',
    ],
    ...Array.from({ length: exam.questionCount }, (_, i) => {
      const qNum = i + 1;
      const key = exam.answerKey[i];
      let correctCount = 0;
      const counts: Record<string, number> = { BLANK: 0, MULTIPLE: 0 };
      allowedLetters.forEach((l) => {
        counts[l] = 0;
      });

      results.forEach((r) => {
        const q = r.questions.find((item) => item.questionNumber === qNum);
        const opt = q?.selectedOption ?? 'BLANK';
        counts[opt] = (counts[opt] || 0) + 1;
        if (opt === key) correctCount++;
      });

      const accuracy = results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0;
      const evalText =
        accuracy < 50 ? 'Perlu Pembahasan' : accuracy < 80 ? 'Cukup Baik' : 'Dikuasai';

      return [
        qNum,
        key,
        correctCount,
        accuracy,
        ...allowedLetters.map((l) => counts[l] || 0),
        (counts.BLANK || 0) + (counts.MULTIPLE || 0),
        evalText,
      ];
    }),
  ];

  const wsItems = XLSX.utils.aoa_to_sheet(itemRows);
  wsItems['!cols'] = [
    { wch: 10 },
    { wch: 8 },
    { wch: 14 },
    { wch: 16 },
    ...allowedLetters.map(() => ({ wch: 9 })),
    { wch: 14 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsItems, 'Analisis Butir Soal');

  XLSX.writeFile(wb, `rekap-nilai-${getSafeFilename(exam.title)}.xlsx`);
}
