import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';
import { confirmAction, notify } from '../lib/dialog';

export default function AuthScreen() {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email || password.length < 8) {
      notify('Champs incomplets', 'Saisis ton e-mail et un mot de passe de 8 caractères minimum.');
      return;
    }
    setBusy(true);
    const { error } =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (error) notify('Oups', error.message);
    else if (mode === 'signUp') notify('Compte créé', 'Vérifie ta boîte mail pour confirmer ton adresse, puis connecte-toi.');
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.title}>CalApp</Text>
      <Text style={styles.subtitle}>{mode === 'signIn' ? 'Connexion' : 'Créer un compte'}</Text>
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" placeholder="E-mail" autoCapitalize="none" keyboardType="email-address"
        autoComplete="email" value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} placeholderTextColor={colors.muted} keyboardAppearance="dark" placeholder="Mot de passe" secureTextEntry
        autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'} value={password} onChangeText={setPassword} />
      <TouchableOpacity style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
        <Text style={styles.buttonText}>{mode === 'signIn' ? 'Se connecter' : "S'inscrire"}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
        <Text style={styles.link}>{mode === 'signIn' ? 'Pas encore de compte ? Inscris-toi' : 'Déjà un compte ? Connecte-toi'}</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  title: { fontSize: 36, fontWeight: '800', color: colors.primary, textAlign: 'center' },
  subtitle: { fontSize: 18, color: colors.text, textAlign: 'center', marginBottom: 24 },
  input: { backgroundColor: colors.surface, color: colors.text, borderRadius: 12, padding: 14, marginBottom: 12, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  button: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '700' },
  link: { color: colors.primary, textAlign: 'center', marginTop: 16 },
});
