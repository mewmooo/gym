import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const focuses = [
  { slug: 'hypertrophy', name: 'Bodybuilding / Hypertrophy', description: 'Fokus menambah massa otot dengan volume dan progresi beban.', icon: 'dumbbell' },
  { slug: 'strength', name: 'Strength Training', description: 'Meningkatkan kekuatan maksimal pada gerakan utama.', icon: 'barbell' },
  { slug: 'calisthenics', name: 'Calisthenics', description: 'Latihan dengan berat tubuh dan kontrol gerakan.', icon: 'body' },
  { slug: 'fat-loss', name: 'Fat Loss', description: 'Menurunkan lemak tubuh sambil mempertahankan otot.', icon: 'flame' },
  { slug: 'endurance', name: 'Endurance', description: 'Meningkatkan daya tahan kardiovaskular.', icon: 'heart' },
  { slug: 'conditioning', name: 'Conditioning', description: 'Kebugaran fungsional dan performa atletik.', icon: 'zap' },
  { slug: 'general-fitness', name: 'General Fitness', description: 'Kebugaran menyeluruh untuk kesehatan jangka panjang.', icon: 'activity' },
  { slug: 'custom', name: 'Custom Focus', description: 'Fokus khusus yang Anda tentukan sendiri.', icon: 'target' },
];

