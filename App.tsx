import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from './src/lib/supabase';
import type { Profile } from './src/lib/nutrition';
import AuthScreen from './src/screens/AuthScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import HomeScreen from './src/screens/HomeScreen';
import AddMealScreen from './src/screens/AddMealScreen';
import RecipesScreen from './src/screens/RecipesScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import { today } from './src/lib/meals';
import { dailyTarget } from './src/lib/nutrition';
import { colors } from './src/theme';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [recipes, setRecipes] = useState(false);
  const [history, setHistory] = useState(false);
  const [day, setDay] = useState(today());
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!supabaseConfigured) return setLoading(false);
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    supabase
      .from('profiles')
      .select('display_name, sex, birth_year, height_cm, weight_kg, activity, goal')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => {
        setProfile(data ? ({ ...data, height_cm: Number(data.height_cm), weight_kg: Number(data.weight_kg) } as Profile) : null);
        setLoading(false);
      });
  }, [session?.user.id]);

  let screen;
  if (!supabaseConfigured) {
    screen = (
      <View style={styles.center}>
        <Text style={styles.msg}>Configuration manquante : copie .env.example en .env et renseigne les clés Supabase.</Text>
      </View>
    );
  } else if (loading) {
    screen = <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  } else if (!session) {
    screen = <AuthScreen />;
  } else if (!profile || editing) {
    screen = (
      <ProfileScreen userId={session.user.id} initial={profile}
        onSaved={(p) => { setProfile(p); setEditing(false); }} />
    );
  } else if (history) {
    screen = (
      <HistoryScreen target={dailyTarget(profile)} onClose={() => setHistory(false)}
        onOpenDay={(d) => { setDay(d); setHistory(false); }} />
    );
  } else if (recipes) {
    screen = (
      <RecipesScreen onClose={() => setRecipes(false)}
        onLogged={() => { setRecipes(false); setDay(today()); setRefreshKey((k) => k + 1); }} />
    );
  } else if (adding) {
    screen = <AddMealScreen day={day} onDone={(saved) => { setAdding(false); if (saved) setRefreshKey((k) => k + 1); }} />;
  } else {
    screen = (
      <HomeScreen profile={profile} refreshKey={refreshKey} day={day} onChangeDay={setDay}
        onOpenHistory={() => setHistory(true)}
        onEditProfile={() => setEditing(true)} onAddMeal={() => setAdding(true)}
        onOpenRecipes={() => setRecipes(true)} />
    );
  }

  return (
    <>
      {screen}
      <StatusBar style="light" />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  msg: { textAlign: 'center', color: colors.text },
});
