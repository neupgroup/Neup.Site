import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../components/BottomNavigation';
import useSiteApi from '../../../hooks/useSiteApi';

type Team = { slug: string; name: string; description?: string | null };
type Member = { slug: string; name: string; role?: string | null; team?: string | null; email?: string | null; displayImage?: string | null };

/** Displays each team with its description and member cards grouped below it. */
export default function TeamGroupsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  /** Retrieves the current project's teams and members from the Neup bridge API. */
  const loadTeams = useCallback(async () => {
    if (apiLoading || apiError) return;
    setError('');
    try {
      const [teamResponse, memberResponse] = await Promise.all([
        request<{ teams?: Team[]; data?: Team[] }>('/members/team'),
        request<{ members?: Member[]; data?: Member[] }>('/members'),
      ]);
      setTeams(teamResponse.teams ?? teamResponse.data ?? []);
      setMembers(memberResponse.members ?? memberResponse.data ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load teams.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiError, apiLoading, request]);

  useFocusEffect(useCallback(() => { void loadTeams(); }, [loadTeams]));
  useEffect(() => { if (apiError) { setError(apiError); setLoading(false); } }, [apiError]);

  /** Opens the group details by the public slug--id reference. */
  function openGroup(team: Team) {
    router.push(`/content/team/group/${encodeURIComponent(team.slug)}`);
  }

  /** Opens the member profile by the public slug--id reference. */
  function openMember(member: Member) {
    router.push(`/content/team/member/${encodeURIComponent(member.slug)}`);
  }

  /** Renders a navigable member card in its group's member list. */
  function renderMember(member: Member) {
    const initial = member.name?.trim().slice(0, 1).toUpperCase() || '?';
    return <Pressable key={member.slug} accessibilityRole="button" onPress={() => openMember(member)} style={styles.memberCard}>
      {member.displayImage ? <Image source={{ uri: member.displayImage }} style={styles.memberAvatar} /> : <View style={styles.memberAvatarFallback}><Text style={styles.memberInitial}>{initial}</Text></View>}
      <View style={styles.memberDetails}>
        <Text numberOfLines={1} style={styles.memberName}>{member.name || 'Unnamed member'}</Text>
        <Text numberOfLines={1} style={styles.memberRole}>{member.role || member.email || 'Team member'}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>;
  }

  const unassignedMembers = members.filter((member) => !member.team);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to content" style={styles.backButton} onPress={() => router.back()}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Teams & members</Text></View>
      <View style={styles.countBadge}><Text style={styles.countText}>{members.length}</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadTeams(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading teams…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Teams could not load</Text><Text style={styles.muted}>{error}</Text></View>}
      {!loading && !error && <Pressable accessibilityRole="button" onPress={() => router.push('/content/team/new')} style={styles.createCard}>
        <View style={styles.createIcon}><Text style={styles.createIconText}>＋</Text></View><View style={styles.groupCopy}><Text style={styles.createTitle}>Create a team</Text><Text style={styles.groupDescription}>Add a new team to this site.</Text></View><Text style={styles.chevron}>›</Text>
      </Pressable>}
      {!loading && !error && teams.map((team) => {
        const teamMembers = members.filter((member) => member.team === team.slug);
        return <View key={team.slug} style={styles.groupSection}>
          <Pressable accessibilityRole="button" onPress={() => openGroup(team)} style={styles.groupHeader}>
            <View style={styles.groupIcon}><Text style={styles.groupInitial}>{team.name?.slice(0, 1).toUpperCase() || 'T'}</Text></View>
            <View style={styles.groupCopy}><Text style={styles.groupTitle}>{team.name || 'Untitled team'}</Text><Text style={styles.groupDescription}>{team.description || 'No description has been added.'}</Text></View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
          <View style={styles.memberList}>
            {teamMembers.length ? teamMembers.map(renderMember) : <View style={styles.emptyMembers}><Text style={styles.muted}>No members in this team yet.</Text></View>}
          </View>
        </View>;
      })}
      {!loading && !error && teams.length === 0 && <View style={styles.messageCard}><Text style={styles.muted}>Teams created for this project will appear here.</Text></View>}
      {!loading && !error && unassignedMembers.length > 0 && <View style={styles.groupSection}>
        <View style={styles.groupHeader}><View style={styles.groupIcon}><Text style={styles.groupInitial}>＋</Text></View><View style={styles.groupCopy}><Text style={styles.groupTitle}>Unassigned members</Text><Text style={styles.groupDescription}>Members not assigned to a team.</Text></View></View>
        <View style={styles.memberList}>{unassignedMembers.map(renderMember)}</View>
      </View>}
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
  list: { paddingHorizontal: 20, paddingTop: 11, gap: 16 },
  createCard: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C9D9C2', borderStyle: 'dashed', borderRadius: 17 },
  createIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  createIconText: { color: '#658B4F', fontSize: 23, lineHeight: 26 },
  createTitle: { color: '#173D35', fontSize: 13, fontWeight: '700' },
  groupSection: { gap: 8 },
  groupHeader: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18 },
  groupIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  groupInitial: { color: '#658B4F', fontSize: 17, fontWeight: '800' },
  groupCopy: { flex: 1 },
  groupTitle: { color: '#173D35', fontSize: 14, fontWeight: '800' },
  groupDescription: { color: '#70817C', fontSize: 11, lineHeight: 16, marginTop: 4 },
  memberList: { gap: 7, paddingLeft: 12 },
  memberCard: { minHeight: 63, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 15 },
  memberAvatar: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#E5EDDF' },
  memberAvatarFallback: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  memberInitial: { color: '#658B4F', fontSize: 14, fontWeight: '800' },
  memberDetails: { flex: 1 },
  memberName: { color: '#173D35', fontSize: 13, fontWeight: '700' },
  memberRole: { color: '#70817C', fontSize: 10, marginTop: 4 },
  chevron: { color: '#70817C', fontSize: 22, paddingHorizontal: 2 },
  emptyMembers: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderStyle: 'dashed', borderRadius: 15, padding: 14 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, padding: 21 },
  errorTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '800', marginBottom: 6 },
});
