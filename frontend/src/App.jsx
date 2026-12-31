import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { BugDrop } from '@bugdrop-js/react';

import { AuthProvider, useAuth } from './features/auth/AuthContext';
import StudentLayout from './layouts/StudentLayout';
import AdminLayout from './layouts/AdminLayout';
import { RequireAdmin, RequireAuth, RequireGuest } from './layouts/RouteGuards';

import LoginPage from './pages/auth/LoginPage';
import AuthCallbackPage from './pages/auth/AuthCallbackPage';
import DashboardPage from './pages/student/DashboardPage';
import HomePage from './pages/student/HomePage';
import WritingGuidesPage from './pages/student/WritingGuidesPage';
import LessonsPage from './pages/student/LessonsPage';
import ChapterDetailPage from './pages/student/ChapterDetailPage';
import StudyPage from './pages/student/StudyPage';
import TestPage from './pages/student/TestPage';
import TestResultPage from './pages/student/TestResultPage';
import ProgressPage from './pages/student/ProgressPage';
import ProfilePage from './pages/student/ProfilePage';
import SynonymsPracticePage from './pages/student/SynonymsPracticePage';
import AntonymsPracticePage from './pages/student/AntonymsPracticePage';
import ParagraphsPage from './pages/student/ParagraphsPage';
import PoetryPage from './pages/student/PoetryPage';
import PyqPage from './pages/student/PyqPage';
import ProseQaPage from './pages/student/ProseQaPage';
import GrammarPage from './pages/student/GrammarPage';
import SpotErrorsPage from './pages/student/SpotErrorsPage';
import OneMarksPage from './pages/student/OneMarksPage';
import SpellingPracticePage from './pages/student/SpellingPracticePage';
import CheatSheetsPage from './pages/student/CheatSheetsPage';
import ProverbsPage from './pages/student/ProverbsPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import StudentsPage from './pages/admin/StudentsPage';
import VocabularyPage from './pages/admin/VocabularyPage';
import TextbooksPage from './pages/admin/TextbooksPage';
import JobsPage from './pages/admin/JobsPage';
import ChaptersPage from './pages/admin/ChaptersPage';
import ChapterEditorPage from './pages/admin/ChapterEditorPage';
import QuestionsPage from './pages/admin/QuestionsPage';
import QuestionEditPage from './pages/admin/QuestionEditPage';
import ReviewPage from './pages/admin/ReviewPage';
import PublishingPage from './pages/admin/PublishingPage';

function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="max-w-md rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Compass size={24} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-ink">This page could not be found</h1>
        <p className="mt-2 text-sm text-ink-soft">
          The link may be old, or the page has moved. Let’s get you back to learning.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to home
        </Link>
      </div>
    </div>
  );
}

function BugDropWidget() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const endpoint = import.meta.env.VITE_BUGDROP_ENDPOINT || 'https://bugdrop-server.vercel.app';
  const projectKey = import.meta.env.VITE_BUGDROP_PROJECT_KEY || '12-english-webapp';

  if (loading || !user || pathname === '/login' || pathname === '/auth/callback') return null;
  if (!endpoint || !projectKey) return null;

  return (
    <BugDrop
      endpoint={endpoint}
      projectKey={projectKey}
      position="bottom-right"
      theme="auto"
      defaultReporter={{ name: user.full_name || undefined, email: user.email || undefined }}
      metadata={{ app: '12-english-webapp', role: user.role || 'student' }}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BugDropWidget />
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />

        <Route element={<RequireGuest />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<StudentLayout />}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/writing" element={<WritingGuidesPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/lessons" element={<LessonsPage />} />
            <Route path="/lessons/:chapterId" element={<ChapterDetailPage />} />
            <Route path="/lessons/:chapterId/study" element={<StudyPage />} />
            <Route path="/tests/:testId" element={<TestPage />} />
            <Route path="/tests/:testId/result" element={<TestResultPage />} />
            <Route path="/synonyms" element={<SynonymsPracticePage />} />
            <Route path="/antonyms" element={<AntonymsPracticePage />} />
            <Route path="/paragraphs" element={<ParagraphsPage />} />
            <Route path="/pyq" element={<PyqPage />} />
            <Route path="/poetry" element={<PoetryPage />} />
            <Route path="/prose-qa" element={<ProseQaPage />} />
            <Route path="/grammar" element={<GrammarPage />} />
            <Route path="/spot-errors" element={<SpotErrorsPage />} />
            <Route path="/one-marks" element={<OneMarksPage />} />
            <Route path="/spelling" element={<SpellingPracticePage />} />
            <Route path="/cheat-sheets" element={<CheatSheetsPage />} />
            <Route path="/proverbs" element={<ProverbsPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route element={<RequireAdmin />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="students" element={<StudentsPage />} />
            <Route path="vocabulary" element={<VocabularyPage />} />
            <Route path="textbooks" element={<TextbooksPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="chapters" element={<ChaptersPage />} />
            <Route path="chapters/:chapterId" element={<ChapterEditorPage />} />
            <Route path="questions" element={<QuestionsPage />} />
            <Route path="questions/:questionId" element={<QuestionEditPage />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="publishing" element={<PublishingPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}
