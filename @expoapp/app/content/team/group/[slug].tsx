import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../../components/BottomNavigation';
import useSiteApi from '../../../../hooks/useSiteApi';

type Team = { slug: string; name: string; description?: string | null; status?: string | null };
type Member = { slug: string; name: string; role?: string | null; email?: string | null; displayImage?: string | null; team?: string | null; status?: string | null };

/** Shows one team group and provides links to its member profiles. */
export default function TeamGroupDetailPage() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const slug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  /** Retrieves the requested group and its project-scoped members. */
  const loadGroup = useCallback(async () => {
    if (apiLoading || apiError || !slug) return;
    setError('');
    try {
      const [teamResponse, memberResponse] = await Promise.all([
        request<{ data?: Team; team?: Team }>(`/members/team/${encodeURIComponent(slug)}`),
        request<{ data?: Member[]; members?: Member[] }>('/members'),
      ]);
      const selectedTeam = teamResponse.data ?? teamResponse.team ?? null;
      setTeam(selectedTeam);
      setMembers((memberResponse.data ?? memberResponse.members ?? []).filter((member) => member.team === slug));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load this team.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiError, apiLoading, request, slug]);

  useFocusEffect(useCallback(() => { void loadGroup(); }, [loadGroup]));
  useEffect(() => { if (apiError) { setError(apiError); setLoading(false); } }, [apiError]);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to teams" style={styles.backButton} onPress={() => router.back()}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM GROUP</Text><Text numberOfLines={1} style={styles.title}>{team?.name || 'Team details'}</Text></View>
      <View style={styles.countBadge}><Text style={styles.countText}>{members.length}</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadGroup(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading team…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Team could not load</Text><Text style={styles.muted}>{error}</Text></View>}
      {!loading && !error && team && <>
        <View style={styles.detailCard}>
          <View style={styles.groupAvatar}><Text style={styles.groupInitial}>{team.name?.slice(0, 1).toUpperCase() || 'T'}</Text></View>
          <Text style={styles.teamName}>{team.name}</Text>
          <Text style={styles.description}>{team.description || 'No team description has been added.'}</Text>
          {team.status ? <Text style={styles.status}>{team.status}</Text> : null}
          <Pressable accessibilityRole="button" onPress={() => router.push(`/content/team/group/${encodeURIComponent(team.slug)}/edit`)} style={styles.editButton}><Text style={styles.editButtonText}>Edit team</Text></Pressable>
        </View>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Members</Text><Text style={styles.memberTotal}>{members.length} total</Text></View>
        <Pressable accessibilityRole="button" onPress={() => router.push(`/content/team/groups/${encodeURIComponent(slug || '')}/members/new`)} style={styles.createCard}>
          <View style={styles.createIcon}><Text style={styles.createIconText}>＋</Text></View><View style={styles.memberDetails}><Text style={styles.createTitle}>Add a member</Text><Text style={styles.memberRole}>Add someone to this team.</Text></View><Text style={styles.chevron}>›</Text>
        </Pressable>
        {members.map((member) => <Pressable key={member.slug} onPress={() => router.push(`/content/team/member/${encodeURIComponent(member.slug)}`)} style={styles.memberCard}>
          <View style={styles.memberAvatar}><Text style={styles.memberInitial}>{member.name?.slice(0, 1).toUpperCase() || '?'}</Text></View>
          <View style={styles.memberDetails}><Text style={styles.memberName}>{member.name || 'Unnamed member'}</Text><Text style={styles.memberRole}>{member.role || member.email || 'Team member'}</Text></View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>)}
        {members.length === 0 && <View style={styles.messageCard}><Text style={styles.muted}>Members added to this team will appear here.</Text></View>}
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
  countBadge: { minWidth: 34, height: 34, borderRadius: 12, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  countText: { color: '#658B4F', fontSize: 13, fontWeight: '800' },
  list: { paddingHorizontal: 20, paddingTop: 10, gap: 10 },
  detailCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 19, padding: 21, marginBottom: 8 },
  groupAvatar: { width: 62, height: 62, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5EDDF' },
  groupInitial: { color: '#658B4F', fontSize: 23, fontWeight: '800' },
  teamName: { color: '#173D35', fontSize: 18, fontWeight: '800', marginTop: 12 },
  description: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
  status: { color: '#658B4F', fontSize: 10, fontWeight: '700', textTransform: 'capitalize', marginTop: 11, backgroundColor: '#E5EDDF', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, overflow: 'hidden' },
  editButton: { minHeight: 39, borderWidth: 1, borderColor: '#D8E2D5', borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  editButtonText: { color: '#466C3D', fontSize: 12, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 2 },
  sectionTitle: { color: '#173D35', fontSize: 15, fontWeight: '800' },
  memberTotal: { color: '#70817C', fontSize: 10, fontWeight: '600' },
  createCard: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C9D9C2', borderStyle: 'dashed', borderRadius: 16 },
  createIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  createIconText: { color: '#658B4F', fontSize: 22, lineHeight: 25 },
  createTitle: { color: '#173D35', fontSize: 13, fontWeight: '700' },
  memberCard: { minHeight: 67, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 16 },
  memberAvatar: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#EEF2EF', alignItems: 'center', justifyContent: 'center' },
  memberInitial: { color: '#658B4F', fontSize: 14, fontWeight: '800' },
  memberDetails: { flex: 1 },
  memberName: { color: '#173D35', fontSize: 13, fontWeight: '700' },
  memberRole: { color: '#70817C', fontSize: 10, marginTop: 4 },
  chevron: { color: '#70817C', fontSize: 22 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, padding: 20 },
  errorTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '800', marginBottom: 6 },
});
