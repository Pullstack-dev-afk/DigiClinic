import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ActivityIndicator, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

const PAYPAL_URL = process.env.EXPO_PUBLIC_PAYPAL_URL || 'https://www.paypal.me/orlko/25';

interface Props {
  /** Refresh trigger - increment to refetch status. */
  refreshKey?: number;
  onResolved?: () => void;
}

/**
 * Polls the clinic subscription status. When status === 'expired',
 * shows a full-screen blocking modal demanding payment.
 */
export default function PaywallGate({ refreshKey = 0, onResolved }: Props) {
  const [status, setStatus] = useState<'trial' | 'active' | 'expired' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    try {
      const p = await api<any>('/clinic/me');
      setStatus(p.subscription_status);
    } catch { /* ignore */ }
  };

  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  useEffect(() => { load(); }, [refreshKey]);

  const openPayPal = () => Linking.openURL(PAYPAL_URL);

  const confirm = async () => {
    setConfirming(true); setMsg(null);
    try {
      await api('/clinic/subscription/confirm', { method: 'POST' });
      setMsg('Payment recorded. Welcome back!');
      await load();
      onResolved?.();
    } catch (e: any) {
      setMsg(e.message || 'Could not confirm');
    } finally { setConfirming(false); }
  };

  return (
    <Modal visible={status === 'expired'} animationType="fade" transparent={false} statusBarTranslucent>
      <View style={styles.bg}>
        <View style={styles.card} testID="paywall-modal">
          <View style={styles.iconWrap}>
            <Ionicons name="lock-closed" size={32} color={colors.accent} />
          </View>
          <Text style={styles.title}>Subscription required</Text>
          <Text style={styles.body}>
            Your free trial or paid period has ended. To keep accepting appointments, chatting with patients and managing your services, please renew for $25/month.
          </Text>
          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>Monthly subscription</Text>
            <Text style={styles.priceVal}>$25 <Text style={styles.priceMo}>/ month</Text></Text>
          </View>

          <TouchableOpacity testID="paywall-paypal" style={styles.payBtn} onPress={openPayPal}>
            <Ionicons name="logo-paypal" size={20} color="#fff" />
            <Text style={styles.payText}>Pay with PayPal</Text>
          </TouchableOpacity>
          <Text style={styles.smallNote}>You'll be redirected to paypal.me/orlko</Text>

          <TouchableOpacity testID="paywall-confirm" style={styles.confirmBtn} onPress={confirm} disabled={confirming}>
            {confirming ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.confirmText}>I have paid · Unlock now</Text>}
          </TouchableOpacity>
          {msg && <Text style={[styles.smallNote, { color: colors.success, marginTop: spacing.sm }]}>{msg}</Text>}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(26,46,37,0.92)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: radii.lg, padding: spacing.lg },
  iconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accentLight, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, marginTop: spacing.md, textAlign: 'center', letterSpacing: -0.4 },
  body: { color: colors.textSub, marginTop: spacing.sm, textAlign: 'center', lineHeight: 22 },
  priceBox: { marginTop: spacing.lg, backgroundColor: colors.primaryLight, borderRadius: radii.md, padding: spacing.md, alignItems: 'center' },
  priceLabel: { color: colors.textSub, fontSize: 13, fontWeight: '500' },
  priceVal: { color: colors.primary, fontSize: 32, fontWeight: '800', marginTop: 4, letterSpacing: -0.5 },
  priceMo: { fontSize: 14, fontWeight: '500', color: colors.textSub },
  payBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#003087', paddingVertical: 16, borderRadius: radii.pill, marginTop: spacing.lg },
  payText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  smallNote: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm, textAlign: 'center' },
  confirmBtn: { borderWidth: 1, borderColor: colors.primary, paddingVertical: 14, borderRadius: radii.pill, alignItems: 'center', marginTop: spacing.sm },
  confirmText: { color: colors.primary, fontWeight: '600' },
});
