import { supabase } from './supabase';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Source = 'text' | 'photo' | 'voice' | 'recipe';

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  snack: 'Collation',
};

export interface FoodItem {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence?: 'high' | 'medium' | 'low';
}

export interface MealEntry extends FoodItem {
  id: string;
  meal: MealType;
  eaten_on: string;
  source: Source;
}

/** Date locale du téléphone au format AAAA-MM-JJ. */
export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Repas proposé par défaut selon l'heure. */
export function defaultMeal(d = new Date()): MealType {
  const h = d.getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}

/** Recalcule les valeurs d'un aliment quand on change son poids. */
export function scaleItem(item: FoodItem, grams: number): FoodItem {
  if (!(item.grams > 0) || !(grams >= 0)) return { ...item, grams };
  const r = grams / item.grams;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    ...item,
    grams,
    kcal: Math.round(item.kcal * r),
    protein_g: round1(item.protein_g * r),
    carbs_g: round1(item.carbs_g * r),
    fat_g: round1(item.fat_g * r),
  };
}

export function totals(items: Pick<FoodItem, 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>[]) {
  return items.reduce(
    (t, i) => ({
      kcal: t.kcal + Number(i.kcal),
      protein_g: t.protein_g + Number(i.protein_g),
      carbs_g: t.carbs_g + Number(i.carbs_g),
      fat_g: t.fat_g + Number(i.fat_g),
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export async function analyzeMeal(input: { text?: string; imageBase64?: string; mediaType?: string }) {
  const { data, error } = await supabase.functions.invoke('analyze-meal', { body: input });
  if (error) {
    let message = "L'analyse a échoué. Vérifie ta connexion et réessaie.";
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch {}
    throw new Error(message);
  }
  return data as { items: FoodItem[]; note: string };
}

export async function addEntries(items: FoodItem[], meal: MealType, source: Source, day = today()) {
  const rows = items.map((i) => ({
    name: i.name.slice(0, 200),
    grams: i.grams,
    kcal: Math.max(0, Math.round(i.kcal)),
    protein_g: Math.max(0, i.protein_g),
    carbs_g: Math.max(0, i.carbs_g),
    fat_g: Math.max(0, i.fat_g),
    meal,
    source,
    eaten_on: day,
  }));
  const { error } = await supabase.from('meal_entries').insert(rows);
  if (error) throw new Error(error.message);
}

export async function listDay(day = today()): Promise<MealEntry[]> {
  const { data, error } = await supabase
    .from('meal_entries')
    .select('id, name, grams, kcal, protein_g, carbs_g, fat_g, meal, eaten_on, source')
    .eq('eaten_on', day)
    .order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    ...r,
    grams: Number(r.grams),
    kcal: Number(r.kcal),
    protein_g: Number(r.protein_g),
    carbs_g: Number(r.carbs_g),
    fat_g: Number(r.fat_g),
  })) as MealEntry[];
}

export async function deleteEntry(id: string) {
  const { error } = await supabase.from('meal_entries').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function updateEntry(id: string, item: FoodItem) {
  const { error } = await supabase
    .from('meal_entries')
    .update({
      name: item.name.slice(0, 200),
      grams: item.grams,
      kcal: Math.max(0, Math.round(item.kcal)),
      protein_g: Math.max(0, item.protein_g),
      carbs_g: Math.max(0, item.carbs_g),
      fat_g: Math.max(0, item.fat_g),
    })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * Nouvelles valeurs d'un aliment modifié : simple règle de trois si seul le
 * poids change, nouvelle analyse par Claude si l'aliment lui-même change.
 */
export async function recomputeItem(old: FoodItem, name: string, grams: number): Promise<FoodItem> {
  const cleanName = name.trim();
  if (cleanName.toLowerCase() === old.name.trim().toLowerCase()) {
    return { ...scaleItem(old, grams), name: cleanName };
  }
  const r = await analyzeMeal({ text: `${grams} g de ${cleanName}` });
  if (!r.items.length) throw new Error(r.note || "Aliment non reconnu.");
  const t = totals(r.items);
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return { name: cleanName, grams, kcal: Math.round(t.kcal), protein_g: round1(t.protein_g), carbs_g: round1(t.carbs_g), fat_g: round1(t.fat_g) };
}

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftDay(day: string, delta: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + delta);
  return today(d);
}

/** « Aujourd'hui », « Hier », ou « mardi 8 décembre ». */
export function dayLabel(day: string): string {
  const t = today();
  if (day === t) return "Aujourd'hui";
  if (day === shiftDay(t, -1)) return 'Hier';
  const d = parseDay(day);
  const year = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

export interface DaySummary { day: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number; count: number }

/** Totaux par jour sur une période (jours sans repas exclus), du plus récent au plus ancien. */
export async function listDailyTotals(from: string, to: string): Promise<DaySummary[]> {
  const { data, error } = await supabase
    .from('meal_entries')
    .select('eaten_on, kcal, protein_g, carbs_g, fat_g')
    .gte('eaten_on', from)
    .lte('eaten_on', to)
    .limit(5000);
  if (error) throw new Error(error.message);
  const map = new Map<string, DaySummary>();
  for (const r of data ?? []) {
    const s = map.get(r.eaten_on) ?? { day: r.eaten_on, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, count: 0 };
    s.kcal += Number(r.kcal); s.protein_g += Number(r.protein_g); s.carbs_g += Number(r.carbs_g); s.fat_g += Number(r.fat_g); s.count++;
    map.set(r.eaten_on, s);
  }
  return [...map.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}
