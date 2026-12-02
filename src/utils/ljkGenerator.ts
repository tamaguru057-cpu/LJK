import type { Exam, OptionLetter } from '../types.ts';

export function renderBlankLjkCanvas(exam: Exam): HTMLCanvasElement {
  const width = 1000;
  const rowsPerCol = Math.ceil(exam.questionCount / 2);
  const rowHeight = 42;
  const headerHeight = 330;
  const footerHeight = 90;
  const height = Math.max(1200, headerHeight + rowsPerCol * rowHeight + footerHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // White paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Corner fiducial alignment markers
  ctx.fillStyle = '#0F172A';
  const markerW = 48;
  const markerH = 26;
  const pad = 42;
  ctx.fillRect(pad, pad, markerW, markerH);
  ctx.fillRect(width - pad - markerW, pad, markerW, markerH);
  ctx.fillRect(pad, height - pad - markerH, markerW, markerH);
  ctx.fillRect(width - pad - markerW, height - pad - markerH, markerW, markerH);

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('LEMBAR JAWABAN KOMPUTER (LJK)', width / 2, 95);

  ctx.font = 'bold 18px "DM Sans", Arial, sans-serif';
  ctx.fillText(exam.schoolName.toUpperCase(), width / 2, 128);

  ctx.font = '15px "DM Sans", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(
    `${exam.title} · Tahun Ajaran ${exam.academicYear}`,
    width / 2,
    154,
  );

  // Student info box
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(70, 178, width - 140, 96);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '16px "DM Sans", Arial, sans-serif';
  ctx.fillText('Nama Siswa :', 92, 214);
  ctx.fillText('Kelas :', 92, 254);
  ctx.fillText('NIS / No. Peserta :', 540, 214);
  ctx.fillText('Mata Pelajaran :', 540, 254);

  // Underlines
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(205, 218);
  ctx.lineTo(510, 218);
  ctx.moveTo(158, 258);
  ctx.lineTo(510, 258);
  ctx.moveTo(690, 218);
  ctx.lineTo(908, 218);
  ctx.moveTo(670, 258);
  ctx.lineTo(908, 258);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = '15px "DM Sans", Arial, sans-serif';
  ctx.fillText(exam.className, 166, 253);
  ctx.fillText(exam.subject, 678, 253);

  // Instruction line
  ctx.fillStyle = '#475569';
  ctx.font = '13px "DM Sans", Arial, sans-serif';
  ctx.fillText(
    'PETUNJUK: Hitamkan penuh satu bulatan jawaban dengan pensil 2B atau pulpen hitam.',
    70,
    302,
  );

  // Two-column bubble grid
  const letters: OptionLetter[] = (['A', 'B', 'C', 'D', 'E'] as OptionLetter[]).slice(
    0,
    exam.optionCount,
  );
  const colStarts = [100, 540];
  const bubbleSpacing = exam.optionCount === 5 ? 58 : 68;
  const startY = 358;

  for (let col = 0; col < 2; col++) {
    const startIdx = col * rowsPerCol;
    if (startIdx >= exam.questionCount) break;
    const baseX = colStarts[col];

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    letters.forEach((letter, lIdx) => {
      ctx.fillText(letter, baseX + 74 + lIdx * bubbleSpacing, startY - 26);
    });

    for (let r = 0; r < rowsPerCol; r++) {
      const qIdx = startIdx + r;
      if (qIdx >= exam.questionCount) break;
      const y = startY + r * rowHeight;

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(qIdx + 1).padStart(2, '0'), baseX + 26, y + 6);

      letters.forEach((letter, lIdx) => {
        const cx = baseX + 74 + lIdx * bubbleSpacing;
        const cy = y;
        const radius = 14;

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#334155';
        ctx.font = '13px "DM Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(letter, cx, cy + 4.5);
      });
    }
  }

  return canvas;
}

export function downloadBlankLjkPng(exam: Exam): void {
  const canvas = renderBlankLjkCanvas(exam);
  const link = document.createElement('a');
  const safeName = exam.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.download = `template-ljk-${safeName}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
