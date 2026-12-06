import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  Achievement,
  AnalyticsOverview,
  AvatarCustomization,
  Conversation,
  ConversationDetail,
  Exercise,
  FitnessFocus,
  FoodItem,
  GamificationProfile,
  Goal,
  Habit,
  NutritionJournal,
  PersonalRecord,
  RecoveryScore,
  User,
  WorkoutProgram,
  WorkoutSession,
} from '@/types';

// ── Auth ──

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<User>('/auth/me'),
    retry: false,
    staleTime: 60_000,
  });

export const useLogin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) => api.post<{ user: User }>('/auth/login', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
};

export const useRegister = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string; name: string }) =>
      api.post<{ user: User }>('/auth/register', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
};

export const useLogout = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => qc.clear(),
  });
};

// ── Profile ──

export const useUpdateProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put('/profile', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
  });
};

export const useUpdatePreferences = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.put('/profile/preferences', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });
};

// ── Avatar (Wardrobe) ──

export const useAvatar = () =>
  useQuery({ queryKey: ['avatar'], queryFn: () => api.get<AvatarCustomization>('/avatar') });

export const useUpdateAvatar = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<AvatarCustomization>) => api.put<AvatarCustomization>('/avatar', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['avatar'] }),
  });
};

// ── Focus ──

export const useFocuses = () =>
  useQuery({ queryKey: ['focuses'], queryFn: () => api.get<FitnessFocus[]>('/fitness-focuses') });

export const useCurrentFocus = () =>
  useQuery({
    queryKey: ['focus-current'],
    queryFn: () => api.get<{ current: FitnessFocus | null; history: unknown[] }>('/fitness-focuses/current'),
  });

export const useSwitchFocus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (focusSlug: string) => api.post('/fitness-focuses/switch', { focusSlug }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['focus-current'] });
      qc.invalidateQueries({ queryKey: ['programs'] });
      qc.invalidateQueries({ queryKey: ['today'] });
    },
  });
};

// ── Goals ──

export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => api.get<Goal[]>('/goals') });

export const useCreateGoal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/goals', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
};

export const useUpdateGoalProgress = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, currentValue, note }: { id: string; currentValue: number; note?: string }) =>
      api.post(`/goals/${id}/progress`, { currentValue, note }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
};

export const useDeleteGoal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/goals/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
};

// ── Workout ──

export const usePrograms = () =>
  useQuery({ queryKey: ['programs'], queryFn: () => api.get<WorkoutProgram[]>('/workouts/programs') });

export const useTodayWorkout = () =>
  useQuery({
    queryKey: ['today'],
    queryFn: () =>
      api.get<{
        program: { id: string; name: string; days: WorkoutProgram['days'] } | null;
        today: WorkoutProgram['days'][number] | null;
        inProgress: WorkoutSession | null;
        completedToday: boolean;
      }>('/workouts/today'),
  });

export const useGenerateProgram = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (extraInstruction?: string) => api.post<{ program: WorkoutProgram }>('/workouts/programs/generate', { extraInstruction }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['programs'] }),
  });
};

export const useApproveProgram = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/workouts/programs/${id}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['programs'] });
      qc.invalidateQueries({ queryKey: ['today'] });
    },
  });
};

export const useStartSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<WorkoutSession>('/workouts/sessions', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['today'] }),
  });
};

export const useSession = (id: string | undefined) =>
  useQuery({
    queryKey: ['session', id],
    queryFn: () => api.get<WorkoutSession>(`/workouts/sessions/${id}`),
    enabled: Boolean(id),
  });

export const useAddSet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionExerciseId, ...body }: Record<string, unknown> & { sessionExerciseId: string }) =>
      api.post(`/workouts/session-exercises/${sessionExerciseId}/sets`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });
};

