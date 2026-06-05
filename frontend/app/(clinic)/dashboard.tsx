import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

function statusColor(s: string) {
  if (s === 'accepted') return colors.success;
  if (s === 'declined' || s === 'cancelled') return colors.error;
  if (s === 'completed') return colors.info;
  return colors.warning;
}

export default function ClinicDashboard() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setData(await api<any[]>('/appointments/mine')); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const updateStatus = async (id: string, status: 'accepted' | 'declined' | 'completed') => {
    try { await api(`/appointments/${id}`, { method: 'PATCH', body: { status } }); load(); }
    catch { /* ignore */ }
  };

  const pending = data.filter(d => d.status === 'pending');
  const upcoming = data.filter(d => d.status === 'accepted');
  const past = data.filter(d => ['completed', 'declined', 'cancelled'].includes(d.status));

  const renderCard = (item: any) => (
    <View key={item.id} testID={`appt-${item.id}`} style={styles.card}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.client}>{item.client_name}</Text>
        <View style={[styles.statusPill, { backgroundColor: statusColor(item.status) + '22' }]}>
          <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{item.status}</Text>
        </View>
      </View>
      <Text style={styles.svc}>{item.service_name} · ${item.price}</Text>
      <Text style={styles.when}>{new Date(item.scheduled_at).toLocaleString()}</Text>
      {item.status === 'pending' && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
          <TouchableOpacity testID={`accept-${item.id}`} style={styles.accept} onPress={() => updateStatus(item.id, 'accepted')}>
            <Text style={styles.acceptText}>Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity testID={`decline-${item.id}`} style={styles.decline} onPress={() => updateStatus(item.id, 'declined')}>
            <Text style={styles.declineText}>Decline</Text>
          </TouchableOpacity>
        </View>
      )}
      {item.status === 'accepted' && (
        <TouchableOpacity testID={`complete-${item.id}`} style={styles.complete} onPress={() => updateStatus(item.id, 'completed')}>
          <Text style={styles.completeText}>Mark completed</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.h1}>Schedule</Text>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList
          data={[1]}
          keyExtractor={() => 'wrap'}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          renderItem={() => (
            <>
              <Text style={styles.section}>Pending ({pending.length})</Text>
              {pending.length === 0 ? <Text style={styles.empty}>No pending requests.</Text> : pending.map(renderCard)}
              <Text style={styles.section}>Upcoming ({upcoming.length})</Text>
              {upcoming.length === 0 ? <Text style={styles.empty}>No upcoming appointments.</Text> : upcoming.map(renderCard)}
              <Text style={styles.section}>History ({past.length})</Text>
              {past.length === 0 ? <Text style={styles.empty}>No past appointments.</Text> : past.map(renderCard)}
            </>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, letterSpacing: -0.5 },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  empty: { color: colors.textMuted, fontStyle: 'italic' },
  card: { backgroundColor: '#fff', borderRadius: radii.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border },
  client: { fontWeight: '600', color: colors.text, fontSize: 16, flex: 1 },
  svc: { color: colors.textSub, marginTop: 6 },
  when: { color: colors.textMuted, marginTop: 4, fontSize: 13 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  statusText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  accept: { flex: 1, backgroundColor: colors.success, paddingVertical: 12, borderRadius: radii.pill, alignItems: 'center' },
  acceptText: { color: '#fff', fontWeight: '600' },
  decline: { flex: 1, borderWidth: 1, borderColor: colors.error, paddingVertical: 12, borderRadius: radii.pill, alignItems: 'center' },
  declineText: { color: colors.error, fontWeight: '600' },
  complete: { marginTop: spacing.md, alignSelf: 'flex-start', backgroundColor: colors.info, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radii.pill },
  completeText: { color: '#fff', fontWeight: '500' },
});
