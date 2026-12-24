import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE, callsTo } from './utils';

const OPTIONS = [
  {
    id: 'opt-a',
    option_label: 'A',
    text_en: 'Sing songs',
    text_ta: null,
    explanation_en: 'Meena is not shown singing.',
    explanation_ta: 'மீனா பாடுவதாக இல்லை.',
    is_correct: false,
  },
  {
    id: 'opt-b',
    option_label: 'B',
    text_en: 'Read books',
    text_ta: null,
    explanation_en: 'Correct. The story says she loves to read books.',
    explanation_ta: 'சரி. அவள் புத்தகங்களை விரும்பி படிக்கிறாள்.',
    is_correct: true,
  },
  {
    id: 'opt-c',
    option_label: 'C',
    text_en: 'Play football',
    text_ta: null,
    explanation_en: 'Football is not mentioned.',
    explanation_ta: 'கால்பந்து கதையில் இல்லை.',
    is_correct: false,
  },
  {
    id: 'opt-d',
    option_label: 'D',
    text_en: 'Cook food',
    text_ta: null,
    explanation_en: 'Cooking is not mentioned.',
    explanation_ta: 'சமையல் கதையில் இல்லை.',
    is_correct: false,
  },
];

const STUDY_QUESTIONS = [
  {
    id: 'q-mcq',
    chapter_id: 'c1',
    question_type: 'mcq',
    prompt: 'What does Meena love to do?',
    prompt_ta: 'மீனா எதை விரும்புகிறாள்?',
    marks: 1,
    difficulty: 'easy',
    is_important: true,
    explanation_en: 'The story says Meena loves to read books.',
    explanation_ta: 'கதையில் மீனா புத்தகங்களை விரும்பி படிக்கிறாள்.',
    model_answer_en: null,
    model_answer_ta: null,
    keywords: [],
    expected_points: [],
    accepted_answers: [],
    source_page: 2,
    source_reference: 'Textbook page 2',
    provenance: 'textbook',
    options: OPTIONS,
    progress_status: null,
  },
  {
    id: 'q-fill',
    chapter_id: 'c1',
    question_type: 'fill_blank',
    prompt: 'Meena studies every evening with her ________.',
    prompt_ta: null,
    marks: 1,
    difficulty: 'easy',
    is_important: false,
    explanation_en: 'The story says Meena studies with her mother.',
    explanation_ta: 'மீனா தன் அம்மாவுடன் படிக்கிறாள்.',
    model_answer_en: 'mother',
    model_answer_ta: null,
    keywords: [],
    expected_points: [],
    accepted_answers: ['mother', 'mom'],
    source_page: 2,
    source_reference: 'Textbook page 2',
    provenance: 'admin_created',
    options: [],
    progress_status: null,
  },
  {
    id: 'q-written',
    chapter_id: 'c1',
    question_type: 'written',
    prompt: 'How does reading help Meena?',
    prompt_ta: null,
    marks: 2,
    difficulty: 'medium',
    is_important: false,
    explanation_en: 'Reading helps her understand the world better.',
    explanation_ta: 'படிப்பு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
    model_answer_en: 'Reading helps Meena understand the world better and learn new words.',
    model_answer_ta: 'படிப்பது மீனாவுக்கு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
    keywords: ['reading', 'understand'],
    expected_points: ['Helps her understand the world', 'Teaches new words'],
    accepted_answers: [],
    source_page: 3,
    source_reference: 'Textbook page 3',
    provenance: 'admin_created',
    options: [],
    progress_status: null,
  },
];

function mcqResult(body) {
  const correct = body.option_id === 'opt-b';
  return {
    question_id: 'q-mcq',
    is_correct: correct,
    selected_option_id: body.option_id,
    correct_option_id: 'opt-b',
    correct_option_label: 'B',
    options: OPTIONS,
    explanation_en: 'The story says Meena loves to read books.',
    explanation_ta: 'கதையில் மீனா புத்தகங்களை விரும்பி படிக்கிறாள்.',
    progress_status: correct ? 'learned' : 'needs_practice',
  };
}

