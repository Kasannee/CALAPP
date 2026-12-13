import { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { GOAL_LABELS, Profile, dailyTarget, macroTargets } from '../lib/nutrition';
import { MEAL_LABELS, MealEntry, MealType, dayLabel, deleteEntry, listDay, shiftDay, today, totals, updateEntry } from '../lib/meals';
import EditFoodModal from '../components/EditFoodModal';
import { colors } from '../theme';

interface Props {
  profile: Profile;
  refreshKey: number;
  day: string;
  onChangeDay: (day: string) => void;
  onOpenHistory: () => void;
  onEditProfile: () => void;
  onAddMeal: () => void;
  onOpenRecipes: () => void;
}

export default function HomeScreen({ profile, refreshKey, day, onChangeDay, onOpenHistory, onEditProfile, onAddMeal, onOpenRecipes }: Props) {
  const target = dailyTarget(profile);
  const m = macroTargets(profile, target);
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<MealEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await listDay(day));
    } catch (e) {
      Alert.alert('Chargement impossible', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [day]);

  useEffect(() => { load(); }, [load, refreshKey]);
  const isToday = day === today();

  const t = totals(entries);
  const eaten = Math.round(t.kcal);
  const left = target - eaten;
  const pct = Math.min(1, eaten / target);

  function confirmDelete(e: MealEntry) {
    Alert.alert('Supprimer ?', `${e.name} (${Math.round(e.kcal)} kcal)`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => { await deleteEntry(e.id).catch(() => {}); load(); } },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}>
        <View style={styles.header}>
          <Text style={styles.hello}>Bonjour {profile.display_name}</Text>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <TouchableOpacity onPress={onOpenRecipes}><Text style={styles.link}>Recettes</Text></TouchableOpacity>
            <TouchableOpacity onPress={onEditProfile}><Text style={styles.link}>Profil</Text></TouchableOpacity>
          </View>
        </View>

        <View style={styles.dayNav}>
          <TouchableOpacity style={styles.dayArrow} onPress={() => onChangeDay(shiftDay(day, -1))}>
            <Text style={styles.dayArrowText}>‹</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onOpenHistory} style={{ alignItems: 'center' }}>
            <Text style={styles.dayTitle}>{dayLabel(day)}</Text>
            <Text style={styles.muted}>{isToday ? 'Voir l\'historique' : 'Historique'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.dayArrow, isToday && { opacity: 0.25 }]} disabled={isToday}
            onPress={() => onChangeDay(shiftDay(day, 1))}>
            <Text style={styles.dayArrowText}>›</Text>
          </TouchableOpacity>
        </View>
        {!isToday && (
          <TouchableOpacity onPress={() => onChangeDay(today())}>
            <Text style={[styles.link, { textAlign: 'center' }]}>Revenir à aujourd'hui</Text>
          </TouchableOpacity>
        )}

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Objectif {target} kcal ({GOAL_LABELS[profile.goal].toLowerCase()})</Text>
          <Text style={[styles.big, left < 0 && { color: colors.text }]}>
            {left >= 0 ? `${left} kcal` : `+${-left} kcal`}
          </Text>
          <Text style={styles.muted}>{left >= 0 ? 'restantes' : "au-dessus de l'objectif"} · {eaten} kcal consommées</Text>
          <View style={styles.bar}><View style={[styles.barFill, { width: `${pct * 100}%` }]} /></View>
          <View style={styles.macros}>
            <Macro label="Protéines" got={t.protein_g} goal={m.protein} />
            <Macro label="Glucides" got={t.carbs_g} goal={m.carbs} />
            <Macro label="Lipides" got={t.fat_g} goal={m.fat} />
          </View>
        </View>

        {(Object.keys(MEAL_LABELS) as MealType[]).map((meal) => {
          const list = entries.filter((e) => e.meal === meal);
          if (!list.length) return null;
          return (
            <View key={meal} style={styles.card}>
              <Text style={styles.mealTitle}>{MEAL_LABELS[meal]} · {Math.round(totals(list).kcal)} kcal</Text>
              {list.map((e) => (
                <TouchableOpacity key={e.id} onPress={() => setEditing(e)} onLongPress={() => confirmDelete(e)} style={styles.entry}>
                  <Text style={styles.entryName}>{e.name}{e.grams ? ` · ${Math.round(e.grams)} g` : ''}</Text>
                  <Text style={styles.entryKcal}>{Math.round(e.kcal)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          );
        })}
        {!entries.length && !loading && (
          <Text style={[styles.muted, { textAlign: 'center' }]}>{isToday ? "Rien de noté aujourd'hui. Ajoute ton premier repas !" : 'Aucun repas enregistré ce jour-là.'}</Text>
        )}
        {!!entries.length && <Text style={[styles.muted, { textAlign: 'center' }]}>Touche un aliment pour le modifier, appui long pour le supprimer.</Text>}

        <TouchableOpacity onPress={() => supabase.auth.signOut()}>
          <Text style={[styles.muted, { textAlign: 'center', marginTop: 12 }]}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>

      <EditFoodModal
        item={editing}
        onCancel={() => setEditing(null)}
        onSave={async (u) => { await updateEntry(editing!.id, u); setEditing(null); load(); }}
        onDelete={() => { const e = editing!; setEditing(null); confirmDelete(e); }}
      />

      <TouchableOpacity style={styles.fab} onPress={onAddMeal}>
        <Text style={styles.fabText}>＋ Ajouter un repas{isToday ? '' : ` (${dayLabel(day)})`}</Text>
      </TouchableOpacity>
    </View>
  );
}

function Macro({ label, got, goal }: { label: string; got: number; goal: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{Math.round(got)} / {goal} g</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 64, gap: 14, paddingBottom: 120 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hello: { fontSize: 24, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: colors.border },
  cardLabel: { color: colors.muted, fontWeight: '600' },
  big: { fontSize: 40, fontWeight: '800', color: colors.primary, marginTop: 4 },
  muted: { color: colors.muted },
  bar: { height: 8, backgroundColor: colors.border, borderRadius: 4, marginTop: 14, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: colors.primary },
  macros: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  mealTitle: { color: colors.primary, fontWeight: '800', marginBottom: 6 },
  entry: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  entryName: { color: colors.text, flex: 1, marginRight: 8 },
  entryKcal: { color: colors.text, fontWeight: '700' },
  link: { color: colors.primary, fontSize: 16 },
  dayNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayArrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  dayArrowText: { color: colors.primary, fontSize: 26, fontWeight: '700', marginTop: -2 },
  dayTitle: { color: colors.text, fontSize: 18, fontWeight: '800', textTransform: 'capitalize' },
  fab: { position: 'absolute', left: 20, right: 20, bottom: 34, backgroundColor: colors.primary, borderRadius: 16, padding: 18, alignItems: 'center' },
  fabText: { color: colors.onPrimary, fontSize: 17, fontWeight: '800' },
});
