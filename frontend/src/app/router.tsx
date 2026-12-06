import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell, FullscreenShell } from '@/components/layout/AppShell';
import { AuthPage } from '@/features/auth/AuthPage';
import { OnboardingPage } from '@/features/onboarding/OnboardingPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { WorkoutPage } from '@/features/workout/WorkoutPage';
import { LiveWorkoutPage } from '@/features/live-workout/LiveWorkoutPage';
import { NutritionPage } from '@/features/nutrition/NutritionPage';
import { FoodScannerPage } from '@/features/food-scanner/FoodScannerPage';
import { ProgressPage } from '@/features/analytics/ProgressPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { WardrobePage } from '@/features/profile/WardrobePage';
import { AiCoachPage } from '@/features/ai-coach/AiCoachPage';
import { SessionDetailPage } from '@/features/workout/SessionDetailPage';
import { ProgramDetailPage } from '@/features/workout/ProgramDetailPage';
import { BodyProgressPage } from '@/features/body-progress/BodyProgressPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { ReturnTrainingPage } from '@/features/return-training/ReturnTrainingPage';
import { AiMemoryPage } from '@/features/ai-coach/AiMemoryPage';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/home" replace /> },
  { path: '/login', element: <AuthPage mode="login" /> },
  { path: '/register', element: <AuthPage mode="register" /> },
  { path: '/onboarding', element: <OnboardingPage /> },
  {
    element: <AppShell />,
    children: [
      { path: '/home', element: <DashboardPage /> },
      { path: '/workout', element: <WorkoutPage /> },
      { path: '/workout/session/:id', element: <LiveWorkoutPage /> },
      { path: '/workout/history/:id', element: <SessionDetailPage /> },
      { path: '/workout/program/:id', element: <ProgramDetailPage /> },
      { path: '/workout/return', element: <ReturnTrainingPage /> },
      { path: '/nutrition', element: <NutritionPage /> },
      { path: '/nutrition/scanner', element: <FoodScannerPage /> },
      { path: '/progress', element: <ProgressPage /> },
      { path: '/progress/body', element: <BodyProgressPage /> },
      { path: '/notifications', element: <NotificationsPage /> },
      { path: '/profile/ai-memory', element: <AiMemoryPage /> },
      { path: '/profile/wardrobe', element: <WardrobePage /> },
      { path: '/profile', element: <ProfilePage /> },
    ],
  },
  {
    element: <FullscreenShell />,
    children: [{ path: '/ai-coach', element: <AiCoachPage /> }],
  },
  { path: '*', element: <Navigate to="/home" replace /> },
]);
