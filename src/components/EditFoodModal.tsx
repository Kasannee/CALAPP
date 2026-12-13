import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { FoodItem, recomputeItem, scaleItem } from '../lib/meals';
import { colors } from '../theme';
import { confirmAction, notify } from '../lib/dialog';

interface Props {
  item: FoodItem | null;
  onCancel: () => void;
  onSave: (updated: FoodItem) => Promise<void> | void;
  onDelete?: () => void;
}

/** Fenêtre pour modifier le nom ou le grammage d'un aliment, calories recalculées. */
export default function EditFoodModal({ item, onCancel, onSave, onDelete }: Props) {
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setGrams(String(Math.round(item.grams)));
    }
  }, [item]);

  if (!item) return null;
  const g = Number(grams.replace(',', '.'));
  const nameChanged = name.trim().toLowerCase() !== item.name.trim().toLowerCase();
  const preview = !nameChanged && g >= 0 ? scaleItem(item, g) : null;

  async function save() {
    if (!name.trim() || !(g > 0 && g <= 5000)) {
      notify('Vérifie', 'Indique un aliment et un poids entre 1 et 5000 g.');
      return;
    }
    setBusy(true);
    try {
      await onSave(await recomputeItem(item!, name, g));
    } catch (e) {
      notify('Modification impossible', (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Modifier l'aliment</Text>
          <Text style={styles.label}>Aliment</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={colors.muted} keyboardAppearance="dark" />
          <Text style={styles.label}>Poids (g)</Text>
          <TextInput style={styles.input} value={grams} onChangeText={setGrams} keyboardType="decimal-pad" keyboardAppearance="dark" />
          <Text style={styles.preview}>
            {preview
              ? `${Math.round(preview.kcal)} kcal · P ${preview.protein_g} g · G ${preview.carbs_g} g · L ${preview.fat_g} g`
              : 'Aliment modifié : les calories seront recalculées par Claude.'}
          </Text>
          <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={save} disabled={busy}>
            {busy ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.buttonText}>Enregistrer</Text>}
          </TouchableOpacity>
          <View style={styles.row}>
            {onDelete ? (
              <TouchableOpacity onPress={onDelete} disabled={busy}><Text style={styles.link}>Supprimer</Text></TouchableOpacity>
            ) : <View />}
            <TouchableOpacity onPress={onCancel} disabled={busy}><Text style={styles.muted}>Annuler</Text></TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.surface, padding: 20, paddingBottom: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: colors.border, gap: 8 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 4 },
  label: { color: colors.muted, fontWeight: '600', marginTop: 6 },
  input: { backgroundColor: colors.bg, color: colors.text, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  preview: { color: colors.primary, fontWeight: '700', marginVertical: 8 },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  link: { color: colors.primary, fontSize: 16 },
  muted: { color: colors.muted, fontSize: 16 },
});
