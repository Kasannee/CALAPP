import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View,
} from 'react-native';
import { FoodItem, MEAL_LABELS, MealType, analyzeMeal, defaultMeal, totals } from '../lib/meals';
import { Recipe, RecipeDraft, deleteRecipe, listRecipes, logRecipe, perServing, saveRecipe } from '../lib/recipes';
import EditFoodModal from '../components/EditFoodModal';
import { colors } from '../theme';

type View_ = { kind: 'list' } | { kind: 'detail'; recipe: Recipe } | { kind: 'edit'; draft: RecipeDraft };

export default function RecipesScreen({ onClose, onLogged }: { onClose: () => void; onLogged: () => void }) {
  const [view, setView] = useState<View_>({ kind: 'list' });
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setRecipes(await listRecipes()); }
    catch (e) { Alert.alert('Chargement impossible', (e as Error).message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (view.kind === 'edit') {
    return (
      <RecipeEditor
        draft={view.draft}
        onCancel={() => setView({ kind: 'list' })}
        onSaved={() => { setView({ kind: 'list' }); load(); }}
      />
    );
  }
  if (view.kind === 'detail') {
    return (
      <RecipeDetail
        recipe={view.recipe}
        onBack={() => setView({ kind: 'list' })}
        onEdit={() => setView({ kind: 'edit', draft: view.recipe })}
        onDeleted={() => { setView({ kind: 'list' }); load(); }}
        onLogged={onLogged}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}><Text style={styles.link}>‹ Journal</Text></TouchableOpacity>
          <Text style={styles.title}>Mes recettes</Text>
          <View style={{ width: 70 }} />
        </View>
        {recipes.map((r) => {
          const p = perServing(r);
          return (
            <TouchableOpacity key={r.id} style={styles.card} onPress={() => setView({ kind: 'detail', recipe: r })}>
              <Text style={styles.cardTitle}>{r.name}</Text>
              <Text style={styles.muted}>{p.kcal} kcal / portion · {r.servings} portion{r.servings > 1 ? 's' : ''}</Text>
            </TouchableOpacity>
          );
        })}
        {!recipes.length && !loading && (
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 20 }]}>Aucune recette pour l'instant. Crée ta première recette !</Text>
        )}
      </ScrollView>
      <TouchableOpacity style={styles.fab}
        onPress={() => setView({ kind: 'edit', draft: { name: '', servings: 4, ingredients: [], notes: '' } })}>
        <Text style={styles.fabText}>＋ Nouvelle recette</Text>
      </TouchableOpacity>
    </View>
  );
}

function RecipeDetail({ recipe, onBack, onEdit, onDeleted, onLogged }: {
  recipe: Recipe; onBack: () => void; onEdit: () => void; onDeleted: () => void; onLogged: () => void;
}) {
  const [portions, setPortions] = useState(1);
  const [meal, setMeal] = useState<MealType>(defaultMeal());
  const [busy, setBusy] = useState(false);
  const p = perServing(recipe);

  async function log() {
    setBusy(true);
    try { await logRecipe(recipe, portions, meal); onLogged(); }
    catch (e) { Alert.alert('Ajout impossible', (e as Error).message); setBusy(false); }
  }

  function confirmDelete() {
    Alert.alert('Supprimer la recette ?', recipe.name, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await deleteRecipe(recipe.id); onDeleted(); } catch (e) { Alert.alert('Suppression impossible', (e as Error).message); }
      } },
    ]);
  }

  const step = (d: number) => setPortions((n) => Math.min(20, Math.max(0.5, n + d)));

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}><Text style={styles.link}>‹ Recettes</Text></TouchableOpacity>
        <TouchableOpacity onPress={onEdit}><Text style={styles.link}>Modifier</Text></TouchableOpacity>
      </View>
      <Text style={styles.bigTitle}>{recipe.name}</Text>
      <View style={styles.card}>
        <Text style={styles.big}>{p.kcal} kcal</Text>
        <Text style={styles.muted}>par portion (~{p.grams} g) · P {p.protein_g} g · G {p.carbs_g} g · L {p.fat_g} g</Text>
        <Text style={[styles.muted, { marginTop: 4 }]}>Recette entière : {Math.round(totals(recipe.ingredients).kcal)} kcal pour {recipe.servings} portion{recipe.servings > 1 ? 's' : ''}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ajouter au journal</Text>
        <View style={[styles.row, { marginVertical: 10 }]}>
          {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
            <TouchableOpacity key={m} onPress={() => setMeal(m)} style={[styles.chip, meal === m && styles.chipOn]}>
              <Text style={{ color: meal === m ? colors.onPrimary : colors.text }}>{MEAL_LABELS[m]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepBtn} onPress={() => step(-0.5)}><Text style={styles.stepText}>−</Text></TouchableOpacity>
          <Text style={styles.stepValue}>{String(portions).replace('.', ',')} portion{portions > 1 ? 's' : ''} · {Math.round(p.kcal * portions)} kcal</Text>
          <TouchableOpacity style={styles.stepBtn} onPress={() => step(0.5)}><Text style={styles.stepText}>＋</Text></TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={log} disabled={busy}>
          <Text style={styles.buttonText}>Ajouter ({MEAL_LABELS[meal]})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ingrédients</Text>
        {recipe.ingredients.map((i, k) => (
          <View key={k} style={styles.line}>
            <Text style={styles.lineName}>{i.name} · {Math.round(i.grams)} g</Text>
            <Text style={styles.lineKcal}>{Math.round(i.kcal)}</Text>
          </View>
        ))}
      </View>
      {!!recipe.notes && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Préparation</Text>
          <Text style={{ color: colors.text, lineHeight: 22 }}>{recipe.notes}</Text>
        </View>
      )}
      <TouchableOpacity onPress={confirmDelete}><Text style={[styles.muted, { textAlign: 'center', marginTop: 8 }]}>Supprimer la recette</Text></TouchableOpacity>
    </ScrollView>
  );
}

