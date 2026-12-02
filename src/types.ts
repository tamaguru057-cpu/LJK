export type OptionLetter = 'A' | 'B' | 'C' | 'D' | 'E';
export type DetectedOption = OptionLetter | 'BLANK' | 'MULTIPLE';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type SheetQuality = 'CLEAR' | 'SLIGHTLY_SKEWED' | 'BLURRY' | 'UNREADABLE';
export type AnswerStatus = 'CORRECT' | 'WRONG' | 'BLANK' | 'MULTIPLE';

export interface Exam {
  id: string;
  title: string;
  subject: string;
  className: string;
  schoolName: string;
  academicYear: string;
  questionCount: number;
  optionCount: 4 | 5;
  passingScore: number;
  answerKey: OptionLetter[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionResult {
  questionNumber: number;
  selectedOption: DetectedOption;
  correctOption: OptionLetter;
  status: AnswerStatus;
  confidence: ConfidenceLevel;
  note?: string;
}

export interface GradedResult {
  id: string;
  examId: string;
  studentName: string;
  studentId: string;
  className: string;
  sheetQuality: SheetQuality;
  summaryNote: string;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  multipleCount: number;
  totalQuestions: number;
  score: number;
  passed: boolean;
  questions: QuestionResult[];
  imagePreview?: string;
  scannedAt: string;
}

export type ActiveTab = 'overview' | 'scanner' | 'keys' | 'results';
