import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null); setBusy(true);
    try {
      const u = await login(email.trim(), password);
      if (u.role === 'clinic') router.replace('/(clinic)/dashboard');
      else router.replace('/(client)/explore');
    } catch (e: any) { setErr(e.message || 'Login failed'); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="back-button" onPress={() => router.back()} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.body}>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.sub}>Sign in to continue</Text>
            <View style={{ height: spacing.xl }} />
            <Text style={styles.label}>Email</Text>
            <TextInput testID="login-email-input" style={styles.input} value={email} onChangeText={setEmail}
              autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor={colors.textMuted} />
            <Text style={styles.label}>Password</Text>
            <TextInput testID="login-password-input" style={styles.input} value={password} onChangeText={setPassword}
              secureTextEntry placeholder="••••••••" placeholderTextColor={colors.textMuted} />
            {err && <Text testID="login-error" style={styles.err}>{err}</Text>}
            <TouchableOpacity testID="login-submit-button" style={styles.primary} onPress={submit} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Sign in</Text>}
            </TouchableOpacity>
            <TouchableOpacity testID="go-register-link" onPress={() => router.replace('/auth/register')} style={{ marginTop: spacing.lg, alignSelf: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '500' }}>New here? Create an account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  back: { padding: spacing.md },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, flex: 1 },
  title: { fontSize: 32, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 16, color: colors.textSub, marginTop: spacing.xs },
  label: { fontSize: 13, color: colors.textSub, marginTop: spacing.md, marginBottom: spacing.xs, fontWeight: '500' },
  input: { backgroundColor: colors.bgMuted, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 14, fontSize: 16, color: colors.text },
  err: { color: colors.error, marginTop: spacing.md },
  primary: { backgroundColor: colors.primary, borderRadius: radii.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.xl },
  primaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
