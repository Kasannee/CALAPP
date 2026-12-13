import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { ACTIVITY_LABELS, Activity, GOAL_LABELS, Goal, Profile, Sex } from '../lib/nutrition';
import { colors } from '../theme';
import { confirmAction, notify } from '../lib/dialog';

interface Props {
  userId: string;
  initial: Profile | null;
  onSaved: (p: Profile) => void;
}

function Choice<T extends string>({ options, value, onChange }: { options: Record<T, string>; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: 8 }}>
      {(Object.keys(options) as T[]).map((k) => (
        <TouchableOpacity key={k} onPress={() => onChange(k)} style={[styles.choice, value === k && styles.choiceOn]}>
          <Text style={[styles.choiceText, value === k && { color: colors.onPrimary }]}>{options[k]}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export default function ProfileScreen({ userId, initial, onSaved }: Props) {
  const [name, setName] = useState(initial?.display_name ?? '');
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'female');
  const [birthYear, setBirthYear] = useState(initial ? String(initial.birth_year) : '');
  const [height, setHeight] = useState(initial ? String(initial.height_cm) : '');
  const [weight, setWeight] = useState(initial ? String(initial.weight_kg) : '');
  const [activity, setActivity] = useState<Activity>(initial?.activity ?? 'light');
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'maintain');
  const [busy, setBusy] = useState(false);

  const num = (s: string) => Number(s.replace(',', '.'));

  async function save() {
    const p: Profile = {
      display_name: name.trim(),
      sex,
      birth_year: num(birthYear),
      height_cm: num(height),
      weight_kg: num(weight),
      activity,
      goal,
    };
    const year = new Date().getFullYear();
    if (!p.display_name || !(p.birth_year > 1900 && p.birth_year <= year - 10) || !(p.height_cm >= 100 && p.height_cm <= 250) || !(p.weight_kg >= 25 && p.weight_kg <= 350)) {
      notify('Vérifie tes informations', 'Prénom, année de naissance, taille (cm) et poids (kg) sont nécessaires.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('profiles').upsert({ id: userId, ...p, updated_at: new Date().toISOString() });
    setBusy(false);
    if (error) notify('Enregistrement impossible', error.message);
    else onSaved(p);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Mon profil</Text>
      <Text style={styles.label}>Prénom</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" value={name} onChangeText={setName} placeholder="Cassandra" />
      <Text style={styles.label}>Sexe (pour le calcul du métabolisme)</Text>
      <Choice options={{ female: 'Femme', male: 'Homme' }} value={sex} onChange={setSex} />
      <Text style={styles.label}>Année de naissance</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" value={birthYear} onChangeText={setBirthYear} keyboardType="number-pad" placeholder="1990" />
      <Text style={styles.label}>Taille (cm)</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="165" />
      <Text style={styles.label}>Poids (kg)</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="60" />
      <Text style={styles.label}>Activité physique</Text>
      <Choice options={ACTIVITY_LABELS} value={activity} onChange={setActivity} />
      <Text style={styles.label}>Objectif</Text>
      <Choice options={GOAL_LABELS} value={goal} onChange={setGoal} />
      <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
        <Text style={styles.buttonText}>Enregistrer</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingTop: 64, backgroundColor: colors.bg },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted, marginTop: 16, marginBottom: 6 },
  input: { backgroundColor: colors.surface, color: colors.text, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  choice: { backgroundColor: colors.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  choiceOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontSize: 15, color: colors.text },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 28, marginBottom: 40 },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
});
