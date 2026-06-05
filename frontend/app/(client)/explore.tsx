import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ActivityIndicator, ScrollView, Image, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';

const SPECIALTIES = ['All', 'Dental', 'Physiotherapy', 'Dermatology', 'General', 'Cardiology'];
const HERO_IMAGES: Record<string, string> = {
  Dental: 'https://images.unsplash.com/photo-1606811971618-4486d14f3f99?w=600&q=80',
  Physiotherapy: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&q=80',
  Dermatology: 'https://images.unsplash.com/photo-1559757175-5700dde675bc?w=600&q=80',
  General: 'https://images.unsplash.com/photo-1551601651-2a8555f1a136?w=600&q=80',
  Cardiology: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=600&q=80',
};

export default function Explore() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('All');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (specialty !== 'All') params.set('specialty', specialty);
      const list = await api<any[]>(`/clinics?${params.toString()}`);
      setData(list);
    } catch (e) { /* ignore */ }
    finally { setLoading(false); setRefreshing(false); }
  }, [q, specialty]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [q, specialty, load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.h1}>Find care near you</Text>
        <Text style={styles.sub}>Dental, physio, dermatology and more</Text>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput testID="search-input" style={styles.search} value={q} onChangeText={setQ}
            placeholder="Search clinics, cities…" placeholderTextColor={colors.textMuted} returnKeyType="search" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
          {SPECIALTIES.map(s => (
            <TouchableOpacity key={s} testID={`chip-${s.toLowerCase()}`}
              style={[styles.chip, specialty === s && styles.chipActive]}
              onPress={() => setSpecialty(s)}>
              <Text style={[styles.chipText, specialty === s && styles.chipTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.md, paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Text style={styles.empty}>No clinics found. Try a different search.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity testID={`clinic-card-${item.id}`} style={styles.card}
              onPress={() => router.push(`/clinic/${item.id}`)}>
              <Image source={{ uri: item.photos?.[0] || HERO_IMAGES[item.specialty] || HERO_IMAGES.General }} style={styles.cardImage} />
              <View style={{ padding: spacing.md, gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
                  <View style={styles.ratingPill}>
                    <Ionicons name="star" size={12} color={colors.accent} />
                    <Text style={styles.ratingText}>{item.rating?.toFixed(1) || '—'}</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta}>{item.specialty} · {item.city}{item.country ? `, ${item.country}` : ''}</Text>
                {item.description && <Text numberOfLines={2} style={styles.cardDesc}>{item.description}</Text>}
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingTop: spacing.sm, backgroundColor: colors.bg, borderBottomColor: colors.border },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, paddingHorizontal: spacing.lg, letterSpacing: -0.5 },
  sub: { color: colors.textSub, marginTop: 4, paddingHorizontal: spacing.lg },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, marginTop: spacing.md, backgroundColor: '#fff', borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: 4, borderWidth: 1, borderColor: colors.border },
  search: { flex: 1, paddingVertical: 12, color: colors.text, fontSize: 15 },
  chip: { paddingHorizontal: 16, height: 36, justifyContent: 'center', backgroundColor: colors.bgAlt, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, flexShrink: 0 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '500', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: radii.md, marginBottom: spacing.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  cardImage: { width: '100%', height: 160, backgroundColor: colors.bgMuted },
  cardName: { fontSize: 17, fontWeight: '600', color: colors.text, flex: 1, marginRight: 8 },
  cardMeta: { color: colors.textSub, fontSize: 13 },
  cardDesc: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accentLight, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.pill },
  ratingText: { color: colors.accent, fontWeight: '600', fontSize: 12 },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: 40 },
});
