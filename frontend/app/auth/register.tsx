import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, Role } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [role, setRole] = useState<Role>('client');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null);
    if (!email || !password || !name) { setErr('Please fill all required fields'); return; }
    if (password.length < 6) { setErr('Password must be at least 6 characters'); return; }
    setBusy(true);
    try {
      const u = await register({ email: email.trim(), password, name: name.trim(), role,
        specialty: role === 'clinic' ? specialty : undefined,
        city: role === 'clinic' ? city : undefined,
        country: role === 'clinic' ? country : undefined });
      if (u.role === 'clinic') router.replace('/(clinic)/dashboard');
      else router.replace('/(client)/explore');
    } catch (e: any) { setErr(e.message || 'Registration failed'); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing.xxl }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="back-button" onPress={() => router.back()} style={styles.back}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.body}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.sub}>Choose your account type</Text>

            <View style={styles.roleRow}>
              <TouchableOpacity testID="role-client-button" style={[styles.roleBtn, role === 'client' && styles.roleActive]} onPress={() => setRole('client')}>
                <Ionicons name="person-outline" size={18} color={role === 'client' ? '#fff' : colors.text} />
                <Text style={[styles.roleText, role === 'client' && styles.roleTextActive]}>I am a Patient</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="role-clinic-button" style={[styles.roleBtn, role === 'clinic' && styles.roleActive]} onPress={() => setRole('clinic')}>
                <Ionicons name="medkit-outline" size={18} color={role === 'clinic' ? '#fff' : colors.text} />
                <Text style={[styles.roleText, role === 'clinic' && styles.roleTextActive]}>I am a Clinic</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>{role === 'clinic' ? 'Clinic name' : 'Full name'}</Text>
            <TextInput testID="register-name-input" style={styles.input} value={name} onChangeText={setName}
              placeholder={role === 'clinic' ? 'e.g. Bright Smile Dental' : 'e.g. Jane Doe'} placeholderTextColor={colors.textMuted} />

            <Text style={styles.label}>Email</Text>
            <TextInput testID="register-email-input" style={styles.input} value={email} onChangeText={setEmail}
              autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor={colors.textMuted} />

            <Text style={styles.label}>Password</Text>
            <TextInput testID="register-password-input" style={styles.input} value={password} onChangeText={setPassword}
              secureTextEntry placeholder="At least 6 characters" placeholderTextColor={colors.textMuted} />

            {role === 'clinic' && (
              <>
                <Text style={styles.label}>Specialty</Text>
                <TextInput testID="register-specialty-input" style={styles.input} value={specialty} onChangeText={setSpecialty}
                  placeholder="Dental, Physiotherapy, Dermatology…" placeholderTextColor={colors.textMuted} />
                <Text style={styles.label}>City</Text>
                <TextInput testID="register-city-input" style={styles.input} value={city} onChangeText={setCity}
                  placeholder="e.g. New York" placeholderTextColor={colors.textMuted} />
                <Text style={styles.label}>Country</Text>
                <TextInput testID="register-country-input" style={styles.input} value={country} onChangeText={setCountry}
                  placeholder="e.g. USA" placeholderTextColor={colors.textMuted} />
                <Text style={styles.trialNote}>🎁 Your first 2 months are free. Then $25/month.</Text>
              </>
            )}

            {err && <Text testID="register-error" style={styles.err}>{err}</Text>}

            <TouchableOpacity testID="register-submit-button" style={styles.primary} onPress={submit} disabled={busy}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Create account</Text>}
            </TouchableOpacity>

            <TouchableOpacity testID="go-login-link" onPress={() => router.replace('/auth/login')} style={{ marginTop: spacing.lg, alignSelf: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '500' }}>Have an account? Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  back: { padding: spacing.md },
  body: { paddingHorizontal: spacing.lg },
  title: { fontSize: 32, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 16, color: colors.textSub, marginTop: spacing.xs },
  roleRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  roleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, backgroundColor: colors.bgMuted, borderRadius: radii.pill },
  roleActive: { backgroundColor: colors.primary },
  roleText: { color: colors.text, fontWeight: '500' },
  roleTextActive: { color: '#fff' },
  label: { fontSize: 13, color: colors.textSub, marginTop: spacing.md, marginBottom: spacing.xs, fontWeight: '500' },
  input: { backgroundColor: colors.bgMuted, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 14, fontSize: 16, color: colors.text },
  trialNote: { marginTop: spacing.md, color: colors.accent, fontWeight: '500' },
  err: { color: colors.error, marginTop: spacing.md },
  primary: { backgroundColor: colors.primary, borderRadius: radii.pill, paddingVertical: 16, alignItems: 'center', marginTop: spacing.xl },
  primaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
