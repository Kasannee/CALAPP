import { supabase } from './supabase';
import { FoodItem, MealType, addEntries, totals } from './meals';

export interface Recipe {
  id: string;
  name: string;
  servings: number;
  ingredients: FoodItem[];
  notes: string | null;
}

export type RecipeDraft = Omit<Recipe, 'id'> & { id?: string };

export function perServing(r: Pick<Recipe, 'ingredients' | 'servings'>) {
  const t = totals(r.ingredients);
  const s = Math.max(1, r.servings);
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const grams = r.ingredients.reduce((a, i) => a + Number(i.grams || 0), 0) / s;
  return { kcal: Math.round(t.kcal / s), protein_g: round1(t.protein_g / s), carbs_g: round1(t.carbs_g / s), fat_g: round1(t.fat_g / s), grams: Math.round(grams) };
}

export async function listRecipes(): Promise<Recipe[]> {
  const { data, error } = await supabase.from('recipes').select('id, name, servings, ingredients, notes').order('name');
  if (error) throw new Error(error.message);
  return (data ?? []) as Recipe[];
}

export async function saveRecipe(r: RecipeDraft): Promise<void> {
  const row = {
    name: r.name.trim().slice(0, 120),
    servings: Math.min(50, Math.max(1, Math.round(r.servings))),
    ingredients: r.ingredients,
    notes: r.notes?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const { error } = r.id
    ? await supabase.from('recipes').update(row).eq('id', r.id)
    : await supabase.from('recipes').insert(row);
  if (error) throw new Error(error.message);
}

export async function deleteRecipe(id: string) {
  const { error } = await supabase.from('recipes').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/** Ajoute `portions` portions de la recette au journal du jour. */
export async function logRecipe(r: Recipe, portions: number, meal: MealType) {
  const p = perServing(r);
  const label = portions === 1 ? '1 portion' : `${portions} portions`;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  await addEntries(
    [{
      name: `${r.name} (${label})`,
      grams: Math.round(p.grams * portions),
      kcal: Math.round(p.kcal * portions),
      protein_g: round1(p.protein_g * portions),
      carbs_g: round1(p.carbs_g * portions),
      fat_g: round1(p.fat_g * portions),
    }],
    meal,
    'recipe',
  );
}
