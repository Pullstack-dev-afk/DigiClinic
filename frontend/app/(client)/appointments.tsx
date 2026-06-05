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

export default function Appointments() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const l = await api<any[]>('/appointments/mine'); setData(l); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const cancel = async (id: string) => {
    try { await api(`/appointments/${id}`, { method: 'PATCH', body: { status: 'cancelled' } }); load(); }
    catch { /* ignore */ }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.h1}>My appointments</Text>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList
          data={data}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          ListEmptyComponent={<Text style={styles.empty}>No appointments yet. Browse clinics to book one!</Text>}
          renderItem={({ item }) => (
            <View testID={`appt-card-${item.id}`} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.clinic}>{item.clinic_name}</Text>
                <View style={[styles.statusPill, { backgroundColor: statusColor(item.status) + '22' }]}>
                  <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{item.status}</Text>
                </View>
              </View>
              <Text style={styles.svc}>{item.service_name} · ${item.price}</Text>
              <Text style={styles.when}>{new Date(item.scheduled_at).toLocaleString()}</Text>
              {item.status === 'pending' || item.status === 'accepted' ? (
                <TouchableOpacity testID={`cancel-${item.id}`} style={styles.cancelBtn} onPress={() => cancel(item.id)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, letterSpacing: -0.5 },
  card: { backgroundColor: '#fff', borderRadius: radii.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
  clinic: { fontWeight: '600', color: colors.text, fontSize: 16, flex: 1 },
  svc: { color: colors.textSub, marginTop: 6 },
  when: { color: colors.textMuted, marginTop: 4, fontSize: 13 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  statusText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },
  cancelBtn: { marginTop: spacing.md, alignSelf: 'flex-start', borderColor: colors.error, borderWidth: 1, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 6 },
  cancelText: { color: colors.error, fontWeight: '500' },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
});
