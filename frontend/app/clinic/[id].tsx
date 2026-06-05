import { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/api';
import { colors, radii, spacing } from '@/src/theme';
import { useAuth } from '@/src/auth';

const FALLBACK = 'https://images.unsplash.com/photo-1551601651-2a8555f1a136?w=900&q=80';

export default function ClinicDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [clinic, setClinic] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([api(`/clinics/${id}`, { auth: false }), api(`/clinics/${id}/services`, { auth: false })]);
      setClinic(c); setServices(s as any[]);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const openChat = async () => {
    if (!user) { router.push('/auth/login'); return; }
    try {
      const conv: any = await api(`/conversations/open?clinic_id=${id}`, { method: 'POST' });
      router.push(`/chat/${encodeURIComponent(conv.id)}`);
    } catch { /* ignore */ }
  };

  if (loading || !clinic) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator color={colors.primary} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Image source={{ uri: clinic.photos?.[0] || FALLBACK }} style={styles.hero} />
      <SafeAreaView edges={['top']} style={styles.heroOverlay}>
        <TouchableOpacity testID="back-button" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color="#fff" />
        </TouchableOpacity>
      </SafeAreaView>
      <ScrollView style={styles.sheet} contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={styles.sheetInner}>
          <Text testID="clinic-name" style={styles.title}>{clinic.name}</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: 4 }}>
            <Text style={styles.meta}>{clinic.specialty}</Text>
            <Text style={styles.meta}>·</Text>
            <Text style={styles.meta}>{clinic.city}{clinic.country ? `, ${clinic.country}` : ''}</Text>
          </View>
          {clinic.description && <Text style={styles.desc}>{clinic.description}</Text>}
          {clinic.phone && <Text style={styles.phone}>📞 {clinic.phone}</Text>}

          <Text style={styles.section}>Services</Text>
          <FlatList
            data={services}
            scrollEnabled={false}
            keyExtractor={(it) => it.id}
            ListEmptyComponent={<Text style={{ color: colors.textMuted }}>No services listed yet.</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity testID={`service-${item.id}`} style={styles.svcRow}
                onPress={() => router.push({ pathname: '/booking/[id]', params: { id: clinic.id, serviceId: item.id, serviceName: item.name, price: String(item.price) } })}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.svcName}>{item.name}</Text>
                  <Text style={styles.svcMeta}>{item.duration_minutes} min</Text>
                </View>
                <Text style={styles.svcPrice}>${item.price}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          />
        </View>
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={styles.bottomBar}>
        <TouchableOpacity testID="chat-button" style={styles.chatBtn} onPress={openChat}>
          <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity testID="book-button" style={styles.bookBtn}
          onPress={() => user ? router.push({ pathname: '/booking/[id]', params: { id: clinic.id } }) : router.push('/auth/login')}>
          <Text style={styles.bookText}>Book Appointment</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: 320, backgroundColor: colors.bgMuted },
  heroOverlay: { position: 'absolute', top: 0, left: 0, right: 0 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', margin: spacing.md },
  sheet: { marginTop: 280, backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  sheetInner: { padding: spacing.lg },
  title: { fontSize: 26, fontWeight: '700', color: colors.text, letterSpacing: -0.4 },
  meta: { color: colors.textSub, fontSize: 14 },
  desc: { color: colors.textSub, marginTop: spacing.md, lineHeight: 22 },
  phone: { color: colors.textSub, marginTop: spacing.sm },
  section: { fontSize: 20, fontWeight: '700', color: colors.text, marginTop: spacing.xl, marginBottom: spacing.md },
  svcRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: spacing.md, borderRadius: radii.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  svcName: { color: colors.text, fontWeight: '600', fontSize: 15 },
  svcMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  svcPrice: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  chatBtn: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  bookBtn: { flex: 1, backgroundColor: colors.primary, paddingVertical: 16, borderRadius: radii.pill, alignItems: 'center' },
  bookText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
