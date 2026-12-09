import type { EquipmentModality, Exercise, MuscleGroupCategory } from '../types/index.ts';
import type { Locale } from './i18n.ts';

const MUSCLE_EN: Record<string, string> = {
  Pectoral: 'Chest',
  'Pectoral superior': 'Upper Chest',
  'Pectoral inferior': 'Lower Chest',
  'Pectoral menor': 'Pec Minor',
  Hombro: 'Shoulders',
  'Deltoides anterior': 'Front Delts',
  'Deltoides lateral': 'Side Delts',
  'Deltoides posterior': 'Rear Delts',
  'Manguito rotador': 'Rotator Cuff',
  Trapecio: 'Traps',
  Trapecios: 'Traps',
  Espalda: 'Back',
  Dorsal: 'Lats',
  'Dorsal ancho': 'Lats',
  Dorsales: 'Lats',
  Romboides: 'Rhomboids',
  'Zona lumbar': 'Lower Back',
  'Cadena posterior': 'Posterior Chain',
  'Erectores espinales': 'Spinal Erectors',
  Bíceps: 'Biceps',
  Braquial: 'Brachialis',
  'Braquial anterior': 'Brachialis',
  'Cabeza corta': 'Short Head',
  Tríceps: 'Triceps',
  'Cabeza larga': 'Long Head',
  'Cabeza lateral': 'Lateral Head',
  'Cabeza lateral y medial': 'Lateral & Medial Head',
  Abdomen: 'Abs',
  'Recto abdominal': 'Rectus Abdominis',
  'Recto abdominal inferior': 'Lower Abs',
  Psoas: 'Hip Flexors',
  'Flexores de cadera': 'Hip Flexors',
  Core: 'Core',
  'Core rotacional': 'Rotational Core',
  Oblicuos: 'Obliques',
  'Oblicuos internos y externos': 'Obliques',
  Cuádriceps: 'Quads',
  'Recto femoral': 'Rectus Femoris',
  Isquiotibiales: 'Hamstrings',
  Aductores: 'Adductors',
  'Movilidad de cadera': 'Hip Mobility',
  Glúteo: 'Glutes',
  Glúteos: 'Glutes',
  'Glúteo mayor': 'Gluteus Maximus',
  'Glúteo medio': 'Gluteus Medius',
  'Glúteo menor': 'Gluteus Minimus',
  'Tensor de fascia lata': 'TFL',
  Gemelos: 'Calves',
  Gastronemios: 'Gastrocnemius',
  Sóleo: 'Soleus',
  Antebrazo: 'Forearms',
  'Extensores de muñeca': 'Wrist Extensors',
  'Flexores de muñeca': 'Wrist Flexors',
  'Flexores y extensores': 'Wrist Flexors & Extensors',
  Agarre: 'Grip',
  'Fuerza de agarre / Crush Grip': 'Crush Grip'
};

const MODALITY_EN: Record<EquipmentModality, string> = {
  'Peso Libre': 'Free Weights',
  Poleas: 'Cables',
  Máquinas: 'Machines'
};

interface ExerciseTranslation {
  name: string;
  equipment: string;
  description: string;
}

