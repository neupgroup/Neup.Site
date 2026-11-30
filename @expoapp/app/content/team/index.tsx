import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../components/BottomNavigation';
import useSiteApi from '../../../hooks/useSiteApi';

type Team = { slug: string; name: string; description?: string | null };
type Member = { slug: string; name: string; role?: string | null; team?: string | null; email?: string | null };

/** Loads and displays the teams and their member totals for the active project. */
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

  useEffect(() => { void loadTeams(); }, [loadTeams]);
  useEffect(() => { if (apiError) { setError(apiError); setLoading(false); } }, [apiError]);

  function memberCount(teamSlug: string) {
    return members.filter((member) => member.team === teamSlug).length;
  }

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to content" style={styles.backButton} onPress={() => router.back()}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Teams</Text></View>
      <View style={styles.countBadge}><Text style={styles.countText}>{teams.length}</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadTeams(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading teams…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Teams could not load</Text><Text style={styles.muted}>{error}</Text></View>}
      {!loading && !error && teams.map((team) => <Pressable key={team.slug} onPress={() => router.push(`/content/team/groups/${encodeURIComponent(team.slug)}`)} style={styles.teamCard}>
        <View style={styles.teamIcon}><Text style={styles.teamInitial}>{team.name?.slice(0, 1).toUpperCase() || 'T'}</Text></View>
        <View style={styles.teamDetails}>
          <Text style={styles.teamName}>{team.name || 'Untitled team'}</Text>
          <Text numberOfLines={1} style={styles.teamDescription}>{team.description || `${memberCount(team.slug)} members`}</Text>
        </View>
        <Text style={styles.memberCount}>{memberCount(team.slug)}</Text><Text style={styles.chevron}>›</Text>
      </Pressable>)}
      {!loading && !error && teams.length === 0 && <View style={styles.messageCard}><Text style={styles.emptyTitle}>No teams yet</Text><Text style={styles.muted}>Teams created for this project will appear here.</Text></View>}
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
  title: { color: '#173D35', fontSize: 24, fontWeight: '800', marginTop: 3 },
  countBadge: { minWidth: 34, height: 34, borderRadius: 12, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  countText: { color: '#658B4F', fontSize: 13, fontWeight: '800' },
  list: { paddingHorizontal: 20, paddingTop: 11, gap: 10 },
  teamCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18 },
  teamIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  teamInitial: { color: '#658B4F', fontSize: 17, fontWeight: '800' },
  teamDetails: { flex: 1 },
  teamName: { color: '#173D35', fontSize: 14, fontWeight: '700' },
  teamDescription: { color: '#70817C', fontSize: 11, marginTop: 4 },
  memberCount: { color: '#658B4F', fontSize: 11, fontWeight: '700' },
  chevron: { color: '#70817C', fontSize: 23, paddingHorizontal: 2 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, padding: 21 },
  errorTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '800', marginBottom: 6 },
  emptyTitle: { color: '#173D35', fontSize: 14, fontWeight: '800', marginBottom: 6 },
});
