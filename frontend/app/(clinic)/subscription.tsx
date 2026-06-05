import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

const PAYPAL_URL = process.env.EXPO_PUBLIC_PAYPAL_URL || 'https://www.paypal.me/orlko/25';

export default function Subscription() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setProfile(await api('/clinic/me')); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const openPayPal = () => { Linking.openURL(PAYPAL_URL); };

  const confirm = async () => {
    setConfirming(true); setMsg(null);
    try {
      await api('/clinic/subscription/confirm', { method: 'POST' });
      setMsg('Marked as paid. Verification pending — full activation within 24h.');
      load();
    } catch (e: any) { setMsg(e.message); }
    finally { setConfirming(false); }
  };

  if (loading || !profile) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} /></View>;

  const status = profile.subscription_status;
  const paidUntil = profile.paid_until ? new Date(profile.paid_until) : null;
  const trialStart = new Date(profile.trial_start);
  const trialEnd = new Date(trialStart.getTime() + 60 * 24 * 60 * 60 * 1000);
  const daysLeft = Math.max(0, Math.ceil((trialEnd.getTime() - Date.now()) / 86400000));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={{ padding: spacing.lg }}>
        <Text style={styles.h1}>Billing</Text>

        <View style={[styles.card, styles.priceCard]}>
          <View style={styles.badge}><Text style={styles.badgeText}>2 MONTHS FREE</Text></View>
          <Text style={styles.price}>$25</Text>
          <Text style={styles.priceSub}>per month, billed monthly</Text>
          <View style={styles.divider} />
          <Row icon="checkmark-circle" text="Unlimited appointments" />
          <Row icon="checkmark-circle" text="Photo gallery & service pricing" />
          <Row icon="checkmark-circle" text="Patient chat" />
          <Row icon="checkmark-circle" text="Global discovery" />
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>Subscription status</Text>
          <Text style={[styles.statusValue, { color: status === 'active' ? colors.success : status === 'trial' ? colors.warning : colors.error }]}>
            {status === 'trial' ? `Free trial · ${daysLeft} days left` : status === 'active' ? `Active${paidUntil ? ` until ${paidUntil.toLocaleDateString()}` : ''}` : 'Expired'}
          </Text>
        </View>

        <TouchableOpacity testID="paypal-pay-button" style={styles.payBtn} onPress={openPayPal}>
          <Ionicons name="logo-paypal" size={20} color="#fff" />
          <Text style={styles.payText}>Pay $25 with PayPal</Text>
        </TouchableOpacity>
        <Text style={styles.note}>You will be sent to paypal.me/orlko. After paying, tap below.</Text>

        <TouchableOpacity testID="confirm-paid-button" style={styles.confirmBtn} onPress={confirm} disabled={confirming}>
          {confirming ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.confirmText}>I have paid</Text>}
        </TouchableOpacity>
        {msg && <Text style={[styles.note, { color: colors.success, marginTop: spacing.sm }]}>{msg}</Text>}
      </View>
    </SafeAreaView>
  );
}

function Row({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={{ color: colors.textSub, fontSize: 14 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  card: { backgroundColor: '#fff', borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, marginTop: spacing.lg },
  priceCard: { alignItems: 'flex-start' },
  badge: { backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 11, letterSpacing: 0.5 },
  price: { fontSize: 48, fontWeight: '800', color: colors.text, marginTop: spacing.md, letterSpacing: -1 },
  priceSub: { color: colors.textSub, marginTop: -4 },
  divider: { height: 1, backgroundColor: colors.border, alignSelf: 'stretch', marginVertical: spacing.md },
  statusCard: { backgroundColor: colors.primaryLight, borderRadius: radii.md, padding: spacing.md, marginTop: spacing.md },
  statusLabel: { color: colors.textSub, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '600' },
  statusValue: { fontSize: 17, fontWeight: '700', marginTop: 4 },
  payBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#003087', paddingVertical: 16, borderRadius: radii.pill, marginTop: spacing.lg },
  payText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  note: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm, textAlign: 'center' },
  confirmBtn: { borderWidth: 1, borderColor: colors.primary, paddingVertical: 14, borderRadius: radii.pill, alignItems: 'center', marginTop: spacing.sm },
  confirmText: { color: colors.primary, fontWeight: '600' },
});