export const useDeleteSet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (setId: string) => api.delete(`/workouts/sets/${setId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });
};

export const useAddSessionExercise = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, exerciseId }: { sessionId: string; exerciseId: string }) =>
      api.post(`/workouts/sessions/${sessionId}/exercises`, { exerciseId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session'] }),
  });
};

export const useFinishSession = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes, abandon }: { id: string; notes?: string; abandon?: boolean }) =>
      api.post<{
        durationMinutes: number;
        totalVolume: number;
        totalSets: number;
        exerciseCount: number;
        newRecords: Array<{ exercise: string; label: string; value: number }>;
        unlockedAchievements: Array<{ name: string; description: string; icon: string; xpReward: number; levelUp?: { from: number; to: number } }>;
        summary: Array<{ exercise: string; sets: number; topSet: { reps: number | null; loadKg: number | null } | null }>;
      }>(`/workouts/sessions/${id}/finish`, { notes, abandon: abandon ?? false }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['today'] });
      qc.invalidateQueries({ queryKey: ['history'] });
      qc.invalidateQueries({ queryKey: ['gamification'] });
      qc.invalidateQueries({ queryKey: ['achievements'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};

export const useWorkoutHistory = () =>
  useQuery({
    queryKey: ['history'],
    queryFn: () =>
      api.get<{
        items: Array<{
          id: string;
          name: string;
          programName: string | null;
          status: string;
          isFreeWorkout: boolean;
          startedAt: string;
          durationMinutes: number | null;
          exerciseCount: number;
          totalSets: number;
          totalVolume: number;
          exercises: string[];
        }>;
        nextCursor: string | null;
      }>('/workouts/history?limit=30'),
  });

export const usePersonalRecords = () =>
  useQuery({ queryKey: ['prs'], queryFn: () => api.get<PersonalRecord[]>('/workouts/personal-records') });

export const useExercises = (params?: { q?: string; category?: string }) => {
  const qs = new URLSearchParams(params as Record<string, string>).toString();
  return useQuery({
    queryKey: ['exercises', params],
    queryFn: () => api.get<Exercise[]>(`/exercises${qs ? `?${qs}` : ''}`),
    staleTime: 5 * 60_000,
  });
};

// ── Nutrition ──

export const useNutritionJournal = (date?: string) =>
  useQuery({
    queryKey: ['journal', date],
    queryFn: () => api.get<NutritionJournal>(`/nutrition/journal${date ? `?date=${date}` : ''}`),
  });

export const useAddNutritionLog = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/nutrition/logs', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['achievements'] });
      qc.invalidateQueries({ queryKey: ['gamification'] });
    },
  });
};

export const useDeleteNutritionLog = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/logs/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};

export const useDeleteNutritionItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/items/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};

export const useFoodSearch = (q: string) =>
  useQuery({
    queryKey: ['foods', q],
    queryFn: () => api.get<FoodItem[]>(`/nutrition/foods?q=${encodeURIComponent(q)}&limit=25`),
    enabled: q.length > 0,
  });

export const useNutritionTargets = () =>
  useQuery({
    queryKey: ['nutrition-targets'],
    queryFn: () => api.get<{ current: { id: string; calories: number; protein: number; carbs: number; fat: number } | null }>('/nutrition/targets'),
  });

export const useSetNutritionTarget = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { calories: number; protein: number; carbs: number; fat: number }) =>
      api.put('/nutrition/targets', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-targets'] });
      qc.invalidateQueries({ queryKey: ['journal'] });
    },
  });
};

export const useProposeNutritionTarget = () =>
  useMutation({
    mutationFn: () =>
      api.post<{
        recommendation: { id: string };
        proposal: { calories: number; protein: number; carbs: number; fat: number; confidence: string; reasoning: string[] };
      }>('/nutrition/targets/propose'),
  });

export const useApplyNutritionTarget = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (recommendationId: string) => api.post(`/nutrition/targets/apply/${recommendationId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['nutrition-targets'] });
      qc.invalidateQueries({ queryKey: ['journal'] });
    },
  });
};

// ── Food Scanner ──

type ScannerUploadMode = 'signed' | 'multipart';

let scannerModePromise: Promise<ScannerUploadMode> | null = null;

function getScannerUploadMode(): Promise<ScannerUploadMode> {
  if (!scannerModePromise) {
    scannerModePromise = api
      .get<{ mode: ScannerUploadMode }>('/nutrition/scanner/upload-mode')
      .then((r) => r.mode)
      .catch(() => 'multipart' as const);
  }
  return scannerModePromise;
}

export const useUploadFoodScan = () =>
  useMutation({
    mutationFn: async (file: File) => {
      const mode = await getScannerUploadMode();
      if (mode === 'multipart') {
        const formData = new FormData();
        formData.append('image', file);
        return api.upload<{ scanId: string; imageUrl: string }>('/nutrition/scanner/upload', formData);
      }

      const contentType = file.type || 'image/jpeg';
      const meta = await api.post<{
        scanId: string;
        signedUrl: string;
        token: string;
        path: string;
        publicUrl: string;
      }>('/nutrition/scanner/upload-url', { filename: file.name, contentType, size: file.size });

      const put = await fetch(meta.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      });
      if (!put.ok) throw new Error(`Upload ke storage gagal (${put.status})`);
      return { scanId: meta.scanId, imageUrl: meta.publicUrl };
    },
  });

