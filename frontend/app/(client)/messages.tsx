import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';
import { useAuth } from '@/src/auth';

export default function MessagesList() {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const l = await api<any[]>('/conversations/mine'); setData(l); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Text style={styles.h1}>Messages</Text>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList
          data={data}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          ListEmptyComponent={<Text style={styles.empty}>No conversations yet. Start a chat from a clinic page.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity testID={`conv-${item.id}`} style={styles.row} onPress={() => router.push(`/chat/${encodeURIComponent(item.id)}`)}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{(user?.role === 'client' ? item.clinic_name : item.client_name).charAt(0).toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{user?.role === 'client' ? item.clinic_name : item.client_name}</Text>
                <Text numberOfLines={1} style={styles.last}>{item.last_message || 'Start the conversation…'}</Text>
              </View>
              {item.last_message_at && <Text style={styles.time}>{new Date(item.last_message_at).toLocaleDateString()}</Text>}
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, letterSpacing: -0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: '#fff', borderRadius: radii.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontWeight: '700', fontSize: 18 },
  name: { fontWeight: '600', color: colors.text, fontSize: 15 },
  last: { color: colors.textSub, fontSize: 13, marginTop: 2 },
  time: { color: colors.textMuted, fontSize: 11 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
});
