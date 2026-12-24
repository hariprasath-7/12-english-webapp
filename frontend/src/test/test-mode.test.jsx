import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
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

const SESSION = {
  id: 't1',
  title: 'Unit 1 — Practice Test',
  scope: 'chapter',
  chapter_id: 'c1',
  chapter_title: 'The Joy of Learning',
  status: 'in_progress',
  question_count: 3,
  objective_score: null,
  max_objective_marks: null,
  started_at: '2026-12-24T10:00:00Z',
  submitted_at: null,
  questions: [
    {
      response_id: 'r1',
      question_id: 'q-mcq',
      order_index: 0,
      question_type: 'mcq',
      prompt: 'What does Meena love to do?',
      prompt_ta: null,
      marks: 1,
      difficulty: 'easy',
      options: OPTIONS.map(({ is_correct: _c, explanation_en: _e, explanation_ta: _t, ...safe }) => safe),
      selected_option_id: null,
      selected_option_label: null,
      answer_text: null,
      answered: false,
    },
    {
      response_id: 'r2',
      question_id: 'q-fill',
      order_index: 1,
      question_type: 'fill_blank',
      prompt: 'Meena studies with her ______.',
      prompt_ta: null,
      marks: 1,
      difficulty: 'easy',
      options: [],
      selected_option_id: null,
      selected_option_label: null,
      answer_text: null,
      answered: false,
    },
    {
      response_id: 'r3',
      question_id: 'q-written',
      order_index: 2,
      question_type: 'written',
      prompt: 'How does reading help Meena?',
      prompt_ta: null,
      marks: 2,
      difficulty: 'medium',
      options: [],
      selected_option_id: null,
      selected_option_label: null,
      answer_text: null,
      answered: false,
    },
  ],
};

function buildResult(selfAssessment = null) {
  return {
    id: 't1',
    title: 'Unit 1 — Practice Test',
    scope: 'chapter',
    chapter_id: 'c1',
    chapter_title: 'The Joy of Learning',
    status: 'submitted',
    question_count: 3,
    objective_score: 2,
    max_objective_marks: 2,
    objective_percentage: 100,
    started_at: '2026-12-24T10:00:00Z',
    submitted_at: '2026-12-24T10:12:00Z',
    questions: [
      {
        response_id: 'r1',
        question_id: 'q-mcq',
        order_index: 0,
        question_type: 'mcq',
        prompt: 'What does Meena love to do?',
        prompt_ta: null,
        marks: 1,
        difficulty: 'easy',
        options: OPTIONS,
        selected_option_id: 'opt-b',
        selected_option_label: 'B',
        correct_option_id: 'opt-b',
        correct_option_label: 'B',
        answer_text: null,
        is_correct: true,
        marks_awarded: 1,
        self_assessment: null,
        explanation_en: 'The story says Meena loves to read books.',
        explanation_ta: 'கதையில் மீனா புத்தகங்களை விரும்பி படிக்கிறாள்.',
        model_answer_en: null,
        model_answer_ta: null,
        keywords: [],
        expected_points: [],
        accepted_answers: [],
        source_page: 2,
        source_reference: 'Textbook page 2',
      },
      {
        response_id: 'r2',
        question_id: 'q-fill',
        order_index: 1,
        question_type: 'fill_blank',
        prompt: 'Meena studies with her ______.',
        prompt_ta: null,
        marks: 1,
        difficulty: 'easy',
        options: [],
        selected_option_id: null,
        selected_option_label: null,
        correct_option_id: null,
        correct_option_label: null,
        answer_text: 'mother',
        is_correct: true,
        marks_awarded: 1,
        self_assessment: null,
        explanation_en: 'The story says Meena studies with her mother.',
        explanation_ta: 'மீனா தன் அம்மாவுடன் படிக்கிறாள்.',
        model_answer_en: 'mother',
        model_answer_ta: null,
        keywords: [],
        expected_points: [],
        accepted_answers: ['mother', 'mom'],
        source_page: 2,
        source_reference: 'Textbook page 2',
      },
      {
        response_id: 'r3',
        question_id: 'q-written',
        order_index: 2,
        question_type: 'written',
        prompt: 'How does reading help Meena?',
        prompt_ta: null,
        marks: 2,
        difficulty: 'medium',
        options: [],
        selected_option_id: null,
        selected_option_label: null,
        correct_option_id: null,
        correct_option_label: null,
        answer_text: 'Reading helps her learn.',
        is_correct: null,
        marks_awarded: null,
        self_assessment: selfAssessment,
        explanation_en: 'Reading helps her understand the world better.',
        explanation_ta: 'படிப்பு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
        model_answer_en: 'Reading helps Meena understand the world better and learn new words.',
        model_answer_ta: 'படிப்பது மீனாவுக்கு உலகைப் புரிந்துகொள்ள உதவுகிறது.',
        keywords: ['reading', 'understand'],
        expected_points: ['Helps her understand the world', 'Teaches new words'],
        accepted_answers: [],
        source_page: 3,
        source_reference: 'Textbook page 3',
      },
    ],
    summary: {
      correct_count: 2,
      incorrect_count: 0,
      unanswered_count: 0,
      mcq_correct: 1,
      mcq_total: 1,
      fill_blank_correct: 1,
      fill_blank_total: 1,
      written_total: 1,
      written_got_it: selfAssessment === 'got_it' ? 1 : 0,
      written_need_practice: selfAssessment === 'need_practice' ? 1 : 0,
      written_not_assessed: selfAssessment ? 0 : 1,
    },
  };
}