function RecipeEditor({ draft, onCancel, onSaved }: { draft: RecipeDraft; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(draft.name);
  const [servings, setServings] = useState(String(draft.servings));
  const [ingredients, setIngredients] = useState<FoodItem[]>(draft.ingredients);
  const [notes, setNotes] = useState(draft.notes ?? '');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const s = Math.max(1, Math.round(Number(servings.replace(',', '.')) || 1));
  const p = perServing({ ingredients, servings: s });

  async function analyze() {
    if (!input.trim()) return;
    setBusy(true);
    try {
      const r = await analyzeMeal({ text: input });
      if (!r.items.length) Alert.alert('Aucun ingrédient trouvé', r.note || 'Précise la liste.');
      setIngredients((list) => [...list, ...r.items]);
      setInput('');
    } catch (e) {
      Alert.alert('Analyse impossible', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!name.trim()) return Alert.alert('Nom manquant', 'Donne un nom à ta recette.');
    if (!ingredients.length) return Alert.alert('Aucun ingrédient', 'Ajoute au moins un ingrédient.');
    setBusy(true);
    try {
      await saveRecipe({ id: draft.id, name, servings: s, ingredients, notes });
      onSaved();
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity onPress={onCancel}><Text style={styles.link}>Annuler</Text></TouchableOpacity>
          <Text style={styles.title}>{draft.id ? 'Modifier' : 'Nouvelle recette'}</Text>
          <TouchableOpacity onPress={save} disabled={busy}><Text style={[styles.link, { fontWeight: '800' }]}>Enregistrer</Text></TouchableOpacity>
        </View>

        <Text style={styles.label}>Nom</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Ex. Curry de poulet"
          placeholderTextColor={colors.muted} keyboardAppearance="dark" />
        <Text style={styles.label}>Nombre de portions</Text>
        <TextInput style={styles.input} value={servings} onChangeText={setServings} keyboardType="number-pad" keyboardAppearance="dark" />

        <Text style={styles.label}>Ajouter des ingrédients</Text>
        <TextInput style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline value={input} onChangeText={setInput}
          placeholder={'Ex. 600 g de blanc de poulet, 400 ml de lait de coco, 1 oignon, 2 c. à s. de curry, 300 g de riz basmati cru'}
          placeholderTextColor={colors.muted} keyboardAppearance="dark" />
        <TouchableOpacity style={[styles.secondary, busy && { opacity: 0.6 }]} onPress={analyze} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.secondaryText}>Analyser et ajouter</Text>}
        </TouchableOpacity>

        {ingredients.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{p.kcal} kcal / portion</Text>
            <Text style={[styles.muted, { marginBottom: 6 }]}>Total {Math.round(totals(ingredients).kcal)} kcal · touche un ingrédient pour le modifier</Text>
            {ingredients.map((i, k) => (
              <TouchableOpacity key={k} style={styles.line} onPress={() => setEditIndex(k)}>
                <Text style={styles.lineName}>{i.name} · {Math.round(i.grams)} g</Text>
                <Text style={styles.lineKcal}>{Math.round(i.kcal)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={styles.label}>Préparation (facultatif)</Text>
        <TextInput style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]} multiline value={notes} onChangeText={setNotes}
          placeholder="Étapes de la recette…" placeholderTextColor={colors.muted} keyboardAppearance="dark" />
        <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
          <Text style={styles.buttonText}>Enregistrer la recette</Text>
        </TouchableOpacity>
      </ScrollView>
      <EditFoodModal
        item={editIndex !== null ? ingredients[editIndex] ?? null : null}
        onCancel={() => setEditIndex(null)}
        onSave={(u) => { setIngredients((l) => l.map((x, j) => (j === editIndex ? u : x))); setEditIndex(null); }}
        onDelete={() => { setIngredients((l) => l.filter((_, j) => j !== editIndex)); setEditIndex(null); }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60, gap: 12, paddingBottom: 120 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  bigTitle: { fontSize: 26, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.primary, fontSize: 17, fontWeight: '800' },
  big: { fontSize: 34, fontWeight: '800', color: colors.primary },
  muted: { color: colors.muted },
  label: { color: colors.muted, fontWeight: '600', marginTop: 6 },
  input: { backgroundColor: colors.surface, color: colors.text, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.primary, fontSize: 22, fontWeight: '700' },
  stepValue: { color: colors.text, fontWeight: '700' },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  lineName: { color: colors.text, flex: 1, marginRight: 8 },
  lineKcal: { color: colors.text, fontWeight: '700' },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  secondary: { borderRadius: 12, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.primary },
  secondaryText: { color: colors.primary, fontWeight: '700' },
  link: { color: colors.primary, fontSize: 16 },
  fab: { position: 'absolute', left: 20, right: 20, bottom: 34, backgroundColor: colors.primary, borderRadius: 16, padding: 18, alignItems: 'center' },
  fabText: { color: colors.onPrimary, fontSize: 17, fontWeight: '800' },
});
