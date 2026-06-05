import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth';
import { colors, radii, spacing } from '@/src/theme';

export default function Profile() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const doLogout = async () => { await logout(); router.replace('/'); };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={{ padding: spacing.lg }}>
        <Text style={styles.h1}>Profile</Text>
        <View style={styles.card}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase()}</Text></View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.badge}><Text style={styles.badgeText}>Patient</Text></View>
        </View>
        <TouchableOpacity testID="logout-button" style={styles.logoutBtn} onPress={doLogout}>
          <Ionicons name="log-out-outline" size={20} color={colors.error} />
          <Text style={styles.logoutText}>Log out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  h1: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
  card: { alignItems: 'center', backgroundColor: '#fff', borderRadius: radii.md, padding: spacing.lg, marginTop: spacing.lg, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontSize: 32, fontWeight: '700' },
  name: { color: colors.text, fontWeight: '600', fontSize: 20, marginTop: spacing.md },
  email: { color: colors.textSub, marginTop: 4 },
  badge: { marginTop: spacing.md, backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill },
  badgeText: { color: colors.primary, fontWeight: '600', fontSize: 12, textTransform: 'uppercase' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: spacing.xl, padding: spacing.md, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.error },
  logoutText: { color: colors.error, fontWeight: '600' },
});
