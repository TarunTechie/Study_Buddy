export type QuestionType = 'MCQ' | (string & {});

export interface McqQuestion {
  type?: 'MCQ';
  question: string;
  options: string[];
  answer: string;
}

/**
 * Extend this union as new question types are introduced (e.g. TrueFalseQuestion, ShortAnswerQuestion).
 */
export type QuizQuestion = McqQuestion;

export interface QuizData {
  questions: QuizQuestion[];
}

export interface QuestionCardProps<T extends QuizQuestion = QuizQuestion> {
  quizId: string;
  index: number;
  question: T;
  onAnswered: (index: number, isCorrect: boolean) => void;
}

/**
 * Parses the `content` field from a `TEST` WebSocket message.
 * Supports both a JSON-encoded string and an already-parsed object.
 */
export function parseQuizContent(raw: unknown): QuizData | null {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as QuizData).questions)
    ) {
      return parsed as QuizData;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves the 0-based index of the correct option for an MCQ question.
 * Handles letter-prefixed answers like `"C. Ampere (explanation...)"` as well as
 * exact or prefix text matches against `options`.
 */
export function resolveMcqAnswer(
  options: string[],
  answer: string
): { correctIndex: number; explanation: string } {
  const trimmed = (answer ?? '').trim();

  // Match leading option letter such as "A.", "B)", "C:"
  const letterMatch = /^([A-Za-z])\s*[.):]\s*/.exec(trimmed);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) {
      return { correctIndex: idx, explanation: trimmed };
    }
  }

  // Fallback: exact match (case-insensitive)
  const lower = trimmed.toLowerCase();
  const exactIdx = options.findIndex((opt) => opt.trim().toLowerCase() === lower);
  if (exactIdx !== -1) {
    return { correctIndex: exactIdx, explanation: trimmed };
  }

  // Fallback: answer starts with an option string
  const prefixIdx = options.findIndex((opt) =>
    lower.startsWith(opt.trim().toLowerCase())
  );
  return { correctIndex: prefixIdx, explanation: trimmed };
}