const EXERCISE_EN_BY_ID: Record<string, ExerciseTranslation> = {
  ex_001: { name: 'Flat Barbell Bench Press', equipment: 'Barbell & Flat Bench', description: 'Foundational compound press for pectoralis major hypertrophy and upper-body pushing strength.' },
  ex_002: { name: 'Incline Dumbbell Press', equipment: 'Dumbbells & Incline Bench', description: 'Targets the clavicular upper chest with a deep, joint-friendly range of motion.' },
  ex_003: { name: 'Flat or Incline Dumbbell Flyes', equipment: 'Dumbbells', description: 'Chest isolation focused on loaded eccentric stretch under control.' },
  ex_004: { name: 'High-to-Low Cable Crossover', equipment: 'Dual High Cable', description: 'Downward horizontal adduction emphasizing the lower costal chest fibers.' },
  ex_005: { name: 'Low-to-High Cable Crossover', equipment: 'Dual Low Cable', description: 'Upward adduction keeping constant tension across the upper clavicular chest.' },
  ex_006: { name: 'Standing Cable Chest Press', equipment: 'Mid Cable', description: 'Horizontal cable press allowing natural arm convergence at peak contraction.' },
  ex_007: { name: 'Seated Machine Chest Press', equipment: 'Selectorized Machine', description: 'Guided press path ideal for pushing close to failure with high stability.' },
  ex_008: { name: 'Pec-Deck Machine Fly', equipment: 'Pec-Deck Machine', description: 'Strict chest isolation with a smooth resistance profile into full contraction.' },
  ex_009: { name: 'Hammer Strength Incline Press', equipment: 'Plate-Loaded Incline Machine', description: 'Plate-loaded incline press with independent converging lever arms.' },
  ex_010: { name: 'Standing Barbell Overhead Press', equipment: 'Barbell', description: 'Core vertical press for front delts, triceps, and full-body bracing strength.' },
  ex_011: { name: 'Dumbbell Lateral Raises', equipment: 'Dumbbells', description: 'Shoulder abduction targeting lateral deltoid width and hypertrophy.' },
  ex_012: { name: 'Bent-Over Dumbbell Rear Delt Flyes', equipment: 'Dumbbells', description: 'Targets the posterior deltoids and upper-back scapular stabilizers.' },
  ex_013: { name: 'Single-Arm Low Cable Lateral Raise', equipment: 'Low Cable', description: 'Uniform cable tension from the very start of shoulder abduction.' },
  ex_014: { name: 'High Cable Rope Face Pull', equipment: 'High Cable & Rope', description: 'Shoulder joint health, external rotation, scapular retraction, and rear delts.' },
  ex_015: { name: 'Low Cable Front Raise', equipment: 'Low Cable & Straight Bar', description: 'Shoulder flexion keeping continuous tension on the anterior deltoid.' },
  ex_016: { name: 'Seated Machine Shoulder Press', equipment: 'Selectorized Machine', description: 'Guided vertical press with secure lumbar support for heavy progressive overload.' },
  ex_017: { name: 'Machine Lateral Raise', equipment: 'Lateral Raise Machine', description: 'Strict medial deltoid isolation minimizing forearm and trap takeover.' },
  ex_018: { name: 'Reverse Pec-Deck Fly', equipment: 'Reverse Pec-Deck Machine', description: 'Guided rear deltoid isolation with full chest support and stability.' },
  ex_019: { name: 'Bent-Over Barbell Row', equipment: 'Barbell', description: 'Primary free-weight builder for overall back thickness and upper-back density.' },
  ex_020: { name: 'Single-Arm Dumbbell Row', equipment: 'Dumbbell & Bench', description: 'Unilateral horizontal pull to balance asymmetries and maximize lat stretch.' },
  ex_021: { name: 'Conventional or Sumo Deadlift', equipment: 'Olympic Barbell', description: 'Foundational full-body hinge for total posterior chain strength.' },
  ex_022: { name: 'Wide or Close-Grip Lat Pulldown', equipment: 'High Cable (Lat Pulldown)', description: 'Essential vertical pull for lat width and upper-back control.' },
  ex_023: { name: 'Seated Low Cable Row', equipment: 'Low Cable & V-Handle', description: 'Horizontal row emphasizing mid-back density, rhomboids, and lats.' },
  ex_024: { name: 'Straight-Arm Cable Pulldown', equipment: 'High Cable & Bar/Rope', description: 'Direct lat isolation through shoulder extension without biceps fatigue.' },
  ex_025: { name: 'Hammer Strength Iso-Lateral Row', equipment: 'Plate-Loaded Row Machine', description: 'Chest-supported plate-loaded row removing lower-back fatigue.' },
  ex_026: { name: 'Plate-Loaded Pulldown Machine', equipment: 'Diverging Pulldown Machine', description: 'Biomechanically aligned diverging pull arc for strong lat contraction.' },
  ex_027: { name: 'Assisted Pull-Up Machine', equipment: 'Counterweighted Pull-Up Machine', description: 'Scalable bodyweight assistance for strict form and controlled hypertrophy volume.' },
  ex_028: { name: 'Standing Straight or EZ-Bar Curl', equipment: 'Straight or EZ-Bar', description: 'Foundational elbow flexor movement for biceps strength and size.' },
  ex_029: { name: 'Alternating Dumbbell Curl (Supinated)', equipment: 'Dumbbells', description: 'Active wrist supination for maximal biceps brachii recruitment.' },
  ex_030: { name: 'Preacher Curl (EZ-Bar or Dumbbell)', equipment: 'Preacher Bench & EZ-Bar', description: 'Eliminates momentum and overloads the lengthened position of the biceps.' },
  ex_031: { name: 'Low Cable Bar or Rope Curl', equipment: 'Low Cable', description: 'Constant mechanical tension through the entire curl arc.' },
  ex_032: { name: 'Supine Low Cable Curl', equipment: 'Low Cable & Bench/Floor', description: 'Removes body swing for strict scapular lock and biceps isolation.' },
  ex_033: { name: 'High Cable Overhead Curl', equipment: 'Dual High Cable', description: 'Abducted-arm cable curl emphasizing peak biceps contraction.' },
  ex_034: { name: 'Machine Preacher Curl', equipment: 'Selectorized Preacher Machine', description: 'Rigid arm pad support with a smooth, consistent resistance curve.' },
  ex_035: { name: 'Seated Plate-Loaded Biceps Curl', equipment: 'Articulated Biceps Machine', description: 'Guided converging curl path for high-output arm training.' },
  ex_036: { name: 'Lying EZ-Bar or Dumbbell Skull Crusher', equipment: 'EZ-Bar or Dumbbells & Flat Bench', description: 'Supine elbow extension heavily recruiting the long head of the triceps.' },
  ex_037: { name: 'Two-Hand Overhead Dumbbell Extension', equipment: 'Heavy Dumbbell', description: 'Deep overhead stretch emphasizing the triceps long head.' },
  ex_038: { name: 'Close-Grip Barbell Bench Press', equipment: 'Barbell & Flat Bench', description: 'Heavy compound pressing movement for triceps strength and lockout power.' },
  ex_039: { name: 'High Cable Rope Triceps Pushdown', equipment: 'High Cable & Rope', description: 'Allows spreading the rope at lockout for full lateral-head contraction.' },
  ex_040: { name: 'High Cable Straight or V-Bar Pushdown', equipment: 'High Cable & V-Bar', description: 'Stable grip for heavier triceps pushdown loading.' },
  ex_041: { name: 'Cable Overhead Katana Extension', equipment: 'Mid/Low Crossed Cable', description: 'Unilateral or bilateral overhead extension aligned with long-head fibers.' },
  ex_042: { name: 'Seated Machine Triceps Extension', equipment: 'Selectorized Triceps Machine', description: 'Controlled isolation ideal for heavy sets or drop-set finishers.' },
  ex_043: { name: 'Assisted Dip Machine', equipment: 'Assisted Dip Machine', description: 'Upright torso dip variation for progressive triceps overload.' },
  ex_044: { name: 'Weighted Floor Crunch', equipment: 'Plate or Dumbbell & Mat', description: 'Controlled spinal flexion with progressive chest loading.' },
  ex_045: { name: 'Lying Straight-Leg Raise', equipment: 'Flat Bench or Floor', description: 'Controlled pelvic curl targeting the lower rectus abdominis.' },
  ex_046: { name: 'Ab Wheel Rollout', equipment: 'Ab Wheel', description: 'High-demand anti-extension drill for total anterior core stability.' },
  ex_047: { name: 'Kneeling High Cable Rope Crunch', equipment: 'High Cable & Rope', description: 'Progressive loaded trunk flexion without excessive hip flexor takeover.' },
  ex_048: { name: 'Cable Woodchopper', equipment: 'Mid/High Cable & D-Handle', description: 'Rotational trunk power and oblique stability under constant cable tension.' },
  ex_049: { name: 'Low Cable Knee Raise', equipment: 'Low Cable & Ankle Straps', description: 'Added progressive resistance for lower-ab knee raises.' },
  ex_050: { name: 'Abdominal Crunch Machine', equipment: 'Selectorized Crunch Machine', description: 'Guided spinal flexion with precise incremental loading.' },
  ex_051: { name: 'Torso Rotation Machine', equipment: 'Torso Rotary Machine', description: 'Safe rotational isolation for internal and external obliques.' },
  ex_052: { name: 'Barbell Back Squat', equipment: 'Olympic Barbell & Rack', description: 'Foundational lower-body compound lift for quad hypertrophy and overall strength.' },
  ex_053: { name: 'Barbell Front Squat', equipment: 'Olympic Barbell & Rack', description: 'Upright torso squat driving greater quadriceps stimulus and core demand.' },
  ex_054: { name: 'Dumbbell or Barbell Lunges', equipment: 'Dumbbells or Barbell', description: 'Unilateral leg work building balance, stability, and lower-body hypertrophy.' },
  ex_055: { name: 'Low Cable Assisted Goblet Squat', equipment: 'Low Cable', description: 'Forward pull vector supporting deep knee flexion and upright posture.' },
  ex_056: { name: 'Low Cable Reverse Lunge', equipment: 'Low Cable & Belt/Handle', description: 'Continuous horizontal tension through both eccentric and concentric phases.' },
  ex_057: { name: 'Single-Leg Cable Knee Extension', equipment: 'Low Cable & Ankle Strap', description: 'Unilateral cable leg extension isolating the quadriceps through a free arc.' },
  ex_058: { name: 'Machine Leg Extension', equipment: 'Selectorized Leg Extension Machine', description: 'Direct quadriceps isolation peaking in the fully shortened position.' },
  ex_059: { name: '45-Degree Leg Press', equipment: '45-Degree Leg Press', description: 'High mechanical leg overload without axial spinal fatigue.' },
  ex_060: { name: 'Hack Squat Machine', equipment: 'Hack Squat Machine', description: 'Back-supported sled allowing deep knee flexion and maximum quad focus.' },
  ex_061: { name: 'Barbell or Dumbbell Romanian Deadlift', equipment: 'Barbell or Dumbbells', description: 'Primary hip hinge for loaded stretch hypertrophy of the hamstrings.' },
  ex_062: { name: 'Barbell Good Morning', equipment: 'Olympic Barbell', description: 'Loaded hip hinge strengthening hamstrings, glutes, and spinal erectors.' },
  ex_063: { name: 'Single-Leg Dumbbell Romanian Deadlift', equipment: 'Dumbbell', description: 'Unilateral hinge developing balance, hip stability, and hamstring strength.' },
  ex_064: { name: 'Standing Cable Leg Curl', equipment: 'Low Cable & Ankle Strap', description: 'Unilateral knee flexion with constant cable tension.' },
  ex_065: { name: 'Low Cable Romanian Deadlift', equipment: 'Low Cable & Bar', description: 'Diagonal pull vector maintaining tension through hip lockout.' },
  ex_066: { name: 'Low Cable Pull-Through (Hamstring Focus)', equipment: 'Low Cable & Rope', description: 'Joint-friendly hip hinge with minimal lower-back shear stress.' },
  ex_067: { name: 'Lying Leg Curl', equipment: 'Prone Leg Curl Machine', description: 'Prone knee flexion for full hamstring contraction.' },
  ex_068: { name: 'Seated Leg Curl', equipment: 'Seated Leg Curl Machine', description: 'Pre-stretched hip angle maximizing hamstring hypertrophy stimulus.' },
  ex_069: { name: '45-Degree Back Extension (Hamstring Focus)', equipment: '45-Degree Hyperextension Bench', description: 'Hip extension variation emphasizing hamstrings and glutes.' },
  ex_070: { name: 'Barbell or Dumbbell Sumo Squat', equipment: 'Barbell or Heavy Dumbbell', description: 'Wide externally rotated stance emphasizing adductors and glutes.' },
  ex_071: { name: 'Dumbbell Lateral Lunge', equipment: 'Dumbbells', description: 'Frontal-plane lunge stretching and strengthening the hip adductors.' },
  ex_072: { name: 'Cossack Squat', equipment: 'Bodyweight or Kettlebell', description: 'Deep unilateral frontal-plane squat for adductor strength and hip mobility.' },
  ex_073: { name: 'Low Cable Hip Adduction', equipment: 'Low Cable & Ankle Strap', description: 'Cross-body cable isolation targeting the inner-thigh adductors.' },
  ex_074: { name: 'Seated Hip Adduction Machine', equipment: 'Selectorized Adductor Machine', description: 'Stable biomechanical isolation for progressive adductor loading.' },
  ex_075: { name: 'Barbell Hip Thrust', equipment: 'Barbell & Padded Bench', description: 'High-load hip extension delivering peak concentric glute activation.' },
  ex_076: { name: 'Dumbbell Bulgarian Split Squat', equipment: 'Dumbbells & Bench', description: 'Rear-foot-elevated split squat with slight forward lean for deep glute stretch.' },
  ex_077: { name: 'Dumbbell Box Step-Up', equipment: 'Dumbbells & Plyo Box', description: 'Unilateral vertical drive emphasizing hip extension on the working leg.' },
  ex_078: { name: 'Low Cable Glute Kickback', equipment: 'Low Cable & Ankle Strap', description: 'Controlled hip extension with uniform tension throughout the stroke.' },
  ex_079: { name: 'Low Cable Lateral Hip Abduction', equipment: 'Low Cable & Ankle Strap', description: 'Strengthens gluteus medius and minimus for lateral pelvic stability.' },
  ex_080: { name: 'Low Cable Pull-Through (Glute Focus)', equipment: 'Low Cable & Rope', description: 'Hip hinge peaking in full glute lockout contraction.' },
  ex_081: { name: 'Plate-Loaded Hip Thrust Machine', equipment: 'Hip Thrust Machine', description: 'Fast setup and locked-in stability for heavy hip thrusting.' },
  ex_082: { name: 'Seated Hip Abduction Machine', equipment: 'Selectorized Abductor Machine', description: 'Direct isolation for gluteus medius and upper glute development.' },
  ex_083: { name: 'Glute Kickback Machine', equipment: 'Glute Kickback Machine', description: 'Guided hip extension path for peak gluteus maximus contraction.' },
  ex_084: { name: 'Single-Leg Standing Dumbbell Calf Raise', equipment: 'Dumbbell & Step/Block', description: 'Unilateral calf raise through full dorsiflexion and plantarflexion.' },
  ex_085: { name: 'Donkey Calf Raise', equipment: 'Step & Loaded Belt/Partner', description: '90-degree hip flexion placing extra stretch on the gastrocnemius.' },
  ex_086: { name: 'Seated Barbell Calf Raise', equipment: 'Barbell, Pad & Bench', description: 'Bent-knee position isolating the soleus muscle.' },
  ex_087: { name: 'Low Cable Standing Calf Raise', equipment: 'Low Cable & Belt/Handle', description: 'Continuous vertical cable load on a raised block.' },
  ex_088: { name: 'Standing Machine Calf Raise', equipment: 'Standing Calf Machine', description: 'Shoulder-padded full-range calf raise with controlled bottom pause.' },
  ex_089: { name: 'Seated Machine Calf Raise', equipment: 'Seated Soleus Machine', description: 'Thigh-padded machine isolating the soleus.' },
  ex_090: { name: 'Leg Press Calf Raise', equipment: '45-Degree Leg Press', description: 'High stability for heavy straight-leg calf loading.' },
  ex_091: { name: 'Reverse Barbell or Dumbbell Wrist Curl', equipment: 'Barbell or Dumbbells', description: 'Builds forearm extensors and wrist joint stability.' },
  ex_092: { name: 'Barbell Wrist Curl', equipment: 'Barbell & Bench', description: 'Builds forearm flexors and lower-arm thickness.' },
  ex_093: { name: 'Heavy Dumbbell Farmer’s Walk', equipment: 'Heavy Dumbbells or Farmer Handles', description: 'Isometric grip strength, upper-back bracing, and core stability.' },
  ex_094: { name: 'Low Cable Wrist Curl', equipment: 'Low Cable & Short Bar', description: 'Constant cable tension through wrist flexion.' },
  ex_095: { name: 'Low Cable Reverse Wrist Curl', equipment: 'Low Cable & Short Bar', description: 'Uniform cable tension targeting wrist extensors.' },
  ex_096: { name: 'Cable Wrist Roller', equipment: 'Low Cable or Wrist Roller', description: 'Continuous rotational resistance for both forearm flexors and extensors.' },
  ex_097: { name: 'Forearm Wrist Machine', equipment: 'Forearm Machine', description: 'Guided wrist flexion and extension with fine load increments.' },
  ex_098: { name: 'Hand Gripper / Crush Grip Press', equipment: 'Hand Gripper / Grip Machine', description: 'Develops crushing grip strength across the hand and fingers.' }
};

