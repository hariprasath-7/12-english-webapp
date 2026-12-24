/**
 * Real-browser end-to-end verification against running backend + frontend servers.
 *
 *   backend:  uvicorn app.main:app --port 8000  (AUTH_DEV_MODE=true, AI_PROVIDER=fixture, ADMIN_EMAILS=admin@example.com)
 *   frontend: npm run dev -- --port 5173
 *   run:      npm run e2e:verify
 *
 * Uses a clearly labelled SYNTHETIC PDF fixture (never official textbook content).
 * Requires Microsoft Edge (channel "msedge") or set PW_CHANNEL=chrome.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
const FIXTURE =
  process.env.SYNTHETIC_PDF || path.resolve(__dirname, '../../backend/tests/fixtures/synthetic_fixture.pdf');
const SHOTS_DIR = path.resolve(__dirname, '../../docs/screenshots');
const CHANNEL = process.env.PW_CHANNEL || 'msedge';

fs.mkdirSync(SHOTS_DIR, { recursive: true });
if (!fs.existsSync(FIXTURE)) {
  console.error(`Synthetic fixture PDF not found at ${FIXTURE}`);
  process.exit(1);
}

const log = (message) => console.log(`[e2e] ${message}`);
const assert = (condition, message) => {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
};

const browser = await chromium.launch({ channel: CHANNEL, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
const page = await context.newPage();
page.setDefaultTimeout(25000);

const browserErrors = [];
page.on('pageerror', (error) => browserErrors.push(`pageerror: ${error.message}`));
page.on('console', (msg) => {
  if (msg.type() === 'error' && !msg.text().includes('favicon')) browserErrors.push(`console.error: ${msg.text()}`);
});

const shot = async (name) => page.screenshot({ path: path.join(SHOTS_DIR, name), fullPage: true });
const adminNav = (name) => page.locator('aside').getByRole('link', { name, exact: true });
const waitForCountAtMost = async (testId, max) => {
  await page.waitForFunction(
    ({ id, limit }) => document.querySelectorAll(`[data-testid="${id}"]`).length <= limit,
    { id: testId, limit: max },
    { timeout: 20000 },
  );
};

let step = 'start';
const run = async (name, fn) => {
  step = name;
  log(name);
  await fn();
};

try {
  // ------------------------------------------------------------------ Admin
  await run('Admin signs in with the local demo account', async () => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.getByRole('heading', { name: /welcome back/i }).waitFor();
    await page.getByRole('button', { name: /admin demo/i }).click();
    await page.getByRole('heading', { name: /content dashboard/i }).waitFor();
    await page.getByText(/content dashboard/i).waitFor();
  });

  await run('Admin uploads a synthetic PDF and processing extracts chapters', async () => {
    await adminNav('Textbooks').click();
    await page.getByRole('heading', { name: 'Textbooks', exact: true }).waitFor();
    await page.getByLabel(/textbook title/i).fill('Synthetic Fixture Textbook (NOT official)');
    await page.getByLabel(/edition/i).fill('Synthetic Test Edition');
    await page.getByLabel(/pdf file/i).setInputFiles(FIXTURE);
    await page.getByRole('button', { name: /upload & start processing/i }).click();
    await page.getByText(/uploaded\. processing has started/i).waitFor();

    const card = page.getByTestId('textbook-card').filter({ hasText: 'Synthetic Fixture Textbook (NOT official)' });
    await card.waitFor();
    await card.getByText('Processed', { exact: true }).waitFor({ timeout: 25000 });
    await card.getByText('2 chapters').waitFor();
    await shot('01-admin-textbooks.png');
  });

  await run('Admin opens Unit 1 and generates AI question drafts', async () => {
    const card = page.getByTestId('textbook-card').filter({ hasText: 'Synthetic Fixture Textbook (NOT official)' });
    await card.getByRole('link', { name: /view chapters/i }).click();
    await page.getByRole('heading', { name: 'Chapters', exact: true }).waitFor();

    const chapterCard = page.getByTestId('chapter-card').filter({ hasText: /JOY OF LEARNING/i });
    await chapterCard.waitFor();
    await chapterCard.getByRole('link', { name: /open chapter/i }).click();
    await page.getByRole('heading', { name: /JOY OF LEARNING/i }).waitFor();
    await page.getByRole('heading', { name: /reading sections/i }).waitFor();
    await page
      .getByText(/The story is about a girl named Meena/i)
      .first()
      .waitFor();

    await page.locator('#gen-mcq').fill('2');
    await page.locator('#gen-fill').fill('1');
    await page.locator('#gen-written').fill('1');
    await page.getByRole('button', { name: /generate 4 drafts/i }).click();
    await page.getByText(/generation job/i).waitFor();

    await adminNav('Processing jobs').click();
    await page.getByText(/created 4 draft question/i).waitFor({ timeout: 25000 });
  });

  await run('Admin reviews the AI drafts (and sees extracted drafts need fixing)', async () => {
    await adminNav('Review queue').click();
    await page.getByRole('heading', { name: 'Review queue', exact: true }).waitFor();

    const aiCards = page.getByTestId('review-card').filter({ hasText: 'AI generated — needs review' });
    await aiCards.first().waitFor();
    const incomplete = page
      .getByTestId('review-card')
      .filter({ hasText: 'From textbook PDF' })
      .filter({ hasText: /Fix \d+ issue/i });
    await incomplete.first().waitFor();
    assert(
      (await incomplete.first().getByTestId('approve-question').isDisabled()) === true,
      'Incomplete extracted MCQ must not be approvable',
    );
    await shot('02-admin-review.png');

    let totalBefore = await page.getByTestId('review-card').count();
    while ((await aiCards.count()) > 0) {
      await aiCards.first().getByTestId('approve-question').click();
      await waitForCountAtMost('review-card', totalBefore - 1);
      totalBefore = await page.getByTestId('review-card').count();
    }
    assert((await aiCards.count()) === 0, 'All AI drafts should be approved');
    log(`Approved 4 AI drafts; ${totalBefore} incomplete extracted drafts remain pending review`);
  });

  await run('Admin publishes the chapter and its approved questions', async () => {
    await adminNav('Publishing').click();
    await page.getByRole('heading', { name: 'Publishing', exact: true }).waitFor();

    const chapterCard = page.getByTestId('publish-chapter-card').filter({ hasText: /JOY OF LEARNING/i });
    await chapterCard.waitFor();
    await chapterCard.getByTestId('publish-chapter-button').click();
    await chapterCard.getByText('Published', { exact: true }).waitFor();

    const approvedCount = await page.getByTestId('approved-question-card').count();
    assert(approvedCount === 4, `Expected 4 approved questions, found ${approvedCount}`);
    for (let i = 0; i < approvedCount; i += 1) {
      await page.getByTestId('approved-question-card').first().getByTestId('publish-question-button').click();
      await waitForCountAtMost('approved-question-card', approvedCount - i - 1);
    }
    await page.waitForFunction(
      (expected) => document.querySelectorAll('[data-testid="published-question-card"]').length >= expected,
      approvedCount,
      { timeout: 20000 },
    );
    const publishedCount = await page.getByTestId('published-question-card').count();
    assert(publishedCount === 4, `Expected 4 published questions, found ${publishedCount}`);
    await shot('03-admin-publishing.png');

    await page
      .getByRole('button', { name: /sign out/i })
      .first()
      .click();
    await page.getByRole('heading', { name: /welcome back/i }).waitFor();
  });

  // ------------------------------------------------------------------ Student
  await run('Student signs in and sees only the published lesson', async () => {
    await page.getByRole('button', { name: /student demo/i }).click();
    await page.getByText(/learn a little english today/i).waitFor();
    await page.getByText('Unit 1: THE JOY OF LEARNING').first().waitFor();
    assert((await page.getByText(/KINDNESS MATTERS/i).count()) === 0, 'Draft Unit 2 must not be visible');
    await page
      .getByRole('link', { name: /start learning/i })
      .first()
      .click();
    await page
      .getByRole('heading', { name: /JOY OF LEARNING/i })
      .first()
      .waitFor();
    await page
      .getByText(/named Meena who loves to read books/i)
      .first()
      .waitFor();
    await shot('04-student-lesson.png');
  });

  await run('Student uses Study Mode: MCQ explanations, fill in the blanks, written self-check', async () => {
    await page.getByRole('link', { name: /start study mode/i }).click();
    await page.getByText(/Question 1 of 4/i).waitFor();

    let sawMcq = false;
    for (let n = 1; n <= 4; n += 1) {
      if ((await page.getByRole('radio').count()) > 0) {
        // MCQ: answer correctly, then inspect all option explanations.
        await page
          .getByRole('radio', { name: /THE JOY OF LEARNING/i })
          .first()
          .click();
        await page.getByText(/Correct! You picked the right answer/i).waitFor();
        await page.getByText('Simple English').first().waitFor();
        await page.getByText('தமிழில் விளக்கம்').first().waitFor();
        await page.getByText(/why each option is right or wrong/i).waitFor();
        await page
          .getByText(/A different chapter/i)
          .first()
          .waitFor();
        if (!sawMcq) {
          sawMcq = true;
          await shot('05-study-mcq.png');
        }
      } else if ((await page.getByLabel(/type the missing word or phrase/i).count()) > 0) {
        // Fill in the blanks
        await page.getByLabel(/type the missing word or phrase/i).fill('THE JOY OF LEARNING');
        await page.getByRole('button', { name: /check answer/i }).click();
        await page.getByText(/Correct! You got it/i).waitFor();
        await page.getByText(/Expected answer/i).waitFor();
      } else {
        // Written: reveal the model answer and self-assess.
        await page.getByLabel(/write your answer/i).fill('The unit is titled The Joy of Learning.');
        await page.getByRole('button', { name: /show model answer/i }).click();
        await page
          .getByText(/This unit is titled 'THE JOY OF LEARNING'/i)
          .first()
          .waitFor();
        await page.getByText(/Important keywords/i).waitFor();
        await page.getByText(/Expected answer points/i).waitFor();
        await page.getByRole('button', { name: /^got it$/i }).click();
        await page.getByText(/this question is now marked as learned/i).waitFor();
        await shot('06-study-written.png');
      }
      if (n < 4) {
        await page.getByRole('button', { name: /next question/i }).click();
        await page.getByText(new RegExp(`Question ${n + 1} of 4`)).waitFor();
      }
    }

    await page.getByRole('link', { name: /finish for now/i }).click();
    await page
      .getByRole('heading', { name: /JOY OF LEARNING/i })
      .first()
      .waitFor();
  });

  await run('Student takes a test, submits and reviews results', async () => {
    await page.getByRole('button', { name: /start test/i }).click();
    await page.getByText(/Question 1 of 4/i).waitFor();

    for (let n = 1; n <= 4; n += 1) {
      if ((await page.getByRole('radio').count()) > 0) {
        await page
          .getByRole('radio', { name: /THE JOY OF LEARNING/i })
          .first()
          .click();
      } else if ((await page.getByLabel(/type the missing word/i).count()) > 0) {
        await page.getByLabel(/type the missing word/i).fill('THE JOY OF LEARNING');
      } else {
        await page.getByLabel(/write your answer/i).fill('This unit is titled The Joy of Learning.');
      }
      if (n < 4) {
        await page.getByRole('button', { name: /^next$/i }).click();
        await page.getByText(new RegExp(`Question ${n + 1} of 4`)).waitFor();
      }
    }
    await page
      .getByText(/4 answered/)
      .first()
      .waitFor();
    await shot('07-test-mode.png');

    await page
      .getByRole('button', { name: /submit test/i })
      .first()
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText(/You have answered 4 of 4 questions/i).waitFor();
    await dialog.getByRole('button', { name: /submit test/i }).click();

    await page.getByText('Test results').waitFor();
    // Objective marks: 2 MCQs (1 mark each) + 1 fill in the blanks (1 mark) = 3. Written is never auto-scored.
    await page.getByText(/You scored 3 out of 3 marks/i).waitFor();
    await page.getByText(/Written self-assessment · separate from score/i).waitFor();
    await page
      .getByText(/Correct answer/i)
      .first()
      .waitFor();
    await page
      .getByText(/Why this is the answer|Correct\. This practice set is for/i)
      .first()
      .waitFor();
    await page
      .getByText(/This unit is titled 'THE JOY OF LEARNING'/i)
      .first()
      .waitFor();

    await page.getByRole('button', { name: /^got it$/i }).click();
    await page.getByText(/Saved: Got it/i).waitFor();
    await shot('08-test-result.png');
  });

  await run('Student progress reflects study, tests and separate written self-check', async () => {
    await page.getByRole('link', { name: /see my progress/i }).click();
    await page.getByRole('heading', { name: /look how far you’ve come/i }).waitFor();
    await page.getByText('100%').first().waitFor();
    await page.getByText(/Written answers — your self-check/i).waitFor();
    await page
      .getByText(/Test completed/i)
      .first()
      .waitFor();
    await page
      .getByText(/Practice Test/i)
      .first()
      .waitFor();
    await page
      .getByText(/written self-check/i)
      .first()
      .waitFor();
    await shot('09-progress.png');

    // Mobile layout check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${FRONTEND_URL}/`);
    await page.getByText(/learn a little english today/i).waitFor();
    await page.getByRole('navigation', { name: /mobile navigation/i }).waitFor();
    await shot('10-mobile-dashboard.png');
    await page.setViewportSize({ width: 1440, height: 950 });
  });

  await run('Student updates display name on the profile page', async () => {
    await page.goto(`${FRONTEND_URL}/profile`);
    await page.getByRole('heading', { name: 'Your account', exact: true }).waitFor();
    await page.getByLabel(/your name/i).fill('Kavya R');
    await page.getByRole('button', { name: /save name/i }).click();
    await page.getByText(/your name has been updated/i).waitFor();
    await page.getByText('Kavya R').first().waitFor();
  });

  if (browserErrors.length > 0) {
    throw new Error(`Browser reported errors:\n${browserErrors.join('\n')}`);
  }
  log('ALL BROWSER E2E STEPS PASSED');
} catch (error) {
  console.error(`\n[e2e] FAILED at step: ${step}`);
  console.error(error.stack || error.message);
  try {
    await page.screenshot({ path: path.join(SHOTS_DIR, 'e2e-failure.png'), fullPage: true });
  } catch {
    // ignore screenshot errors
  }
  if (browserErrors.length > 0) console.error(`Browser errors:\n${browserErrors.join('\n')}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
