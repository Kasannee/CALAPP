import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { FoodItem, MEAL_LABELS, MealType, Source, addEntries, dayLabel, today, analyzeMeal, defaultMeal, scaleItem, totals } from '../lib/meals';
import { colors } from '../theme';
import { confirmAction, notify } from '../lib/dialog';
import EditFoodModal from '../components/EditFoodModal';

type Mode = 'text' | 'photo' | 'voice';

export default function AddMealScreen({ day, onDone }: { day: string; onDone: (saved: boolean) => void }) {
  const [meal, setMeal] = useState<MealType>(defaultMeal());
  const [mode, setMode] = useState<Mode>('text');
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [items, setItems] = useState<FoodItem[] | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  async function pickPhoto(fromCamera: boolean) {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify('Autorisation refusée', "Autorise l'accès dans les réglages de l'iPhone pour utiliser les photos.");
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    // Réduit la photo avant l'envoi : plus rapide et moins cher.
    const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize({ width: 1024 }).renderAsync();
    const out = await ref.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    if (!out.base64) return;
    setPhoto({ uri: out.uri, base64: out.base64 });
    setItems(null);
  }

  async function analyze() {
    if (!text.trim() && !photo) {
      notify('Rien à analyser', mode === 'photo' ? 'Prends ou choisis une photo du plat.' : 'Décris ce que tu as mangé.');
      return;
    }
    setBusy(true);
    try {
      const r = await analyzeMeal(
        mode === 'photo' && photo ? { text, imageBase64: photo.base64, mediaType: 'image/jpeg' } : { text },
      );
      setItems(r.items);
      setNote(r.note);
      if (!r.items.length) notify('Aucun aliment trouvé', r.note || 'Essaie de préciser ta description.');
    } catch (e) {
      notify('Analyse impossible', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!items?.length) return;
    setBusy(true);
    try {
      const source: Source = mode === 'photo' && photo ? 'photo' : mode === 'voice' ? 'voice' : 'text';
      await addEntries(items, meal, source, day);
      onDone(true);
    } catch (e) {
      notify('Enregistrement impossible', (e as Error).message);
      setBusy(false);
    }
  }

  const t = items ? totals(items) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity onPress={() => onDone(false)}><Text style={styles.link}>Annuler</Text></TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.title}>Ajouter un repas</Text>
            {day !== today() && <Text style={{ color: colors.primary, fontWeight: '700' }}>{dayLabel(day)}</Text>}
          </View>
          <View style={{ width: 60 }} />
        </View>

        <View style={styles.row}>
          {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
            <Chip key={m} label={MEAL_LABELS[m]} on={meal === m} onPress={() => setMeal(m)} />
          ))}
        </View>

        <View style={styles.tabs}>
          {([['text', '✏️ Texte'], ['photo', '📷 Photo'], ['voice', '🎙️ Voix']] as [Mode, string][]).map(([m, label]) => (
            <TouchableOpacity key={m} style={[styles.tab, mode === m && styles.tabOn]}
              onPress={() => { setMode(m); setItems(null); if (m === 'voice') setTimeout(() => inputRef.current?.focus(), 100); }}>
              <Text style={[styles.tabText, mode === m && { color: colors.onPrimary }]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {mode === 'photo' && (
          <View style={{ gap: 10 }}>
            {photo && <Image source={{ uri: photo.uri }} style={styles.photo} />}
            <View style={styles.row}>
              <TouchableOpacity style={styles.secondary} onPress={() => pickPhoto(true)}><Text style={styles.secondaryText}>Prendre une photo</Text></TouchableOpacity>
              <TouchableOpacity style={styles.secondary} onPress={() => pickPhoto(false)}><Text style={styles.secondaryText}>Choisir dans la galerie</Text></TouchableOpacity>
            </View>
          </View>
        )}

        {mode === 'voice' && (
          <Text style={styles.hint}>Touche le micro 🎙️ en bas du clavier et dis ce que tu as mangé, par exemple « deux œufs brouillés et une tranche de pain complet ».</Text>
        )}

        <TextInput
          ref={inputRef}
          style={[styles.input, { minHeight: mode === 'photo' ? 50 : 100 }]}
          placeholder={mode === 'photo' ? 'Précision facultative (ex. « portion de 300 g »)' : 'Ex. 150 g de riz basmati, 120 g de blanc de poulet, 1 c. à s. d\'huile d\'olive'}
          placeholderTextColor={colors.muted} keyboardAppearance="dark" multiline value={text} onChangeText={setText}
        />

        <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={analyze} disabled={busy}>
          {busy && !items ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buttonText}>Calculer les calories</Text>}
        </TouchableOpacity>

        {items && items.length > 0 && t && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Résultat · {Math.round(t.kcal)} kcal</Text>
            {items.map((it, i) => (
              <View key={i} style={styles.item}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => setEditIndex(i)}>
                  <Text style={styles.itemName}>{it.name}{it.confidence === 'low' ? ' (estimation)' : ''}</Text>
                  <Text style={styles.muted}>{Math.round(it.kcal)} kcal · P {it.protein_g} g · G {it.carbs_g} g · L {it.fat_g} g · modifier</Text>
                </TouchableOpacity>
                <TextInput
                  key={`${it.name}-${it.grams}`}
                  style={styles.grams} keyboardType="decimal-pad" keyboardAppearance="dark"
                  defaultValue={String(Math.round(it.grams))}
                  onEndEditing={(e) => {
                    const g = Number(e.nativeEvent.text.replace(',', '.'));
                    if (g >= 0) setItems(items.map((x, j) => (j === i ? scaleItem(x, g) : x)));
                  }}
                />
                <Text style={styles.muted}> g</Text>
                <TouchableOpacity onPress={() => setItems(items.filter((_, j) => j !== i))}>
                  <Text style={[styles.link, { marginLeft: 10 }]}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
            {!!note && <Text style={[styles.muted, { marginTop: 8 }]}>{note}</Text>}
            <TouchableOpacity style={[styles.button, { marginTop: 16 }, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
              <Text style={styles.buttonText}>Ajouter au journal ({MEAL_LABELS[meal]})</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
      <EditFoodModal
        item={editIndex !== null && items ? items[editIndex] : null}
        onCancel={() => setEditIndex(null)}
        onSave={(u) => { setItems(items!.map((x, j) => (j === editIndex ? u : x))); setEditIndex(null); }}
        onDelete={() => { setItems(items!.filter((_, j) => j !== editIndex)); setEditIndex(null); }}
      />
    </KeyboardAvoidingView>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={{ color: on ? colors.onPrimary : colors.text }}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 12, padding: 4, borderWidth: 1, borderColor: colors.border },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.text, fontWeight: '600' },
  hint: { color: colors.muted, lineHeight: 20 },
  photo: { width: '100%', height: 220, borderRadius: 12 },
  input: { backgroundColor: colors.surface, color: colors.text, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border, textAlignVertical: 'top' },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  secondary: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.primary },
  secondaryText: { color: colors.primary, fontWeight: '600', textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardTitle: { color: colors.primary, fontSize: 18, fontWeight: '800', marginBottom: 8 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemName: { color: colors.text, fontWeight: '600' },
  grams: { color: colors.text, backgroundColor: colors.bg, borderRadius: 8, borderWidth: 1, borderColor: colors.border, paddingVertical: 6, paddingHorizontal: 8, minWidth: 56, textAlign: 'right' },
  muted: { color: colors.muted, fontSize: 13 },
  link: { color: colors.primary, fontSize: 16 },
});