const EXERCISE_EN_BY_SPANISH_NAME = new Map<string, ExerciseTranslation>();

export function registerExerciseCatalogLookup(exercises: readonly Exercise[]): void {
  if (EXERCISE_EN_BY_SPANISH_NAME.size > 0) return;
  for (const ex of exercises) {
    const tr = EXERCISE_EN_BY_ID[ex.id];
    if (tr) EXERCISE_EN_BY_SPANISH_NAME.set(ex.name.toLowerCase(), tr);
  }
}

export function translateMuscle(muscle: MuscleGroupCategory | string, locale: Locale): string {
  if (locale === 'es') return muscle;
  return MUSCLE_EN[muscle] ?? muscle;
}

export function translateModality(modality: EquipmentModality, locale: Locale): string {
  if (locale === 'es') return modality;
  return MODALITY_EN[modality] ?? modality;
}

export function translateExercise(exercise: Exercise, locale: Locale): ExerciseTranslation {
  if (locale === 'es') {
    return { name: exercise.name, equipment: exercise.equipment, description: exercise.description };
  }
  const byId = EXERCISE_EN_BY_ID[exercise.id];
  if (byId) return byId;
  const byName = EXERCISE_EN_BY_SPANISH_NAME.get(exercise.name.toLowerCase());
  if (byName) return byName;
  return { name: exercise.name, equipment: exercise.equipment, description: exercise.description };
}

export function translateExerciseName(name: string, locale: Locale, exerciseId?: string): string {
  if (locale === 'es') return name;
  if (exerciseId && EXERCISE_EN_BY_ID[exerciseId]) {
    return EXERCISE_EN_BY_ID[exerciseId].name;
  }
  return EXERCISE_EN_BY_SPANISH_NAME.get(name.toLowerCase())?.name ?? name;
}

export function getExerciseSearchText(exercise: Exercise): string {
  const en = EXERCISE_EN_BY_ID[exercise.id];
  const primaryEn = MUSCLE_EN[exercise.primary_muscle] ?? '';
  const modalityEn = MODALITY_EN[exercise.modality] ?? '';
  return `${exercise.name} ${exercise.equipment} ${exercise.primary_muscle} ${exercise.modality} ${en?.name ?? ''} ${en?.equipment ?? ''} ${primaryEn} ${modalityEn}`.toLowerCase();
}
