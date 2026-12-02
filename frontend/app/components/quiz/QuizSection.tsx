'use client';

import { useCallback, useId, useState } from 'react';
import McqQuestionCard from './McqQuestionCard';
import { QuizData, QuizQuestion } from './types';
import '../../styles/quiz.css';

interface QuizSectionProps {
  quiz: QuizData;
}

export default function QuizSection({ quiz }: QuizSectionProps) {
  const quizId = useId();
  const [results, setResults] = useState<Record<number, boolean>>({});

  const handleAnswered = useCallback((index: number, isCorrect: boolean) => {
    setResults((prev) => {
      if (index in prev) return prev;
      return { ...prev, [index]: isCorrect };
    });
  }, []);

  const totalQuestions = quiz.questions.length;
  const totalScore = Object.values(results).filter(Boolean).length;

  function renderQuestion(question: QuizQuestion, index: number) {
    const qType = (question.type ?? 'MCQ').toUpperCase();

    switch (qType) {
      case 'MCQ':
        return (
          <McqQuestionCard
            key={index}
            quizId={quizId}
            index={index}
            question={question}
            onAnswered={handleAnswered}
          />
        );
      default:
        return (
          <div key={index} className="quiz-card quiz-card--unsupported">
            Unsupported question type: {question.type}
          </div>
        );
    }
  }

  return (
    <section className="quiz-section" aria-label="Quiz">
      <header className="quiz-section__header">
        <span className="quiz-section__title">Quiz</span>
        <span
          className="quiz-section__score"
          aria-label={`Score ${totalScore} out of ${totalQuestions}`}
        >
          {totalScore}/{totalQuestions}
        </span>
      </header>

      <div className="quiz-section__list">
        {quiz.questions.map((q, idx) => renderQuestion(q, idx))}
      </div>
    </section>
  );
}
