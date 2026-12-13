import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../../components/BottomNavigation';
import useSiteApi from '../../../../hooks/useSiteApi';

type Member = {
  slug: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
  displayImage?: string | null;
  bio?: string | null;
  description?: string | null;
  phone?: string | null;
  team?: string | null;
};

/** Displays one member record with its team and contact information. */
export default function TeamMemberDetailPage() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const slug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const initials = useMemo(() => (member?.name || '?').trim().slice(0, 1).toUpperCase(), [member?.name]);

  /** Loads the project-scoped member by its public slug--id reference. */
  const loadMember = useCallback(async () => {
    if (apiLoading || apiError || !slug) return;
    setError('');
    try {
      const result = await request<{ data?: Member }>(`/members/${encodeURIComponent(slug)}`);
      setMember(result.data ?? null);
      if (!result.data) setError('Member not found.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load this member.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiError, apiLoading, request, slug]);

  useEffect(() => { void loadMember(); }, [loadMember]);
  useEffect(() => { if (apiError) { setError(apiError); setLoading(false); } }, [apiError]);

  /** Confirms and removes the member through the project-scoped members API. */
  function confirmDropMember() {
    if (!member || !slug || deleting) return;
    Alert.alert('Drop this member?', `${member.name || 'This member'} will be removed from the site.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Drop member', style: 'destructive', onPress: () => { void dropMember(); } },
    ]);
  }

  /** Deletes the member and returns to the member's team or team list. */
  async function dropMember() {
    if (!slug) return;
    setDeleting(true);
    try {
      await request(`/members/${encodeURIComponent(slug)}`, { method: 'DELETE' });
      router.replace(member?.team ? `/content/team/group/${encodeURIComponent(member.team)}` : '/content/team');
    } catch (cause) {
      Alert.alert('Could not drop member', cause instanceof Error ? cause.message : 'Please try again.');
      setDeleting(false);
    }
  }

  const rows = member ? [
    ['Email', member.email], ['Phone', member.phone], ['Role', member.role], ['Status', member.status],
  ].filter((row): row is [string, string] => Boolean(row[1])) : [];

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to team group" style={styles.backButton} onPress={() => router.back()}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MEMBER</Text><Text numberOfLines={1} style={styles.title}>Member profile</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadMember(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading member…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Member could not load</Text><Text style={styles.muted}>{error}</Text></View>}
      {!loading && !error && member && <>
        <View style={styles.profileCard}>
          {member.displayImage ? <Image source={{ uri: member.displayImage }} style={styles.avatar} /> : <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>}
          <Text style={styles.name}>{member.name || 'Unnamed member'}</Text>
          {member.role ? <Text style={styles.role}>{member.role}</Text> : null}
          {member.team ? <Pressable accessibilityRole="link" onPress={() => router.push(`/content/team/group/${encodeURIComponent(member.team!)}`)} style={styles.teamChip}><Text style={styles.teamChipText}>View team group</Text><Text style={styles.teamChevron}>›</Text></Pressable> : <Text style={styles.noTeam}>Not assigned to a team</Text>}
        </View>
        {member.description || member.bio ? <View style={styles.detailsCard}><Text style={styles.sectionTitle}>About</Text><Text style={styles.bio}>{member.description || member.bio}</Text></View> : null}
        <View style={styles.detailsCard}>
          <Text style={styles.sectionTitle}>Details</Text>
          {rows.length ? rows.map(([label, value], index) => <View key={label} style={[styles.detailRow, index === rows.length - 1 && styles.detailRowLast]}>
            <Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text>
          </View>) : <Text style={styles.muted}>No additional member details.</Text>}
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/content/team/members/${encodeURIComponent(member.slug)}/edit`)} style={styles.editButton}><Text style={styles.editButtonText}>Edit member</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Drop member from this site" disabled={deleting} style={[styles.dropButton, deleting && styles.dropButtonDisabled]} onPress={confirmDropMember}>
          <Text style={styles.dropButtonText}>{deleting ? 'Dropping member…' : 'Drop member'}</Text>
        </Pressable>
      </>}
    </ScrollView>
    <BottomNavigation active="content" />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F6' },
  header: { minHeight: 75, paddingHorizontal: 20, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', alignItems: 'center', justifyContent: 'center' },
  backGlyph: { color: '#173D35', fontSize: 31, lineHeight: 34, marginTop: -3 },
  headerCopy: { flex: 1 },
  eyebrow: { color: '#658B4F', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: '#173D35', fontSize: 22, fontWeight: '800', marginTop: 3 },
  content: { paddingHorizontal: 20, paddingTop: 11, gap: 12 },
  profileCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 20, padding: 22 },
  avatar: { width: 75, height: 75, borderRadius: 25, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#658B4F', fontSize: 24, fontWeight: '800' },
  name: { color: '#173D35', fontSize: 18, fontWeight: '800', marginTop: 12, textAlign: 'center' },
  role: { color: '#70817C', fontSize: 12, marginTop: 4 },
  teamChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E5EDDF', borderRadius: 11, paddingHorizontal: 11, paddingVertical: 7, marginTop: 13 },
  teamChipText: { color: '#658B4F', fontSize: 10, fontWeight: '700' },
  teamChevron: { color: '#658B4F', fontSize: 15, marginTop: -1 },
  noTeam: { color: '#70817C', fontSize: 10, marginTop: 13 },
  editButton: { minHeight: 46, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D8E2D5', alignItems: 'center', justifyContent: 'center' },
  editButtonText: { color: '#466C3D', fontSize: 13, fontWeight: '800' },
  detailsCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, paddingHorizontal: 16, paddingTop: 15, paddingBottom: 13 },
  sectionTitle: { color: '#173D35', fontSize: 14, fontWeight: '800', marginBottom: 7 },
  bio: { color: '#70817C', fontSize: 12, lineHeight: 18 },
  detailRow: { minHeight: 45, borderBottomWidth: 1, borderBottomColor: '#E5EAE6', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 15 },
  detailRowLast: { borderBottomWidth: 0 },
  detailLabel: { color: '#70817C', fontSize: 11 },
  detailValue: { flex: 1, color: '#173D35', textAlign: 'right', fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, padding: 20 },
  errorTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '800', marginBottom: 6 },
  dropButton: { minHeight: 48, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F3C6C6', alignItems: 'center', justifyContent: 'center' },
  dropButtonDisabled: { opacity: 0.6 },
  dropButtonText: { color: '#B91C1C', fontSize: 13, fontWeight: '700' },
});
