import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import BottomNavigation from '../components/BottomNavigation';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  type TextProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const COLORS = {
  background: '#F6F8F6', surface: '#FFFFFF', surfaceMuted: '#EEF2EF', text: '#173D35',
  textMuted: '#70817C', border: '#E5EAE6', primary: '#658B4F', primarySoft: '#E5EDDF', danger: '#B91C1C',
};

/** Applies the shared Outfit font face while preserving style-defined weights. */
function Text(props: TextProps) {
  const weight = StyleSheet.flatten(props.style)?.fontWeight;
  const fontFamily = weight === '800' || weight === '900' ? 'Outfit-Bold'
    : weight === '700' || weight === '600' ? 'Outfit-SemiBold'
      : weight === '500' ? 'Outfit-Medium' : 'Outfit-Regular';
  return <NativeText {...props} style={[props.style, { fontFamily }]} />;
}

/** Formats account timestamps for a compact profile detail row. */
function formatDate(value?: string) {
  if (!value) return 'Not available';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Shows the authenticated Neup account and its local session controls. */
export default function ProfilePage() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, authenticated, loading, expired, error, setToken, retry } = useAuthSession();
  const [refreshing, setRefreshing] = useState(false);
  const initials = useMemo(() => {
    const name = profile?.displayName || profile?.neupId || 'N';
    return name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0] ?? '').join('').toUpperCase();
  }, [profile?.displayName, profile?.neupId]);

  /** Confirms before removing the saved Neup session from this device. */
  function confirmSignOut() {
    Alert.alert('Sign out of Neup?', 'You can sign in again at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { void setToken(null).then(() => router.replace('/')); } },
    ]);
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to site management" style={styles.backButton} onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>NEUP · SITE TOOLS</Text>
          <Text style={styles.title}>Profile</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); try { await retry(); } finally { setRefreshing(false); } }} tintColor={COLORS.primary} />}>
        {loading ? <View style={styles.emptyCard}><Text style={styles.stateCopy}>Loading your account…</Text></View> : authenticated && profile ? <>
          <View style={styles.profileCard}>
            {profile.accountPhoto
              ? <Image source={{ uri: profile.accountPhoto }} style={styles.avatar} />
              : <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>}
            <Text style={styles.name}>{profile.displayName || 'Neup account'}</Text>
            {profile.neupId ? <Text style={styles.neupId}>@{profile.neupId}</Text> : null}
            <View style={styles.activeBadge}><View style={styles.activeDot} /><Text style={styles.activeText}>Account connected</Text></View>
          </View>

          <View style={styles.detailsCard}>
            <Text style={styles.sectionTitle}>Account details</Text>
            <DetailRow label="Account type" value={profile.accountType || 'Neup account'} />
            <DetailRow label="Neup ID" value={profile.neupId || 'Not available'} />
            <DetailRow label="Session refresh date" value={formatDate(profile.refreshBy)} />
            <DetailRow label="Session expiry" value={formatDate(profile.expiresOn)} last />
          </View>

          <Pressable accessibilityRole="button" accessibilityLabel="Open projects" style={styles.projectsCard} onPress={() => router.push('/projects')}>
            <View style={styles.projectsIcon}><Text style={styles.projectsIconText}>▦</Text></View>
            <View style={styles.projectsDetails}>
              <Text style={styles.projectsTitle}>Projects</Text>
              <Text style={styles.projectsCopy}>View projects connected to your Neup account.</Text>
            </View>
            <Text style={styles.projectsChevron}>›</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.signOutButton} onPress={confirmSignOut}>
            <Text style={styles.signOutText}>Sign out</Text>
          </Pressable>
          <Text style={styles.note}>Your sign-in is stored securely on this device.</Text>
        </> : <View style={styles.emptyCard}>
          <View style={styles.guestAvatar}><Text style={styles.avatarText}>?</Text></View>
          <Text style={styles.emptyTitle}>{expired ? 'Your session expired' : 'No account signed in'}</Text>
          <Text style={styles.stateCopy}>{error || 'Sign in with Neup to view your account profile.'}</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}><Text style={styles.primaryText}>Sign in to Neup</Text></Pressable>
        </View>}
      </ScrollView>
      <BottomNavigation active="profile" />
    </View>
  );
}

/** Renders one labeled account detail with a consistent divider. */
function DetailRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return <View style={[styles.detailRow, last && styles.detailRowLast]}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text numberOfLines={1} style={styles.detailValue}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 76, paddingHorizontal: 20, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  backGlyph: { color: COLORS.text, fontSize: 31, lineHeight: 34, marginTop: -3 },
  headerText: { flex: 1 },
  eyebrow: { color: COLORS.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginTop: 3 },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 13 },
  profileCard: { alignItems: 'center', padding: 23, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 21 },
  avatar: { width: 82, height: 82, borderRadius: 28, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.primary, fontSize: 26, fontWeight: '800' },
  name: { color: COLORS.text, fontSize: 19, fontWeight: '800', marginTop: 13, textAlign: 'center' },
  neupId: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  activeBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.primarySoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, marginTop: 13 },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  activeText: { color: COLORS.primary, fontSize: 10, fontWeight: '700' },
  detailsCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 19, paddingHorizontal: 16, paddingTop: 15 },
  sectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginBottom: 4 },
  detailRow: { minHeight: 48, borderBottomWidth: 1, borderBottomColor: COLORS.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 15 },
  detailRowLast: { borderBottomWidth: 0 },
  detailLabel: { color: COLORS.textMuted, fontSize: 11 },
  detailValue: { flex: 1, color: COLORS.text, textAlign: 'right', fontSize: 11, fontWeight: '600' },
  projectsCard: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, backgroundColor: COLORS.surface, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border },
  projectsIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  projectsIconText: { color: COLORS.primary, fontSize: 20 },
  projectsDetails: { flex: 1 },
  projectsTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  projectsCopy: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  projectsChevron: { color: COLORS.textMuted, fontSize: 24, paddingHorizontal: 3 },
  signOutButton: { minHeight: 48, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: '#F3C6C6', alignItems: 'center', justifyContent: 'center' },
  signOutText: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },
  note: { color: COLORS.textMuted, fontSize: 10, textAlign: 'center' },
  emptyCard: { alignItems: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, padding: 24, marginTop: 5 },
  guestAvatar: { width: 64, height: 64, borderRadius: 22, backgroundColor: COLORS.surfaceMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 7 },
  stateCopy: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  primaryButton: { minHeight: 45, borderRadius: 14, backgroundColor: COLORS.primary, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  secondaryButton: { borderRadius: 13, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 10, marginTop: 13 },
  secondaryText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
});
