import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DaySummary, dayLabel, listDailyTotals, shiftDay, today } from '../lib/meals';
import { colors } from '../theme';
import { confirmAction, notify } from '../lib/dialog';

const PAGE = 30;

export default function HistoryScreen({ target, onClose, onOpenDay }: { target: number; onClose: () => void; onOpenDay: (day: string) => void }) {
  const [days, setDays] = useState<DaySummary[]>([]);
  const [span, setSpan] = useState(PAGE);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const to = today();
      setDays(await listDailyTotals(shiftDay(to, -(span - 1)), to));
    } catch (e) {
      notify('Chargement impossible', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [span]);
  useEffect(() => { load(); }, [load]);

  const avg = days.length ? Math.round(days.reduce((a, d) => a + d.kcal, 0) / days.length) : 0;
  const onTarget = days.filter((d) => d.kcal <= target).length;

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}><Text style={styles.link}>‹ Journal</Text></TouchableOpacity>
        <Text style={styles.title}>Historique</Text>
        <View style={{ width: 70 }} />
      </View>

      {days.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.muted}>Sur les {span} derniers jours ({days.length} jour{days.length > 1 ? 's' : ''} suivi{days.length > 1 ? 's' : ''})</Text>
          <Text style={styles.big}>{avg} kcal</Text>
          <Text style={styles.muted}>en moyenne par jour · objectif {target} kcal · {onTarget} jour{onTarget > 1 ? 's' : ''} dans l'objectif</Text>
        </View>
      )}

      {days.map((d) => {
        const over = d.kcal > target;
        return (
          <TouchableOpacity key={d.day} style={styles.card} onPress={() => onOpenDay(d.day)}>
            <View style={styles.row}>
              <Text style={styles.day}>{dayLabel(d.day)}</Text>
              <Text style={[styles.kcal, over && { color: colors.primary }]}>{Math.round(d.kcal)} kcal</Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.min(1, d.kcal / target) * 100}%` }, over && { backgroundColor: colors.primary }]} />
            </View>
            <Text style={styles.muted}>
              P {Math.round(d.protein_g)} g · G {Math.round(d.carbs_g)} g · L {Math.round(d.fat_g)} g · {d.count} aliment{d.count > 1 ? 's' : ''}
              {over ? ` · +${Math.round(d.kcal - target)} kcal` : ''}
            </Text>
          </TouchableOpacity>
        );
      })}

      {!days.length && !loading && (
        <Text style={[styles.muted, { textAlign: 'center', marginTop: 20 }]}>Aucun repas enregistré sur cette période.</Text>
      )}
      <TouchableOpacity onPress={() => setSpan((s) => s + PAGE)}>
        <Text style={[styles.link, { textAlign: 'center', marginTop: 8 }]}>Voir {PAGE} jours de plus</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 60, gap: 12, paddingBottom: 60 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 6 },
  big: { fontSize: 32, fontWeight: '800', color: colors.primary },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { color: colors.text, fontWeight: '700', fontSize: 16, textTransform: 'capitalize' },
  kcal: { color: colors.text, fontWeight: '800', fontSize: 16 },
  bar: { height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.muted },
  muted: { color: colors.muted },
  link: { color: colors.primary, fontSize: 16 },
});