export const useAnalyzeFoodScan = () =>
  useMutation({
    mutationFn: ({ scanId, clarification }: { scanId: string; clarification?: string }) =>
      api.post<{
        scanId: string;
        result: {
          items: Array<{
            name: string;
            portion: string;
            quantity: number;
            calories: number;
            protein: number;
            carbs: number;
            fat: number;
            confidence: 'high' | 'medium' | 'low';
          }>;
          overallConfidence: 'high' | 'medium' | 'low';
          needsClarification: boolean;
          clarificationQuestions: string[];
          notes: string;
        };
        clarification: { questions: string[]; reason: string } | null;
        disclaimer: string;
      }>('/nutrition/scanner/analyze', { scanId, clarification }),
  });

export const useConfirmFoodScan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/nutrition/scanner/confirm', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};

// ── Recovery ──

export const useRecoveryScore = () =>
  useQuery({ queryKey: ['recovery'], queryFn: () => api.get<RecoveryScore>('/recovery/score') });

export const useSubmitCheckin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { fatigue?: number; sleepQuality?: number; soreness?: number; motivation?: number }) =>
      api.post<{ recovery: { score: number }; aiInterpretation: RecoveryScore['aiInterpretation'] }>(
        '/recovery/checkins',
        body,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recovery'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
};

export const useRecoveryHistory = () =>
  useQuery({
    queryKey: ['recovery-history'],
    queryFn: () => api.get<Array<{ date: string; score: number; readiness: string }>>('/recovery/history?days=30'),
  });

// ── Safety ──

export const useEvaluateSafety = () =>
  useMutation({
    mutationFn: (body: { complaint: string; bodyArea?: string; exerciseContext?: string }) =>
      api.post<{
        assessment: {
          severity: 'info' | 'caution' | 'urgent';
          title: string;
          assessment: string;
          recommendation: string;
          alternatives: string[];
          seekMedicalHelp: boolean;
          reasoning: string[];
        };
      }>('/safety/evaluate', body),
  });

// ── Gamification ──

export const useGamification = () =>
  useQuery({ queryKey: ['gamification'], queryFn: () => api.get<GamificationProfile>('/gamification/profile') });

export const useAchievements = () =>
  useQuery({ queryKey: ['achievements'], queryFn: () => api.get<Achievement[]>('/achievements') });

// ── Habits ──

export const useHabits = () => useQuery({ queryKey: ['habits'], queryFn: () => api.get<Habit[]>('/habits') });

export const useLogHabit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, value }: { id: string; value: number }) => api.post(`/habits/${id}/logs`, { value }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['habits'] });
      qc.invalidateQueries({ queryKey: ['gamification'] });
      qc.invalidateQueries({ queryKey: ['achievements'] });
    },
  });
};

export const useCreateHabit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post('/habits', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['habits'] }),
  });
};

export const useDeleteHabit = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/habits/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['habits'] }),
  });
};

// ── Analytics ──

export const useAnalyticsOverview = () =>
  useQuery({ queryKey: ['analytics', 'overview'], queryFn: () => api.get<AnalyticsOverview>('/analytics/overview') });

export const useWorkoutAnalytics = (days = 30) =>
  useQuery({
    queryKey: ['analytics', 'workout', days],
    queryFn: () =>
      api.get<{
        summary: {
          sessions: number;
          totalVolume: number;
          totalSets: number;
          totalMinutes: number;
          avgVolumePerSession: number;
          avgDurationMinutes: number;
          frequencyPerWeek: number;
        };
        timeline: Array<{ date: string; sessions: number; volume: number; sets: number; durationMinutes: number }>;
        exercises: Array<{ name: string; sessions: number; volume: number; bestLoad: number }>;
      }>(`/analytics/workout?days=${days}`),
  });

export const useNutritionAnalytics = (days = 30) =>
  useQuery({
    queryKey: ['analytics', 'nutrition', days],
    queryFn: () =>
      api.get<{
        target: { calories: number; protein: number; carbs: number; fat: number } | null;
        averages: { calories: number; protein: number; carbs: number; fat: number };
        daysLogged: number;
        timeline: Array<{ date: string; calories: number; protein: number; carbs: number; fat: number }>;
      }>(`/analytics/nutrition?days=${days}`),
  });