function savedHandler({ body }) {
  return {
    response_id: 'r1',
    selected_option_id: body.selected_option_id || null,
    selected_option_label: body.selected_option_id === 'opt-b' ? 'B' : null,
    answer_text: body.answer_text || null,
    answered: Boolean(body.selected_option_id || (body.answer_text || '').trim()),
  };
}

describe('Test Mode', () => {
  it('answers, navigates, submits and shows results without leaking answers early', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/tests/t1',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/tests/t1', response: SESSION },
        { method: 'PUT', path: /^\/api\/v1\/tests\/t1\/responses\/r\d$/, response: savedHandler },
        { method: 'POST', path: '/api/v1/tests/t1/submit', response: buildResult() },
        { method: 'GET', path: '/api/v1/tests/t1/result', response: buildResult() },
      ],
    });

    expect(await screen.findByText('What does Meena love to do?')).toBeInTheDocument();
    // Answer keys and explanations are not shown before submission.
    expect(screen.queryByText(/correct\. the story says she loves to read books/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/model answer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/accepted answer/i)).not.toBeInTheDocument();

    // Select an option -> saved through the API and answered count updates.
    await user.click(screen.getByRole('radio', { name: /read books/i }));
    await waitFor(() => expect(callsTo(fetchMock, 'PUT', '/api/v1/tests/t1/responses/r1')).toHaveLength(1));
    expect((await screen.findAllByText(/1 answered/)).length).toBeGreaterThan(0);

    // Opening submit shows unanswered warning.
    await user.click(screen.getAllByRole('button', { name: /submit test/i })[0]);
    let dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        (content, element) =>
          element?.tagName === 'P' && /you have answered 1 of 3 questions/i.test(element.textContent),
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/2 questions will be left unanswered/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/written answers are not given automatic marks/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /keep working/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Navigate to the fill-in-the-blank question and answer it.
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText(/meena studies with her/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/type the missing word or phrase/i), 'mother');

    // Navigate to the written question and type an answer.
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText('How does reading help Meena?')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/write your answer/i), 'Reading helps her learn.');

    // Skip/previous navigation works: go back to question 1 and forward again.
    await user.click(screen.getByRole('button', { name: /^previous$/i }));
    expect(await screen.findByText(/meena studies with her/i)).toBeInTheDocument();
    // Question 3 is the last question, so the footer shows Submit instead of Next.
    await user.click(screen.getByRole('button', { name: /^next$/i }));
    expect(await screen.findByText('How does reading help Meena?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^next$/i })).not.toBeInTheDocument();

    // Submit: flush unsaved answers then submit, then land on the result page.
    await user.click(screen.getAllByRole('button', { name: /submit test/i })[0]);
    dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /submit test/i }));

    expect(await screen.findByText('Test results')).toBeInTheDocument();
    expect(await screen.findByText(/you scored 2 out of 2 marks/i)).toBeInTheDocument();
    expect(screen.getByText(/written self-assessment · separate from score/i)).toBeInTheDocument();

    expect(callsTo(fetchMock, 'POST', '/api/v1/tests/t1/submit')).toHaveLength(1);
    // Every answer was persisted before submitting.
    const r2Puts = callsTo(fetchMock, 'PUT', '/api/v1/tests/t1/responses/r2');
    const r3Puts = callsTo(fetchMock, 'PUT', '/api/v1/tests/t1/responses/r3');
    expect(r2Puts.at(-1)[1].body).toContain('mother');
    expect(r3Puts.at(-1)[1].body).toContain('Reading helps her learn.');
  });

  it('shows the already-submitted notice for submitted sessions', async () => {
    renderApp({
      route: '/tests/t1',
      token: 'student-token',
      routes: [
        {
          method: 'GET',
          path: '/api/v1/tests/t1',
          response: { ...SESSION, status: 'submitted', objective_score: 2, max_objective_marks: 2 },
        },
      ],
    });
    expect(await screen.findByText(/this test is already submitted/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view results/i })).toBeInTheDocument();
  });
});

