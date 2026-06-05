import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];

function nextDays(n: number) {
  const out: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(base); d.setDate(base.getDate() + i); out.push(d);
  }
  return out;
}

export default function Booking() {
  const { id, serviceId: paramSvc, serviceName, price } = useLocalSearchParams<{ id: string; serviceId?: string; serviceName?: string; price?: string }>();
  const router = useRouter();
  const [services, setServices] = useState<any[]>([]);
  const [serviceId, setServiceId] = useState<string | null>(paramSvc || null);
  const [day, setDay] = useState<Date>(nextDays(1)[0]);
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { api(`/clinics/${id}/services`, { auth: false }).then((s) => setServices(s as any[])).catch(() => {}); }, [id]);

  const selectedService = useMemo(() => services.find(s => s.id === serviceId) || (paramSvc ? { id: paramSvc, name: serviceName, price: Number(price) } : null), [services, serviceId, paramSvc, serviceName, price]);

  const book = async () => {
    if (!serviceId || !time) { setMsg('Pick a service and time'); return; }
    setBusy(true); setMsg(null);
    try {
      const [h, m] = time.split(':').map(Number);
      const dt = new Date(day); dt.setHours(h, m, 0, 0);
      await api('/appointments', { method: 'POST', body: { clinic_id: id, service_id: serviceId, scheduled_at: dt.toISOString() } });
      setMsg('Booked! Awaiting clinic confirmation.');
      setTimeout(() => router.replace('/(client)/appointments'), 800);
    } catch (e: any) { setMsg(e.message || 'Booking failed'); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-button" onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={24} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>Book Appointment</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}>
        <Text style={styles.section}>1. Service</Text>
        {services.length === 0 ? <ActivityIndicator color={colors.primary} /> : services.map((s) => (
          <TouchableOpacity key={s.id} testID={`svc-pick-${s.id}`} style={[styles.svcRow, serviceId === s.id && styles.svcRowActive]} onPress={() => setServiceId(s.id)}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.svcName, serviceId === s.id && { color: '#fff' }]}>{s.name}</Text>
              <Text style={[styles.svcMeta, serviceId === s.id && { color: '#fff' }]}>{s.duration_minutes} min</Text>
            </View>
            <Text style={[styles.svcPrice, serviceId === s.id && { color: '#fff' }]}>${s.price}</Text>
          </TouchableOpacity>
        ))}

        <Text style={styles.section}>2. Date</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {nextDays(14).map((d) => {
            const active = d.toDateString() === day.toDateString();
            return (
              <TouchableOpacity key={d.toISOString()} testID={`day-${d.toISOString().slice(0, 10)}`}
                style={[styles.dayBox, active && styles.dayBoxActive]} onPress={() => setDay(d)}>
                <Text style={[styles.dayDow, active && { color: '#fff' }]}>{d.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
                <Text style={[styles.dayNum, active && { color: '#fff' }]}>{d.getDate()}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.section}>3. Time</Text>
        <View style={styles.timeGrid}>
          {TIMES.map((t) => (
            <TouchableOpacity key={t} testID={`time-${t}`} style={[styles.timeBtn, time === t && styles.timeBtnActive]} onPress={() => setTime(t)}>
              <Text style={[styles.timeText, time === t && { color: '#fff' }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {msg && <Text style={[styles.msg, { color: msg.startsWith('Booked') ? colors.success : colors.error }]}>{msg}</Text>}

        <TouchableOpacity testID="confirm-booking-button" style={[styles.confirm, (!serviceId || !time) && { opacity: 0.5 }]}
          onPress={book} disabled={busy || !serviceId || !time}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.confirmText}>Confirm{selectedService ? ` · $${selectedService.price}` : ''}</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, justifyContent: 'space-between' },
  back: { padding: spacing.sm },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  svcRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: spacing.md, borderRadius: radii.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border },
  svcRowActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  svcName: { color: colors.text, fontWeight: '600' },
  svcMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  svcPrice: { color: colors.primary, fontWeight: '700' },
  dayBox: { width: 64, paddingVertical: 12, borderRadius: radii.md, alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, flexShrink: 0 },
  dayBoxActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayDow: { fontSize: 11, color: colors.textSub, textTransform: 'uppercase', fontWeight: '600' },
  dayNum: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: 4 },
  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  timeBtn: { width: '23%', paddingVertical: 12, borderRadius: radii.pill, alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  timeBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  timeText: { color: colors.text, fontWeight: '500' },
  msg: { marginTop: spacing.md, textAlign: 'center', fontWeight: '500' },
  confirm: { backgroundColor: colors.primary, paddingVertical: 16, borderRadius: radii.pill, alignItems: 'center', marginTop: spacing.xl },
  confirmText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
