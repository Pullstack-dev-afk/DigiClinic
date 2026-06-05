import { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ImageBackground } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';
import { api } from '@/src/api';

export default function Landing() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (user?.role === 'client') router.replace('/(client)/explore');
    else if (user?.role === 'clinic') router.replace('/(clinic)/dashboard');
  }, [user, loading, router]);

  useEffect(() => {
    // Best-effort seed demo data once
    api('/seed/demo', { method: 'POST', auth: false }).catch(() => {});
  }, []);

  if (loading || user) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ImageBackground
      source={{ uri: 'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?crop=entropy&cs=srgb&fm=jpg&q=80&w=1200' }}
      style={styles.bg}
      imageStyle={{ opacity: 0.35 }}
    >
      <View style={styles.overlay}>
        <View style={{ flex: 1 }} />
        <Text style={styles.brand} testID="brand-title">ClinicBook</Text>
        <Text style={styles.tagline}>Book trusted clinics worldwide.{'\n'}Dental, physio, dermatology and more.</Text>
        <View style={{ height: spacing.xl }} />
        <TouchableOpacity style={styles.primaryBtn} testID="cta-get-started" onPress={() => router.push('/auth/register')}>
          <Text style={styles.primaryBtnText}>Get Started</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} testID="cta-sign-in" onPress={() => router.push('/auth/login')}>
          <Text style={styles.secondaryBtnText}>I already have an account</Text>
        </TouchableOpacity>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  bg: { flex: 1, backgroundColor: colors.primary },
  overlay: { flex: 1, padding: spacing.lg, justifyContent: 'flex-end', backgroundColor: 'rgba(26,46,37,0.55)' },
  brand: { fontSize: 44, color: colors.textInverse, fontWeight: '700', letterSpacing: -1 },
  tagline: { color: colors.textInverse, fontSize: 17, opacity: 0.92, marginTop: spacing.sm, lineHeight: 24 },
  primaryBtn: { backgroundColor: colors.accent, borderRadius: radii.pill, paddingVertical: 16, alignItems: 'center', marginBottom: spacing.sm },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  secondaryBtn: { borderRadius: radii.pill, paddingVertical: 16, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', marginBottom: spacing.xl },
  secondaryBtnText: { color: '#fff', fontWeight: '500', fontSize: 15 },
});
