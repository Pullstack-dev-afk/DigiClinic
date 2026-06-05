import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';

export default function ClinicProfile() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setProfile(await api('/clinic/me')); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await api('/clinic/me', { method: 'PATCH', body: {
        name: profile.name, specialty: profile.specialty, city: profile.city, country: profile.country,
        address: profile.address, phone: profile.phone, description: profile.description,
      }});
      setMsg('Saved!');
    } catch (e: any) { setMsg(e.message); }
    finally { setSaving(false); }
  };

  const doLogout = async () => { await logout(); router.replace('/'); };

  if (loading || !profile) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} /></View>;

  const set = (k: string) => (v: string) => setProfile({ ...profile, [k]: v });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Clinic Profile</Text>
          <Text style={styles.sub}>{user?.email}</Text>

          {([
            ['Clinic name', 'name'],
            ['Specialty', 'specialty'],
            ['City', 'city'],
            ['Country', 'country'],
            ['Address', 'address'],
            ['Phone', 'phone'],
            ['Description', 'description'],
          ] as const).map(([label, key]) => (
            <View key={key}>
              <Text style={styles.label}>{label}</Text>
              <TextInput testID={`field-${key}`} style={[styles.input, key === 'description' && { height: 100, textAlignVertical: 'top' }]}
                value={profile[key] || ''} onChangeText={set(key)}
                multiline={key === 'description'} placeholderTextColor={colors.textMuted} />
            </View>
          ))}

          {msg && <Text style={[styles.msg, { color: msg === 'Saved!' ? colors.success : colors.error }]}>{msg}</Text>}
          <TouchableOpacity testID="save-profile-button" style={styles.saveBtn} onPress={save} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save changes</Text>}
          </TouchableOpacity>

          <TouchableOpacity testID="logout-button" style={styles.logoutBtn} onPress={doLogout}>
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  sub: { color: colors.textSub, marginTop: 4 },
  label: { fontSize: 13, color: colors.textSub, marginTop: spacing.md, marginBottom: spacing.xs, fontWeight: '500' },
  input: { backgroundColor: '#fff', borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, color: colors.text, borderWidth: 1, borderColor: colors.border },
  msg: { marginTop: spacing.md, textAlign: 'center', fontWeight: '500' },
  saveBtn: { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: radii.pill, alignItems: 'center', marginTop: spacing.lg },
  saveText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: spacing.lg, padding: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.error },
  logoutText: { color: colors.error, fontWeight: '600' },
});
