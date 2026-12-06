export interface User {
  id: string;
  email: string;
  profile: Profile | null;
  preferences: Preferences | null;
  level: { totalXp: number; currentLevel: number } | null;
  onboardingComplete: boolean;
}

export interface Profile {
  userId: string;
  name: string;
  birthDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  biologicalSex: string | null;
  activityLevel: string;
  experience: string;
  weeklyDays: number;
  sessionMinutes: number;
  equipment: string[];
  trainingPrefs: string[];
  nutritionPrefs: string[];
  onboardingComplete: boolean;
}

export interface Preferences {
  locale: 'id' | 'en';
  units: 'metric' | 'imperial';
  timezone: string;
  nutritionDetail: 'calories' | 'macros' | 'full';
  aiDataUsage: boolean;
  aiProactivity: 'quiet' | 'balanced' | 'active';
  theme: 'dark' | 'light';
}

export interface FitnessFocus {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
}

export interface Exercise {
  id: string;
  slug: string;
  name: string;
  category: 'strength' | 'cardio' | 'mobility';
  muscleGroup: string | null;
  equipment: string | null;
  isCompound: boolean;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  reps: number | null;
  loadKg: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rpe: number | null;
  completed: boolean;
  notes: string | null;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  position: number;
  targetSets: number | null;
  targetReps: string | null;
  notes: string | null;
  exercise: Exercise;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  name: string;
  status: 'NOT_STARTED' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ABANDONED';
  isFreeWorkout: boolean;
  startedAt: string;
  finishedAt: string | null;
  notes: string | null;
  exercises: SessionExercise[];
}

export interface ProgramDay {
  id: string;
  dayNumber: number;
  label: string;
  weekday: number | null;
  isRestDay: boolean;
  exercises: Array<{
    id: string;
    position: number;
    targetSets: number;
    targetReps: string;
    restSeconds: number;
    notes: string | null;
    exercise: Exercise;
  }>;
}

export interface WorkoutProgram {
  id: string;
  name: string;
  goalSummary: string | null;
  status: 'draft' | 'active' | 'archived';
  focus: FitnessFocus | null;
  days: ProgramDay[];
  aiMeta: { confidence?: string; reasoning?: string[] } | null;
}

export interface Goal {
  id: string;
  title: string;
  description: string | null;
  goalType: 'primary' | 'supporting';
  metric: string;
  targetValue: number | null;
  currentValue: number;
  unit: string | null;
  status: string;
  periodEnd: string | null;
  progress: Array<{ id: string; currentValue: number; recordedAt: string }>;
}

export interface NutritionLogItem {
  id: string;
  name: string;
  quantity: number;
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number | null;
}

export interface NutritionLog {
  id: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  source: string;
  loggedAt: string;
  items: NutritionLogItem[];
}

export interface NutritionTarget {
  id: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface NutritionJournal {
  date: string;
  logs: NutritionLog[];
  totals: { calories: number; protein: number; carbs: number; fat: number };
  target: NutritionTarget | null;
}

export interface FoodItem {
  id: string;
  name: string;
  nameEn: string | null;
  category: string | null;
  servingLabel: string;
  servingGrams: number | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isIndonesian: boolean;
}

export interface RecoveryScore {
  score: number;
  readiness: 'high' | 'moderate' | 'low' | 'insufficient_data';
  factors: Array<{ name: string; status: string; weight: number; detail: string }>;
  dataQuality: 'full' | 'partial' | 'insufficient';
  recommendation: string;
  recordedAt: string | null;
  provisional: boolean;
  needsCheckin: boolean;
  lastCheckinAt: string | null;
  aiInterpretation?: {
    interpretation: string;
    recommendation: string;
    alternative: string;
    reasoning: string[];
    confidence: string;
  } | null;
}

export interface Habit {
  id: string;
  name: string;
  habitType: 'checklist' | 'quantity' | 'duration';
  targetValue: number;
  unit: string | null;
  scheduleDays: number[];
  icon: string;
  color: string;
  streakCount: number;
  bestStreak: number;
  createdBy: string;
  scheduledToday: boolean;
  todayValue: number;
  completedToday: boolean;
}

export interface Achievement {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'rare';
  xpReward: number;
  icon: string;
  isDynamic: boolean;
  progress: number;
  target: number;
  progressPct: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface UnlockedAchievement {
  slug: string;
  name: string;
  description: string;
  difficulty: string;
  icon: string;
  xpReward: number;
  levelUp?: { from: number; to: number };
}

export interface GamificationProfile {
  currentLevel: number;
  totalXp: number;
  levelFloor: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  progressPct: number;
  achievementsUnlocked: number;
  achievementsTotal: number;
}

export interface Conversation {
  id: string;
  title: string;
  status: string;
  isPinned: boolean;
  topic: string | null;
  updatedAt: string;
  _count?: { messages: number };
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  metadata?: { model?: string; latencyMs?: number } | null;
}

export interface ConversationDetail extends Conversation {
  messages: AiMessage[];
}

export interface Insight {
  type: string;
  title: string;
  body: string;
  severity: string;
}

export interface AnalyticsOverview {
  level: GamificationProfile;
  workout: {
    totalSessions: number;
    sessionsThisWeek: number;
    lastSessionAt: string | null;
    personalRecords: number;
  };
  nutrition: { caloriesToday: number; targetCalories: number | null; loggedMeals: number };
  recovery: { score: number; readiness: string } | null;
  habits: { total: number; completedToday: number };
  achievements: { unlocked: number };
  goals: Array<{
    id: string;
    title: string;
    type: string;
    current: number;
    target: number | null;
    unit: string | null;
    progressPct: number;
  }>;
}

export interface PersonalRecord {
  id: string;
  exercise: string;
  exerciseSlug: string;
  category: string;
  recordType: string;
  label: string;
  value: number;
  achievedAt: string;
}

// ── Avatar customization (Wardrobe) ──

export type AvatarBodyType = 'neutral' | 'feminine' | 'masculine';
export type AvatarSkinTone = 'light' | 'medium' | 'tan' | 'deep';
export type AvatarHairStyle = 'short' | 'medium' | 'long' | 'bun' | 'buzz';
export type AvatarHairColor = 'black' | 'brown' | 'blonde' | 'auburn' | 'silver';
export type AvatarOutfit = 'casual' | 'gym' | 'techwear' | 'pro' | 'cyber';

export interface AvatarCustomization {
  bodyType: AvatarBodyType;
  skinTone: AvatarSkinTone;
  hairStyle: AvatarHairStyle;
  hairColor: AvatarHairColor;
  equippedOutfit: AvatarOutfit;
}

export interface FoodScanResult {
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
}