export const useRecoveryAnalytics = (days = 30) =>
  useQuery({
    queryKey: ['analytics', 'recovery', days],
    queryFn: () =>
      api.get<{
        averageScore: number;
        dataPoints: number;
        timeline: Array<{ date: string; score: number; readiness: string; volumeThatDay: number }>;
      }>(`/analytics/recovery?days=${days}`),
  });

// ── AI Coach ──

export const useAiStatus = () =>
  useQuery({
    queryKey: ['ai-status'],
    queryFn: () => api.get<{ configured: boolean; textModel: string; visionModel: string }>('/ai/status'),
    staleTime: 5 * 60_000,
  });

export const useConversations = () =>
  useQuery({ queryKey: ['conversations'], queryFn: () => api.get<Conversation[]>('/ai/conversations') });

export const useConversation = (id: string | null) =>
  useQuery({
    queryKey: ['conversation', id],
    queryFn: () => api.get<ConversationDetail>(`/ai/conversations/${id}`),
    enabled: Boolean(id),
  });

export const useCreateConversation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Conversation>('/ai/conversations', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
};

export const useSendMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, message }: { conversationId: string; message: string }) =>
      api.post<{ assistantMessage: { content: string } }>(`/ai/conversations/${conversationId}/messages`, { message }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['conversation', vars.conversationId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
};

export const useQuickChat = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (message: string) =>
      api.post<{ conversationId: string; assistantMessage: { content: string } }>('/ai/chat', { message }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
};

export const useDeleteConversation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/ai/conversations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
};

export const useAiInsights = () =>
  useQuery({
    queryKey: ['ai-insights'],
    queryFn: () =>
      api.get<{
        insights: Array<{ type: string; title: string; body: string; severity: string }>;
        snapshot: Record<string, number | null>;
      }>('/ai/insights'),
  });

// ── Notifications ──

export const useNotifications = () =>
  useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api.get<{ items: Array<{ id: string; type: string; title: string; content: string; readAt: string | null; createdAt: string }>; unread: number }>(
        '/notifications',
      ),
  });

// ── Return to Training (PRD 12) ──

export const useReturnTrainingStatus = () =>
  useQuery({
    queryKey: ['return-training'],
    queryFn: () =>
      api.get<{
        hasBreak: boolean;
        daysSinceLastSession: number | null;
        lastSessionAt: string | null;
        lastSessionName?: string;
        isNewUser: boolean;
        pendingPlan: { id: string; planData: unknown; status: string } | null;
        aiAvailable: boolean;
        thresholdDays: number;
      }>('/return-training/status'),
  });

export const useProposeReturnPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<{
        planId: string;
        plan: {
          summary: string;
          confidence: string;
          weeks: Array<{ weekNumber: number; focus: string; intensityPct: number; volumePct: number; notes: string }>;
          cautions: string[];
          reasoning: string[];
        };
        detection: { daysSinceLastSession: number | null };
      }>('/return-training/propose', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['return-training'] }),
  });
};

export const useDecideReturnPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'accepted' | 'rejected' }) =>
      api.post(`/return-training/plans/${id}/decision`, { decision }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['return-training'] }),
  });
};

// ── Body Progress (PRD 16.4) ──

export const useBodyProgress = (days = 90) =>
  useQuery({
    queryKey: ['body-progress', days],
    queryFn: () =>
      api.get<{
        measurements: Array<{
          id: string;
          measuredAt: string;
          weightKg: number | null;
          bodyFatPct: number | null;
          muscleMassKg: number | null;
          waistCm: number | null;
          chestCm: number | null;
          armCm: number | null;
          thighCm: number | null;
          hipCm: number | null;
          photoUrl: string | null;
          notes: string | null;
        }>;
        latest: unknown;
        hasEnoughDataForTrend: boolean;
        trends: { weightKg: number | null; bodyFatPct: number | null; muscleMassKg: number | null; waistCm: number | null };
      }>(`/body-progress?days=${days}`),
  });

// ── Wearables (FR-26) ──

export const useWearableProviders = () =>
  useQuery({
    queryKey: ['wearables'],
    queryFn: () =>
      api.get<Array<{ provider: string; available: boolean; connected: boolean; connectedAt: string | null; note: string }>>(
        '/wearables/providers',
      ),
  });

// ── Notifications ──

export const useNotificationPrefs = () =>
  useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () =>
      api.get<Array<{ id: string; category: string; enabled: boolean; timeOfDay: string | null }>>(
        '/notifications/preferences',
      ),
  });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
};

export const useUpdateNotificationPref = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ category, ...body }: { category: string; enabled?: boolean; timeOfDay?: string | null }) =>
      api.put(`/notifications/preferences/${category}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });
};
