'use client';

import { useMemo, useState } from 'react';
import { McqQuestion, QuestionCardProps, resolveMcqAnswer } from './types';

export default function McqQuestionCard({
  quizId,
  index,
  question,
  onAnswered,
}: QuestionCardProps<McqQuestion>) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const { correctIndex, explanation } = useMemo(
    () => resolveMcqAnswer(question.options, question.answer),
    [question.options, question.answer]
  );

  const hasAnswered = selectedIndex !== null;
  const isUserCorrect = hasAnswered && selectedIndex === correctIndex;

  function handleSelect(optIdx: number) {
    if (hasAnswered) return;
    setSelectedIndex(optIdx);
    onAnswered(index, optIdx === correctIndex);
  }

  return (
    <fieldset className="quiz-card" disabled={hasAnswered}>
      <legend className="quiz-card__question">
        <span className="quiz-card__num">{index + 1}.</span> {question.question}
      </legend>

      <div className="quiz-options">
        {question.options.map((option, optIdx) => {
          const letter = String.fromCharCode(65 + optIdx);
          const isSelected = selectedIndex === optIdx;
          const isRightSelected = isSelected && optIdx === correctIndex;
          const isWrongSelected = isSelected && optIdx !== correctIndex;

          const optionClass = [
            'quiz-option',
            isRightSelected && 'quiz-option--correct',
            isWrongSelected && 'quiz-option--wrong',
            hasAnswered && !isSelected && 'quiz-option--dimmed',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <label key={optIdx} className={optionClass}>
              <input
                type="radio"
                className="quiz-option__radio"
                name={`${quizId}-q-${index}`}
                value={optIdx}
                checked={isSelected}
                onChange={() => handleSelect(optIdx)}
                disabled={hasAnswered}
              />
              <span className="quiz-option__letter">{letter}.</span>
              <span className="quiz-option__text">{option}</span>
            </label>
          );
        })}
      </div>

      {hasAnswered && explanation && (
        <p
          className={`quiz-feedback ${
            isUserCorrect ? 'quiz-feedback--correct' : 'quiz-feedback--wrong'
          }`}
        >
          {isUserCorrect ? 'Correct — ' : 'Incorrect — '}
          {explanation}
        </p>
      )}
    </fieldset>
  );
}
