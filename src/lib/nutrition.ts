export type Sex = 'female' | 'male';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Goal = 'lose' | 'maintain' | 'gain';

export interface Profile {
  display_name: string;
  sex: Sex;
  birth_year: number;
  height_cm: number;
  weight_kg: number;
  activity: Activity;
  goal: Goal;
}

export const ACTIVITY_LABELS: Record<Activity, string> = {
  sedentary: 'Sédentaire (peu ou pas de sport)',
  light: 'Légère (1 à 3 séances/semaine)',
  moderate: 'Modérée (3 à 5 séances/semaine)',
  active: 'Active (6 à 7 séances/semaine)',
  very_active: 'Très active (travail physique + sport)',
};

export const GOAL_LABELS: Record<Goal, string> = {
  lose: 'Perdre du poids',
  maintain: 'Maintenir mon poids',
  gain: 'Prendre du poids',
};

const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

// Perte ≈ 0,5 kg/semaine, prise ≈ 0,25 kg/semaine.
const GOAL_DELTA: Record<Goal, number> = { lose: -500, maintain: 0, gain: 300 };

/** Métabolisme de base, formule de Mifflin-St Jeor (kcal/jour). */
export function bmr(p: Pick<Profile, 'sex' | 'birth_year' | 'height_cm' | 'weight_kg'>, year = new Date().getFullYear()): number {
  const age = year - p.birth_year;
  const base = 10 * p.weight_kg + 6.25 * p.height_cm - 5 * age;
  return base + (p.sex === 'male' ? 5 : -161);
}

/** Dépense énergétique totale quotidienne (kcal/jour). */
export function tdee(p: Profile, year?: number): number {
  return bmr(p, year) * ACTIVITY_FACTORS[p.activity];
}

/** Objectif calorique quotidien, jamais sous un plancher de sécurité. */
export function dailyTarget(p: Profile, year?: number): number {
  const floor = p.sex === 'male' ? 1500 : 1200;
  return Math.round(Math.max(floor, tdee(p, year) + GOAL_DELTA[p.goal]));
}

/** Répartition indicative des macronutriments (grammes/jour). */
export function macroTargets(p: Profile, kcal: number) {
  const protein = Math.round((p.goal === 'maintain' ? 1.4 : 1.8) * p.weight_kg);
  const fat = Math.round((kcal * 0.3) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}