describe('Test results page', () => {
  it('shows objective score, every option explanation, model answers and saves written self-assessment', async () => {
    const user = userEvent.setup();
    let currentResult = buildResult();
    const { fetchMock } = renderApp({
      route: '/tests/t1/result',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/tests/t1/result', response: () => currentResult },
        {
          method: 'PUT',
          path: /^\/api\/v1\/tests\/t1\/responses\/r3\/self-assessment$/,
          response: ({ body }) => {
            currentResult = buildResult(body.self_assessment);
            return { response_id: 'r3', self_assessment: body.self_assessment, progress_status: 'learned' };
          },
        },
      ],
    });

    expect(await screen.findByRole('heading', { name: /unit 1/i })).toBeInTheDocument();
    expect(screen.getByText('Test results')).toBeInTheDocument();
    expect(screen.getByText(/you scored 2 out of 2 marks/i)).toBeInTheDocument();
    expect(screen.getByText(/written self-assessment · separate from score/i)).toBeInTheDocument();

    // All four MCQ options with per-option English & Tamil explanations.
    expect(screen.getByText('Meena is not shown singing.')).toBeInTheDocument();
    expect(screen.getByText('மீனா பாடுவதாக இல்லை.')).toBeInTheDocument();
    expect(screen.getByText('Correct. The story says she loves to read books.')).toBeInTheDocument();
    expect(screen.getByText('Football is not mentioned.')).toBeInTheDocument();
    expect(screen.getByText('Cooking is not mentioned.')).toBeInTheDocument();
    expect(screen.getAllByText('Correct answer').length).toBeGreaterThan(0);

    // Fill in the blanks accepted answers and explanation.
    expect(screen.getAllByText('mother').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('mom', { selector: 'span' })).toBeInTheDocument();

    // Written model answer, keywords and expected points are shown, with self-assessment buttons.
    expect(
      screen.getByText(/reading helps meena understand the world better and learn new words/i),
    ).toBeInTheDocument();
    expect(screen.getByText('reading')).toBeInTheDocument();
    expect(screen.getByText('Helps her understand the world')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    await waitFor(() =>
      expect(callsTo(fetchMock, 'PUT', '/api/v1/tests/t1/responses/r3/self-assessment')).toHaveLength(1),
    );
    expect(JSON.parse(callsTo(fetchMock, 'PUT', '/api/v1/tests/t1/responses/r3/self-assessment')[0][1].body)).toEqual({
      self_assessment: 'got_it',
    });
    expect(await screen.findByText(/saved: got it/i)).toBeInTheDocument();
    // Objective score is unaffected by the written self-assessment.
    expect(screen.getByText(/you scored 2 out of 2 marks/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        (content, element) =>
          element?.tagName === 'SPAN' && element.textContent.replace(/\s+/g, ' ').trim() === 'Got it: 1',
      ),
    ).toBeInTheDocument();
  });

  it('asks the student to submit an in-progress test before viewing results', async () => {
    renderApp({
      route: '/tests/t9/result',
      token: 'student-token',
      routes: [
        {
          method: 'GET',
          path: '/api/v1/tests/t9/result',
          response: {
            __status: 409,
            body: { detail: 'Submit the test to view results', code: 'conflict', errors: [] },
          },
        },
      ],
    });
    expect(await screen.findByText(/this test has not been submitted yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open the test/i })).toBeInTheDocument();
  });
});
