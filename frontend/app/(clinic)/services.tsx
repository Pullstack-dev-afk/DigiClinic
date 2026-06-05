import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TextInput, FlatList, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

export default function Services() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('30');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const me = await api<any>('/clinic/me');
      const list = await api<any[]>(`/clinics/${me.id}/services`, { auth: false });
      setServices(list);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  const add = async () => {
    setErr(null);
    if (!name || !price) { setErr('Name and price are required'); return; }
    try {
      await api('/clinic/services', { method: 'POST', body: { name, price: parseFloat(price), duration_minutes: parseInt(duration || '30', 10) } });
      setName(''); setPrice(''); setDuration('30'); load();
    } catch (e: any) { setErr(e.message); }
  };

  const remove = async (id: string) => {
    try { await api(`/clinic/services/${id}`, { method: 'DELETE' }); load(); }
    catch { /* ignore */ }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>Services & Prices</Text>
          <Text style={styles.sub}>Add the treatments and prices patients can book.</Text>

          <View style={styles.form}>
            <TextInput testID="svc-name" style={styles.input} placeholder="Service name (e.g. Cleaning)" placeholderTextColor={colors.textMuted} value={name} onChangeText={setName} />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <TextInput testID="svc-price" style={[styles.input, { flex: 1 }]} placeholder="Price (USD)" placeholderTextColor={colors.textMuted} keyboardType="numeric" value={price} onChangeText={setPrice} />
              <TextInput testID="svc-duration" style={[styles.input, { flex: 1 }]} placeholder="Duration (min)" placeholderTextColor={colors.textMuted} keyboardType="numeric" value={duration} onChangeText={setDuration} />
            </View>
            {err && <Text style={{ color: colors.error }}>{err}</Text>}
            <TouchableOpacity testID="svc-add" style={styles.addBtn} onPress={add}><Text style={styles.addText}>Add service</Text></TouchableOpacity>
          </View>

          <Text style={styles.section}>Your services</Text>
          {loading ? <ActivityIndicator color={colors.primary} /> : (
            <FlatList scrollEnabled={false} data={services} keyExtractor={(it) => it.id}
              ListEmptyComponent={<Text style={styles.empty}>No services yet. Add your first above.</Text>}
              renderItem={({ item }) => (
                <View testID={`svc-row-${item.id}`} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{item.name}</Text>
                    <Text style={styles.rowMeta}>{item.duration_minutes} min · ${item.price}</Text>
                  </View>
                  <TouchableOpacity testID={`svc-del-${item.id}`} onPress={() => remove(item.id)} style={styles.delBtn}>
                    <Ionicons name="trash-outline" size={18} color={colors.error} />
                  </TouchableOpacity>
                </View>
              )} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  sub: { color: colors.textSub, marginTop: 4 },
  form: { gap: spacing.sm, marginTop: spacing.lg, backgroundColor: '#fff', padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border },
  input: { backgroundColor: colors.bgMuted, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 12, fontSize: 15, color: colors.text },
  addBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radii.pill, alignItems: 'center' },
  addText: { color: '#fff', fontWeight: '600' },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: spacing.xl, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  rowName: { color: colors.text, fontWeight: '600' },
  rowMeta: { color: colors.textMuted, marginTop: 2 },
  delBtn: { padding: spacing.sm },
  empty: { color: colors.textMuted, fontStyle: 'italic' },
});