describe('Study Mode', () => {
  it('teaches an MCQ, a fill-in-the-blank and a written question end to end', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/lessons/c1/study',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      progress: {
        ...{
          chapters_studied: 0,
          chapters_available: 1,
          questions_learned: 0,
          questions_needing_practice: 0,
          total_published_questions: 3,
          tests_completed: 0,
          tests_in_progress: 0,
          mcq_correct: 0,
          mcq_answered: 0,
          mcq_accuracy: null,
          fill_blank_correct: 0,
          fill_blank_answered: 0,
          fill_blank_accuracy: null,
          best_score: null,
          average_score: null,
          written_self_assessment: { got_it: 0, need_practice: 0 },
          chapter_progress: [],
          recent_activity: [],
          recent_tests: [],
        },
      },
      routes: [
        {
          method: 'GET',
          path: '/api/v1/lessons/c1',
          response: {
            id: 'c1',
            chapter_number: 1,
            title: 'The Joy of Learning',
            description: null,
            textbook_id: 't1',
            textbook_title: 'TN 12th English',
            edition: null,
            start_page: 1,
            end_page: 5,
            content: [],
            question_counts: { mcq: 1, fill_blank: 1, written: 1, total: 3 },
            progress: { learned: 0, needs_practice: 0, learning: 0, total: 0 },
          },
        },
        { method: 'GET', path: '/api/v1/study/c1/questions', response: STUDY_QUESTIONS },
        { method: 'POST', path: '/api/v1/study/questions/q-mcq/mcq-response', response: ({ body }) => mcqResult(body) },
        {
          method: 'POST',
          path: '/api/v1/study/questions/q-fill/fill-blank-response',
          response: ({ body }) => ({
            question_id: 'q-fill',
            is_correct: body.answer.trim().toLowerCase() === 'mother',
            submitted_answer: body.answer,
            expected_answers: ['mother', 'mom'],
            explanation_en: 'The story says Meena studies with her mother.',
            explanation_ta: 'மீனா தன் அம்மாவுடன் படிக்கிறாள்.',
            progress_status: body.answer.trim().toLowerCase() === 'mother' ? 'learned' : 'needs_practice',
          }),
        },
        {
          method: 'POST',
          path: '/api/v1/study/questions/q-written/written-response',
          response: ({ body }) => ({
            question_id: 'q-written',
            model_answer_en: 'Reading helps Meena understand the world better and learn new words.',
            model_answer_ta: 'படிப்பது மீனாவுக்கு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
            explanation_en: 'Reading helps her understand the world better.',
            explanation_ta: 'படிப்பு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
            keywords: ['reading', 'understand'],
            expected_points: ['Helps her understand the world', 'Teaches new words'],
            accepted_answers: [],
            recorded_result:
              body.self_assessment === 'got_it'
                ? 'got_it'
                : body.self_assessment === 'need_practice'
                  ? 'need_practice'
                  : 'revealed',
            progress_status:
              body.self_assessment === 'got_it'
                ? 'learned'
                : body.self_assessment === 'need_practice'
                  ? 'needs_practice'
                  : 'learning',
          }),
        },
      ],
    });

    // 1. MCQ is shown with both English and Tamil prompt. Nothing is recorded until the student answers.
    expect(await screen.findByText('What does Meena love to do?')).toBeInTheDocument();
    expect(screen.getByText('மீனா எதை விரும்புகிறாள்?')).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/study').length).toBe(0);

    // Wrong answer -> immediate feedback, correct answer revealed, all four option explanations in EN + TA.
    await user.click(screen.getByRole('radio', { name: /sing songs/i }));
    expect(await screen.findByText(/not quite\. the correct answer is option b/i)).toBeInTheDocument();
    expect(screen.getByText('Meena is not shown singing.')).toBeInTheDocument();
    expect(screen.getByText('மீனா பாடுவதாக இல்லை.')).toBeInTheDocument();
    expect(screen.getByText('Correct. The story says she loves to read books.')).toBeInTheDocument();
    expect(screen.getByText('சரி. அவள் புத்தகங்களை விரும்பி படிக்கிறாள்.')).toBeInTheDocument();
    expect(screen.getByText('Football is not mentioned.')).toBeInTheDocument();
    expect(screen.getByText('சமையல் கதையில் இல்லை.')).toBeInTheDocument();
    expect(screen.getByText(/added to “need more practice”/i)).toBeInTheDocument();

    // Try again and answer correctly.
    await user.click(screen.getByRole('button', { name: /try this question again/i }));
    await user.click(screen.getByRole('radio', { name: /read books/i }));
    expect(await screen.findByText(/correct! you picked the right answer/i)).toBeInTheDocument();
    expect(screen.getByText(/marked as learned/i)).toBeInTheDocument();

    // 2. Fill in the blanks.
    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(await screen.findByText(/meena studies every evening with her/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/type the missing word or phrase/i), 'mother');
    await user.click(screen.getByRole('button', { name: /check answer/i }));
    expect(await screen.findByText(/correct! you got it/i)).toBeInTheDocument();
    expect(screen.getAllByText('mother').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('mom', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('The story says Meena studies with her mother.')).toBeInTheDocument();
    expect(screen.getByText('மீனா தன் அம்மாவுடன் படிக்கிறாள்.')).toBeInTheDocument();

    // 3. Written question: write an answer, reveal the model answer, self-assess.
    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(await screen.findByText('How does reading help Meena?')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/write your answer/i), 'Reading helps her learn.');
    await user.click(screen.getByRole('button', { name: /show model answer/i }));
    expect(
      await screen.findByText(/reading helps meena understand the world better and learn new words/i),
    ).toBeInTheDocument();
    expect(screen.getByText('reading')).toBeInTheDocument();
    expect(screen.getByText('understand')).toBeInTheDocument();
    expect(screen.getByText('Helps her understand the world')).toBeInTheDocument();
    expect(screen.getByText('Teaches new words')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(await screen.findByText(/this question is now marked as learned/i)).toBeInTheDocument();

    const writtenCalls = callsTo(fetchMock, 'POST', '/api/v1/study/questions/q-written/written-response');
    expect(writtenCalls).toHaveLength(2);
    expect(JSON.parse(writtenCalls[0][1].body)).toEqual({ self_assessment: null });
    expect(JSON.parse(writtenCalls[1][1].body)).toEqual({ self_assessment: 'got_it' });
  });

  it('shows an empty state when a lesson has no published questions', async () => {
    renderApp({
      route: '/lessons/c1/study',
      token: 'student-token',
      routes: [
        {
          method: 'GET',
          path: '/api/v1/lessons/c1',
          response: {
            id: 'c1',
            chapter_number: 1,
            title: 'Reading only',
            description: null,
            textbook_id: 't1',
            textbook_title: 'TN 12th English',
            edition: null,
            start_page: 1,
            end_page: 5,
            content: [],
            question_counts: { mcq: 0, fill_blank: 0, written: 0, total: 0 },
            progress: { learned: 0, needs_practice: 0, learning: 0, total: 0 },
          },
        },
        { method: 'GET', path: '/api/v1/study/c1/questions', response: [] },
      ],
    });
    expect(await screen.findByText(/no practice questions yet/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('link', { name: /read the lesson/i })).toBeInTheDocument());
  });
});
