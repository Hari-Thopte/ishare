import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell.jsx'
import { ProtectedRoute } from './components/ProtectedRoute.jsx'
import { NetworkStatus } from './components/NetworkStatus.jsx'
import { AnalyticsTracker } from './components/AnalyticsTracker.jsx'
import { PrivacyBanner } from './components/PrivacyControls.jsx'
import { PageLoader } from './components/AsyncState.jsx'

const LandingPage = lazy(() => import('./pages/LandingPage.jsx').then((m) => ({ default: m.LandingPage })))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx').then((m) => ({ default: m.AuthPage })))
const PasswordResetPage = lazy(() => import('./pages/AccountRecoveryPage.jsx').then((m) => ({ default: m.PasswordResetPage })))
const VerifyEmailPage = lazy(() => import('./pages/AccountRecoveryPage.jsx').then((m) => ({ default: m.VerifyEmailPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage })))
const LearnPage = lazy(() => import('./pages/LearnPage.jsx').then((m) => ({ default: m.LearnPage })))
const LessonPage = lazy(() => import('./pages/LessonPage.jsx').then((m) => ({ default: m.LessonPage })))
const SessionLevelsPage = lazy(() => import('./pages/SessionLevelsPage.jsx').then((m) => ({ default: m.SessionLevelsPage })))
const PracticePage = lazy(() => import('./pages/PracticePage.jsx').then((m) => ({ default: m.PracticePage })))
const FingerspellingPage = lazy(() => import('./pages/FingerspellingPage.jsx').then((m) => ({ default: m.FingerspellingPage })))
const ClassroomsPage = lazy(() => import('./pages/ClassroomsPage.jsx').then((m) => ({ default: m.ClassroomsPage })))
const ProgressPage = lazy(() => import('./pages/ProgressPage.jsx').then((m) => ({ default: m.ProgressPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage })))
const DictionaryPage = lazy(() => import('./pages/DictionaryPage.jsx').then((m) => ({ default: m.DictionaryPage })))
const ModerationPage = lazy(() => import('./pages/ModerationPage.jsx').then((m) => ({ default: m.ModerationPage })))
const ContributorDashboardPage = lazy(() =>
  import('./pages/ContributorDashboardPage.jsx').then((m) => ({ default: m.ContributorDashboardPage })),
)
const AdminRolesPage = lazy(() => import('./pages/AdminRolesPage.jsx').then((m) => ({ default: m.AdminRolesPage })))

export function App() {
  return (
    <>
      <NetworkStatus />
      <AnalyticsTracker />
      <PrivacyBanner />
      <Suspense fallback={<PageLoader fullScreen />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/forgot-password" element={<PasswordResetPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="learn" element={<LearnPage />} />
            <Route path="lesson/:slug" element={<LessonPage />} />
            <Route path="lesson/:slug/:level" element={<LessonPage />} />
            <Route path="course/:slug" element={<SessionLevelsPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="fingerspelling" element={<FingerspellingPage />} />
            <Route path="classrooms" element={<ClassroomsPage />} />
            <Route path="dictionary" element={<DictionaryPage />} />
            <Route path="moderation" element={<ModerationPage />} />
            <Route path="contributions" element={<ContributorDashboardPage />} />
            <Route path="admin/roles" element={<AdminRolesPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
