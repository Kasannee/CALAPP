import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { GOAL_LABELS, Profile, dailyTarget, macroTargets, tdee } from '../lib/nutrition';
import { colors } from '../theme';

export default function HomeScreen({ profile, onEditProfile }: { profile: Profile; onEditProfile: () => void }) {
  const target = dailyTarget(profile);
  const maintenance = Math.round(tdee(profile));
  const m = macroTargets(profile, target);

  return (
    <View style={styles.container}>
      <Text style={styles.hello}>Bonjour {profile.display_name} 👋</Text>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>Ton objectif quotidien</Text>
        <Text style={styles.big}>{target} kcal</Text>
        <Text style={styles.muted}>{GOAL_LABELS[profile.goal]} · maintien estimé à {maintenance} kcal</Text>
        <View style={styles.macros}>
          <Macro label="Protéines" g={m.protein} />
          <Macro label="Glucides" g={m.carbs} />
          <Macro label="Lipides" g={m.fat} />
        </View>
      </View>
      <Text style={styles.muted}>La saisie des repas (texte, photo, audio) arrive à l'étape 2.</Text>
      <TouchableOpacity style={styles.button} onPress={onEditProfile}>
        <Text style={styles.buttonText}>Modifier mon profil</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => supabase.auth.signOut()}>
        <Text style={styles.link}>Se déconnecter</Text>
      </TouchableOpacity>
    </View>
  );
}

function Macro({ label, g }: { label: string; g: number }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{g} g</Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 72, backgroundColor: colors.bg, gap: 16 },
  hello: { fontSize: 26, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.border },
  cardLabel: { color: colors.muted, fontWeight: '600' },
  big: { fontSize: 40, fontWeight: '800', color: colors.primary, marginVertical: 4 },
  muted: { color: colors.muted },
  macros: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 16 },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  link: { color: colors.primary, textAlign: 'center' },
});