const exercises = [
  // ── Chest ──
  { slug: 'bench-press', name: 'Bench Press', category: 'strength', muscleGroup: 'chest', equipment: 'barbell', isCompound: true },
  { slug: 'incline-bench-press', name: 'Incline Bench Press', category: 'strength', muscleGroup: 'chest', equipment: 'barbell', isCompound: true },
  { slug: 'dumbbell-bench-press', name: 'Dumbbell Bench Press', category: 'strength', muscleGroup: 'chest', equipment: 'dumbbell', isCompound: true },
  { slug: 'push-up', name: 'Push-Up', category: 'strength', muscleGroup: 'chest', equipment: 'bodyweight', isCompound: true },
  { slug: 'cable-fly', name: 'Cable Fly', category: 'strength', muscleGroup: 'chest', equipment: 'cable' },
  { slug: 'dips', name: 'Dips', category: 'strength', muscleGroup: 'chest', equipment: 'bodyweight', isCompound: true },

  // ── Back ──
  { slug: 'deadlift', name: 'Deadlift', category: 'strength', muscleGroup: 'back', equipment: 'barbell', isCompound: true },
  { slug: 'pull-up', name: 'Pull-Up', category: 'strength', muscleGroup: 'back', equipment: 'bodyweight', isCompound: true },
  { slug: 'chin-up', name: 'Chin-Up', category: 'strength', muscleGroup: 'back', equipment: 'bodyweight', isCompound: true },
  { slug: 'barbell-row', name: 'Barbell Row', category: 'strength', muscleGroup: 'back', equipment: 'barbell', isCompound: true },
  { slug: 'lat-pulldown', name: 'Lat Pulldown', category: 'strength', muscleGroup: 'back', equipment: 'cable' },
  { slug: 'seated-cable-row', name: 'Seated Cable Row', category: 'strength', muscleGroup: 'back', equipment: 'cable' },
  { slug: 'dumbbell-row', name: 'Dumbbell Row', category: 'strength', muscleGroup: 'back', equipment: 'dumbbell' },
  { slug: 'face-pull', name: 'Face Pull', category: 'strength', muscleGroup: 'back', equipment: 'cable' },

  // ── Legs ──
  { slug: 'squat', name: 'Back Squat', category: 'strength', muscleGroup: 'legs', equipment: 'barbell', isCompound: true },
  { slug: 'front-squat', name: 'Front Squat', category: 'strength', muscleGroup: 'legs', equipment: 'barbell', isCompound: true },
  { slug: 'goblet-squat', name: 'Goblet Squat', category: 'strength', muscleGroup: 'legs', equipment: 'dumbbell', isCompound: true },
  { slug: 'romanian-deadlift', name: 'Romanian Deadlift', category: 'strength', muscleGroup: 'hamstrings', equipment: 'barbell', isCompound: true },
  { slug: 'leg-press', name: 'Leg Press', category: 'strength', muscleGroup: 'legs', equipment: 'machine' },
  { slug: 'leg-curl', name: 'Leg Curl', category: 'strength', muscleGroup: 'hamstrings', equipment: 'machine' },
  { slug: 'leg-extension', name: 'Leg Extension', category: 'strength', muscleGroup: 'quads', equipment: 'machine' },
  { slug: 'walking-lunge', name: 'Walking Lunge', category: 'strength', muscleGroup: 'legs', equipment: 'dumbbell' },
  { slug: 'bulgarian-split-squat', name: 'Bulgarian Split Squat', category: 'strength', muscleGroup: 'legs', equipment: 'dumbbell' },
  { slug: 'calf-raise', name: 'Calf Raise', category: 'strength', muscleGroup: 'calves', equipment: 'machine' },
  { slug: 'hip-thrust', name: 'Hip Thrust', category: 'strength', muscleGroup: 'glutes', equipment: 'barbell' },
  { slug: 'glute-bridge', name: 'Glute Bridge', category: 'strength', muscleGroup: 'glutes', equipment: 'bodyweight' },
  { slug: 'bodyweight-squat', name: 'Bodyweight Squat', category: 'strength', muscleGroup: 'legs', equipment: 'bodyweight' },

  // ── Shoulders ──
  { slug: 'overhead-press', name: 'Overhead Press', category: 'strength', muscleGroup: 'shoulders', equipment: 'barbell', isCompound: true },
  { slug: 'dumbbell-shoulder-press', name: 'Dumbbell Shoulder Press', category: 'strength', muscleGroup: 'shoulders', equipment: 'dumbbell', isCompound: true },
  { slug: 'lateral-raise', name: 'Lateral Raise', category: 'strength', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { slug: 'rear-delt-fly', name: 'Rear Delt Fly', category: 'strength', muscleGroup: 'shoulders', equipment: 'dumbbell' },
  { slug: 'pike-push-up', name: 'Pike Push-Up', category: 'strength', muscleGroup: 'shoulders', equipment: 'bodyweight' },

  // ── Arms ──
  { slug: 'barbell-curl', name: 'Barbell Curl', category: 'strength', muscleGroup: 'biceps', equipment: 'barbell' },
  { slug: 'dumbbell-curl', name: 'Dumbbell Curl', category: 'strength', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { slug: 'hammer-curl', name: 'Hammer Curl', category: 'strength', muscleGroup: 'biceps', equipment: 'dumbbell' },
  { slug: 'triceps-pushdown', name: 'Triceps Pushdown', category: 'strength', muscleGroup: 'triceps', equipment: 'cable' },
  { slug: 'overhead-triceps-extension', name: 'Overhead Triceps Extension', category: 'strength', muscleGroup: 'triceps', equipment: 'dumbbell' },
  { slug: 'close-grip-push-up', name: 'Close-Grip Push-Up', category: 'strength', muscleGroup: 'triceps', equipment: 'bodyweight' },

  // ── Core ──
  { slug: 'plank', name: 'Plank', category: 'strength', muscleGroup: 'core', equipment: 'bodyweight' },
  { slug: 'hanging-leg-raise', name: 'Hanging Leg Raise', category: 'strength', muscleGroup: 'core', equipment: 'bodyweight' },
  { slug: 'cable-crunch', name: 'Cable Crunch', category: 'strength', muscleGroup: 'core', equipment: 'cable' },
  { slug: 'russian-twist', name: 'Russian Twist', category: 'strength', muscleGroup: 'core', equipment: 'bodyweight' },
  { slug: 'dead-bug', name: 'Dead Bug', category: 'strength', muscleGroup: 'core', equipment: 'bodyweight' },

  // ── Cardio ──
  { slug: 'treadmill-run', name: 'Treadmill Run', category: 'cardio', muscleGroup: 'full-body', equipment: 'machine', metValue: 9.8 },
  { slug: 'outdoor-run', name: 'Outdoor Run', category: 'cardio', muscleGroup: 'full-body', equipment: 'bodyweight', metValue: 9.8 },
  { slug: 'cycling', name: 'Cycling', category: 'cardio', muscleGroup: 'legs', equipment: 'machine', metValue: 7.5 },
  { slug: 'jump-rope', name: 'Jump Rope', category: 'cardio', muscleGroup: 'full-body', equipment: 'bodyweight', metValue: 11 },
  { slug: 'rowing', name: 'Rowing Machine', category: 'cardio', muscleGroup: 'full-body', equipment: 'machine', metValue: 8.5 },
  { slug: 'incline-walk', name: 'Incline Walk', category: 'cardio', muscleGroup: 'legs', equipment: 'machine', metValue: 5.3 },
  { slug: 'burpee', name: 'Burpee', category: 'cardio', muscleGroup: 'full-body', equipment: 'bodyweight', metValue: 10 },

  // ── Mobility ──
  { slug: 'dynamic-stretch', name: 'Dynamic Stretching', category: 'mobility', muscleGroup: 'full-body', equipment: 'bodyweight' },
  { slug: 'hip-opener', name: 'Hip Opener Flow', category: 'mobility', muscleGroup: 'hips', equipment: 'bodyweight' },
  { slug: 'shoulder-mobility', name: 'Shoulder Mobility Drill', category: 'mobility', muscleGroup: 'shoulders', equipment: 'bodyweight' },
  { slug: 'foam-rolling', name: 'Foam Rolling', category: 'mobility', muscleGroup: 'full-body', equipment: 'bodyweight' },
  { slug: 'cat-cow', name: 'Cat-Cow Stretch', category: 'mobility', muscleGroup: 'spine', equipment: 'bodyweight' },
];

const foods = [
  { name: 'Nasi Putih', nameEn: 'White Rice', category: 'karbo', servingLabel: '1 centong (100g)', servingGrams: 100, calories: 130, protein: 2.7, carbs: 28, fat: 0.3, isIndonesian: true },
  { name: 'Nasi Goreng', nameEn: 'Fried Rice', category: 'main', servingLabel: '1 porsi (250g)', servingGrams: 250, calories: 430, protein: 12, carbs: 58, fat: 16, isIndonesian: true },
  { name: 'Ayam Geprek', nameEn: 'Smashed Fried Chicken', category: 'main', servingLabel: '1 porsi (200g)', servingGrams: 200, calories: 480, protein: 32, carbs: 28, fat: 26, isIndonesian: true },
  { name: 'Nasi Padang (Ayam Pop)', nameEn: 'Padang Rice with Chicken', category: 'main', servingLabel: '1 porsi (350g)', servingGrams: 350, calories: 680, protein: 35, carbs: 62, fat: 32, isIndonesian: true },
  { name: 'Soto Ayam', nameEn: 'Chicken Soto Soup', category: 'soup', servingLabel: '1 mangkuk (300ml)', servingGrams: 300, calories: 220, protein: 18, carbs: 14, fat: 10, isIndonesian: true },
  { name: 'Bakso Sapi', nameEn: 'Beef Meatball Soup', category: 'soup', servingLabel: '1 mangkuk (350ml)', servingGrams: 350, calories: 310, protein: 22, carbs: 28, fat: 12, isIndonesian: true },
  { name: 'Mie Ayam', nameEn: 'Chicken Noodle', category: 'main', servingLabel: '1 porsi (300g)', servingGrams: 300, calories: 420, protein: 20, carbs: 55, fat: 13, isIndonesian: true },
  { name: 'Pecel', nameEn: 'Vegetable with Peanut Sauce', category: 'vegetable', servingLabel: '1 porsi (200g)', servingGrams: 200, calories: 230, protein: 9, carbs: 20, fat: 14, isIndonesian: true },
  { name: 'Tempe Goreng', nameEn: 'Fried Tempeh', category: 'protein', servingLabel: '2 potong (60g)', servingGrams: 60, calories: 190, protein: 11, carbs: 8, fat: 13, isIndonesian: true },
  { name: 'Tahu Goreng', nameEn: 'Fried Tofu', category: 'protein', servingLabel: '2 potong (60g)', servingGrams: 60, calories: 140, protein: 9, carbs: 5, fat: 10, isIndonesian: true },
  { name: 'Tempe Bacem', nameEn: 'Sweet Braised Tempeh', category: 'protein', servingLabel: '2 potong (60g)', servingGrams: 60, calories: 160, protein: 10, carbs: 12, fat: 8, isIndonesian: true },
  { name: 'Ayam Bakar', nameEn: 'Grilled Chicken', category: 'protein', servingLabel: '1 potong (120g)', servingGrams: 120, calories: 250, protein: 30, carbs: 4, fat: 13, isIndonesian: true },
  { name: 'Ikan Bakar', nameEn: 'Grilled Fish', category: 'protein', servingLabel: '1 ekor (150g)', servingGrams: 150, calories: 240, protein: 32, carbs: 2, fat: 11, isIndonesian: true },
  { name: 'Gado-Gado', nameEn: 'Vegetable Salad with Peanut Sauce', category: 'vegetable', servingLabel: '1 porsi (250g)', servingGrams: 250, calories: 330, protein: 14, carbs: 28, fat: 19, isIndonesian: true },
  { name: 'Rendang Sapi', nameEn: 'Beef Rendang', category: 'main', servingLabel: '1 porsi (150g)', servingGrams: 150, calories: 400, protein: 26, carbs: 8, fat: 30, isIndonesian: true },
  { name: 'Sate Ayam', nameEn: 'Chicken Satay', category: 'protein', servingLabel: '10 tusuk (150g)', servingGrams: 150, calories: 340, protein: 28, carbs: 12, fat: 20, isIndonesian: true },
  { name: 'Bubur Ayam', nameEn: 'Chicken Congee', category: 'main', servingLabel: '1 mangkuk (300g)', servingGrams: 300, calories: 280, protein: 15, carbs: 38, fat: 8, isIndonesian: true },
  { name: 'Lontong Sayur', nameEn: 'Rice Cake with Vegetable Curry', category: 'main', servingLabel: '1 porsi (300g)', servingGrams: 300, calories: 380, protein: 12, carbs: 52, fat: 14, isIndonesian: true },
  { name: 'Pisang', nameEn: 'Banana', category: 'fruit', servingLabel: '1 buah (120g)', servingGrams: 120, calories: 105, protein: 1.3, carbs: 27, fat: 0.4, isIndonesian: true },
  { name: 'Pepaya', nameEn: 'Papaya', category: 'fruit', servingLabel: '1 potong (150g)', servingGrams: 150, calories: 60, protein: 0.9, carbs: 15, fat: 0.2, isIndonesian: true },
  { name: 'Telur Rebus', nameEn: 'Boiled Egg', category: 'protein', servingLabel: '1 butir (55g)', servingGrams: 55, calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, isIndonesian: true },
  { name: 'Telur Dadar', nameEn: 'Omelette', category: 'protein', servingLabel: '1 butir (60g)', servingGrams: 60, calories: 120, protein: 6.5, carbs: 1, fat: 10, isIndonesian: true },
  { name: 'Susu UHT', nameEn: 'UHT Milk', category: 'dairy', servingLabel: '1 gelas (250ml)', servingGrams: 250, calories: 150, protein: 8, carbs: 12, fat: 8, isIndonesian: true },
  { name: 'Oatmeal', nameEn: 'Oatmeal', category: 'karbo', servingLabel: '1 porsi (40g kering)', servingGrams: 40, calories: 150, protein: 5, carbs: 27, fat: 3, isIndonesian: false },
  { name: 'Dada Ayam Rebus', nameEn: 'Boiled Chicken Breast', category: 'protein', servingLabel: '100g', servingGrams: 100, calories: 165, protein: 31, carbs: 0, fat: 3.6, isIndonesian: true },
  { name: 'Whey Protein', nameEn: 'Whey Protein', category: 'supplement', servingLabel: '1 scoop (30g)', servingGrams: 30, calories: 120, protein: 24, carbs: 3, fat: 1.5, isIndonesian: false },
  { name: 'Sayur Bayam', nameEn: 'Spinach', category: 'vegetable', servingLabel: '1 porsi (100g)', servingGrams: 100, calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, isIndonesian: true },
  { name: 'Kangkung Tumis', nameEn: 'Sautéed Water Spinach', category: 'vegetable', servingLabel: '1 porsi (150g)', servingGrams: 150, calories: 90, protein: 3, carbs: 6, fat: 6, isIndonesian: true },
  { name: 'Es Teh Manis', nameEn: 'Sweet Iced Tea', category: 'drink', servingLabel: '1 gelas (250ml)', servingGrams: 250, calories: 90, protein: 0, carbs: 23, fat: 0, isIndonesian: true },
  { name: 'Kopi Susu Gula Aren', nameEn: 'Palm Sugar Milk Coffee', category: 'drink', servingLabel: '1 gelas (250ml)', servingGrams: 250, calories: 180, protein: 3, carbs: 26, fat: 7, isIndonesian: true },
];

const achievements = [
  { slug: 'first-workout', name: 'Langkah Pertama', description: 'Selesaikan sesi latihan pertama Anda.', category: 'workout', difficulty: 'easy', xpReward: 100, icon: 'footprints', criteria: { metric: 'workout_sessions', target: 1 } },
  { slug: 'workout-10', name: 'Ritme Terbentuk', description: 'Selesaikan 10 sesi latihan.', category: 'workout', difficulty: 'medium', xpReward: 250, icon: 'repeat', criteria: { metric: 'workout_sessions', target: 10 } },
  { slug: 'workout-50', name: 'Konsisten', description: 'Selesaikan 50 sesi latihan.', category: 'workout', difficulty: 'hard', xpReward: 600, icon: 'flame', criteria: { metric: 'workout_sessions', target: 50 } },
  { slug: 'workout-100', name: 'Disiplin Baja', description: 'Selesaikan 100 sesi latihan.', category: 'workout', difficulty: 'rare', xpReward: 1200, icon: 'crown', criteria: { metric: 'workout_sessions', target: 100 } },
  { slug: 'volume-10k', name: 'Beban Berat', description: 'Total volume latihan mencapai 10.000 kg.', category: 'strength', difficulty: 'medium', xpReward: 300, icon: 'barbell', criteria: { metric: 'total_volume', target: 10000 } },
  { slug: 'volume-100k', name: 'Kekuatan Sejati', description: 'Total volume latihan mencapai 100.000 kg.', category: 'strength', difficulty: 'rare', xpReward: 1000, icon: 'zap', criteria: { metric: 'total_volume', target: 100000 } },
  { slug: 'first-pr', name: 'Rekor Pertama', description: 'Catat personal record pertama.', category: 'strength', difficulty: 'easy', xpReward: 120, icon: 'medal', criteria: { metric: 'personal_records', target: 1 } },
  { slug: 'pr-10', name: 'Kolektor Rekor', description: 'Kumpulkan 10 personal record.', category: 'strength', difficulty: 'hard', xpReward: 500, icon: 'trophy', criteria: { metric: 'personal_records', target: 10 } },
  { slug: 'nutrition-7', name: 'Nutrisi Terjaga', description: 'Catat makanan selama 7 hari berbeda.', category: 'nutrition', difficulty: 'medium', xpReward: 200, icon: 'apple', criteria: { metric: 'nutrition_days', target: 7 } },
  { slug: 'nutrition-30', name: 'Pola Sehat', description: 'Catat makanan selama 30 hari berbeda.', category: 'nutrition', difficulty: 'hard', xpReward: 600, icon: 'salad', criteria: { metric: 'nutrition_days', target: 30 } },
  { slug: 'habit-10', name: 'Kebiasaan Baru', description: 'Selesaikan 10 pencatatan kebiasaan.', category: 'habit', difficulty: 'easy', xpReward: 150, icon: 'check-circle', criteria: { metric: 'habit_logs', target: 10 } },
  { slug: 'habit-100', name: 'Kebiasaan Kuat', description: 'Selesaikan 100 pencatatan kebiasaan.', category: 'habit', difficulty: 'hard', xpReward: 550, icon: 'sparkles', criteria: { metric: 'habit_logs', target: 100 } },
  { slug: 'streak-7', name: 'Tujuh Hari Berturut', description: 'Capai streak kebiasaan 7 hari.', category: 'habit', difficulty: 'medium', xpReward: 220, icon: 'calendar-check', criteria: { metric: 'habit_streak', target: 7 } },
  { slug: 'streak-30', name: 'Sebulan Konsisten', description: 'Capai streak kebiasaan 30 hari.', category: 'habit', difficulty: 'rare', xpReward: 900, icon: 'calendar-heart', criteria: { metric: 'habit_streak', target: 30 } },
];

async function main() {
  console.log('🌱 Seeding FitQuest database...');

  for (const focus of focuses) {
    await prisma.fitnessFocus.upsert({ where: { slug: focus.slug }, create: focus, update: focus });
  }
  console.log(`   ✓ ${focuses.length} fitness focuses`);

  for (const exercise of exercises) {
    await prisma.exercise.upsert({ where: { slug: exercise.slug }, create: exercise, update: exercise });
  }
  console.log(`   ✓ ${exercises.length} exercises`);

  for (const food of foods) {
    const existing = await prisma.foodItem.findFirst({ where: { name: food.name } });
    if (existing) {
      await prisma.foodItem.update({ where: { id: existing.id }, data: food });
    } else {
      await prisma.foodItem.create({ data: food });
    }
  }
  console.log(`   ✓ ${foods.length} foods`);

  for (const achievement of achievements) {
    await prisma.achievement.upsert({
      where: { slug: achievement.slug },
      create: achievement,
      update: achievement,
    });
  }
  console.log(`   ✓ ${achievements.length} achievements`);

  console.log('✅ Seed complete');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
