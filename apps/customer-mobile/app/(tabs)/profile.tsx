import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/auth/authStore';
import { P } from '../../src/theme/palette';


function MenuItem({ icon, label, value, danger, onPress }: {
  icon: string;
  label: string;
  value?: string;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress} accessibilityRole="button">
      <View style={[styles.menuIcon, danger && styles.menuIconDanger]}>
        <Text style={{ fontSize: 18 }}>{icon}</Text>
      </View>
      <Text style={[styles.menuLabel, danger && { color: P.danger }]} numberOfLines={1}>{label}</Text>
      <View style={{ flex: 1 }} />
      {value ? <Text style={styles.menuValue}>{value}</Text> : null}
      <Text style={[styles.chevron, danger && { color: P.danger }]}>›</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuthStore();

  const displayName = user?.name ?? 'Guest';
  const displayEmail = user?.email ?? '';
  const avatarLetter = displayName.charAt(0).toUpperCase();

  const canManage = user?.role === 'owner' || user?.role === 'staff';

  async function handleSignOut() {
    await signOut();
    router.replace('/login');
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        <Text style={styles.title}>Profile</Text>

        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{displayName}</Text>
            {displayEmail ? <Text style={styles.userEmail}>{displayEmail}</Text> : null}
          </View>
          <Pressable
            style={styles.editBtn}
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)/settings')}
          >
            <Text style={styles.editBtnText}>Edit</Text>
          </Pressable>
        </View>

        {canManage && (
          <Pressable style={styles.businessCard} onPress={() => router.replace('/(manage)')} accessibilityRole="button">
            <View>
              <Text style={styles.businessLabel}>🏪 Business Mode</Text>
              <Text style={styles.businessSub}>Switch to salon management</Text>
            </View>
            <Text style={styles.businessArrow}>→</Text>
          </Pressable>
        )}

        <Text style={styles.sectionHeader}>MY ACTIVITY</Text>
        <View style={styles.menuCard}>
          <MenuItem
            icon="📋"
            label="My Queues & History"
            onPress={() => router.push('/(tabs)/activity')}
          />

        </View>

        <Text style={styles.sectionHeader}>PREFERENCES</Text>
        <View style={styles.menuCard}>
          <MenuItem
            icon="🔔"
            label="Notifications"
            onPress={() => router.push('/notifications')}
          />
          <View style={styles.divider} />
          <MenuItem
            icon="🌓"
            label="Appearance & Language"
            onPress={() => router.push('/(tabs)/settings')}
          />
          <View style={styles.divider} />
          <MenuItem
            icon="📍"
            label="Location"
            onPress={() => router.push('/location-permission')}
          />
        </View>

        <Text style={styles.sectionHeader}>SUPPORT</Text>
        <View style={styles.menuCard}>
          {/* Both of these were dead items with no handler. */}
          <MenuItem
            icon="✨"
            label="Solitan Assistant"
            onPress={() => router.push('/assistant')}
          />
          <View style={styles.divider} />
          <MenuItem
            icon="❓"
            label="Help & Support"
            onPress={() => router.push('/assistant')}
          />
          <View style={styles.divider} />
          <View style={styles.divider} />
          <MenuItem icon="📄" label="Terms & Privacy" onPress={() => router.push('/legal')} />
        </View>

        <Text style={styles.sectionHeader}>ACCOUNT</Text>
        <View style={styles.menuCard}>
          {user ? (
            <MenuItem icon="🚪" label="Sign Out" danger onPress={() => void handleSignOut()} />
          ) : (
            <MenuItem icon="🔑" label="Sign In" onPress={() => router.push('/login')} />
          )}
        </View>

        <Text style={styles.version}>Solitan v1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: P.bg },
  scroll: { paddingHorizontal: 20, paddingBottom: 100 },
  title: { fontSize: 24, fontWeight: '700', color: P.ink, marginTop: 16, marginBottom: 16 },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: P.surface, borderRadius: 20, padding: 16, gap: 14, elevation: 2, shadowColor: P.ink, shadowOpacity: 0.05, shadowRadius: 8, marginBottom: 14 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: P.accentFill, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '700', color: P.onAccent },
  userName: { fontSize: 17, fontWeight: '700', color: P.ink },
  userEmail: { fontSize: 13, color: P.inkFaint, marginTop: 2 },
  editBtn: { borderWidth: 1.5, borderColor: P.accent, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  editBtnText: { color: P.accent, fontWeight: '700', fontSize: 13 },
  businessCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: P.accentFill, borderRadius: 18, padding: 18, marginBottom: 14, elevation: 3, shadowColor: P.ink, shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  businessLabel: { fontSize: 16, fontWeight: '700', color: P.onAccent },
  businessSub: { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 3 },
  businessArrow: { fontSize: 22, color: P.onAccent, fontWeight: '700' },
  sectionHeader: { fontSize: 11, fontWeight: '700', color: P.inkFaint, letterSpacing: 1.2, marginBottom: 8, marginTop: 4, paddingHorizontal: 4 },
  menuCard: { backgroundColor: P.surface, borderRadius: 18, overflow: 'hidden', marginBottom: 16, elevation: 1, shadowColor: P.ink, shadowOpacity: 0.04, shadowRadius: 6 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, minHeight: 52, gap: 12 },
  menuIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: P.bg, alignItems: 'center', justifyContent: 'center' },
  menuIconDanger: { backgroundColor: P.dangerSoft },
  menuLabel: { fontSize: 15, fontWeight: '500', color: P.ink },
  menuValue: { fontSize: 14, color: P.inkFaint, marginRight: 4 },
  chevron: { fontSize: 20, color: P.inkFaint, fontWeight: '600' },
  divider: { height: 1, backgroundColor: P.surface2, marginLeft: 64 },
  version: { textAlign: 'center', fontSize: 13, color: P.inkFaint, marginTop: 8, marginBottom: 20 },
});
