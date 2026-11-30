import useSiteApi from '../hooks/useSiteApi';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../components/BottomNavigation';

type ActivityRecord = Record<string, unknown> & { id?: string; slug?: string; title?: string; name?: string; from?: string; createdAt?: string; updatedAt?: string };
type ActivityItem = { id: string; title: string; detail: string; date: Date; type: string };

const COLLECTIONS = [
  { path: '/articles', keys: ['data', 'articles'], label: 'Blog post' },
  { path: '/members/team', keys: ['teams', 'data'], label: 'Team' },
  { path: '/members', keys: ['members', 'data'], label: 'Member' },
  { path: '/redirects', keys: ['redirects', 'data'], label: 'Redirect' },
  { path: '/careers', keys: ['data', 'postings'], label: 'Job posting' },
] as const;

/** Selects the first collection array present in a bridge API response. */
function getRecords(payload: Record<string, unknown>, keys: readonly string[]) {
  for (const key of keys) if (Array.isArray(payload[key])) return payload[key] as ActivityRecord[];
  return [];
}

/** Formats activity timestamps into a readable date and time. */
function formatActivityDate(date: Date) {
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Loads recent timestamped changes across the active project's content collections. */
export default function ActivityPage() {
  const insets = useSafeAreaInsets();
  const { authenticated, loading, error, request } = useSiteApi();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  /** Fetches collection records and converts their timestamps into a unified feed. */
  const loadActivity = useCallback(async () => {
    if (loading || !authenticated || error) return;
    setLoadError('');
    try {
      const responses = await Promise.all(COLLECTIONS.map((collection) => request<Record<string, unknown>>(collection.path)));
      const activity = responses.flatMap((payload, index) => {
        const collection = COLLECTIONS[index];
        return getRecords(payload, collection.keys).flatMap((record, recordIndex) => {
          const timestamp = typeof record.updatedAt === 'string' ? record.updatedAt : record.createdAt;
          if (typeof timestamp !== 'string') return [];
          const date = new Date(timestamp);
          if (Number.isNaN(date.getTime())) return [];
          const title = record.title ?? record.name ?? record.from;
          const action = record.updatedAt ? 'Updated' : 'Created';
          return [{
            id: `${collection.path}:${record.slug ?? record.id ?? recordIndex}`,
            title: `${action} ${collection.label.toLowerCase()}`,
            detail: typeof title === 'string' && title.trim() ? title : collection.label,
            date,
            type: collection.label,
          }];
        });
      }).sort((first, second) => second.date.getTime() - first.date.getTime()).slice(0, 50);
      setItems(activity);
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Unable to load recent activity.');
    } finally {
      setFetching(false);
      setRefreshing(false);
    }
  }, [authenticated, error, loading, request]);

  useEffect(() => { void loadActivity(); }, [loadActivity]);

  const emptyMessage = useMemo(() => authenticated ? 'New dated changes will appear here as your content is updated.' : 'Sign in to see activity for your site.', [authenticated]);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Text style={styles.eyebrow}>NEUP · SITE TOOLS</Text>
      <Text style={styles.title}>Activity</Text>
      <Text style={styles.subtitle}>Recent changes across your site content.</Text>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadActivity(); }} tintColor="#658B4F" />}>
      {(loading || fetching) && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading activity…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Activity unavailable</Text><Text style={styles.muted}>{error}</Text></View>}
      {!loading && !error && Boolean(loadError) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Activity unavailable</Text><Text style={styles.muted}>{loadError}</Text><Pressable style={styles.retry} onPress={() => { setFetching(true); void loadActivity(); }}><Text style={styles.retryText}>Try again</Text></Pressable></View>}
      {!loading && !fetching && !error && !loadError && items.length === 0 && <View style={styles.messageCard}><Text style={styles.cardTitle}>No recent activity</Text><Text style={styles.muted}>{emptyMessage}</Text></View>}
      {!loading && !error && !loadError && items.map((item) => <View key={item.id} style={styles.activityRow}>
        <View style={styles.timeline}><View style={styles.dot} /><View style={styles.line} /></View>
        <View style={styles.activityCard}>
          <View style={styles.cardTop}><Text style={styles.activityTitle}>{item.title}</Text><Text style={styles.date}>{formatActivityDate(item.date)}</Text></View>
          <Text numberOfLines={2} style={styles.detail}>{item.detail}</Text>
          <Text style={styles.type}>{item.type}</Text>
        </View>
      </View>)}
    </ScrollView>
    <BottomNavigation active="home" />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F6' },
  header: { paddingHorizontal: 22, paddingTop: 15, paddingBottom: 15 },
  eyebrow: { color: '#658B4F', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#173D35', fontSize: 29, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 },
  subtitle: { color: '#70817C', fontSize: 12, marginTop: 6 },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 45 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', padding: 22, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAE6' },
  cardTitle: { color: '#173D35', fontSize: 15, fontWeight: '800', marginBottom: 7 },
  errorTitle: { color: '#B91C1C', fontSize: 15, fontWeight: '800', marginBottom: 7 },
  retry: { backgroundColor: '#658B4F', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, marginTop: 12 },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  activityRow: { flexDirection: 'row', gap: 11 },
  timeline: { width: 13, alignItems: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#658B4F', marginTop: 18 },
  line: { flex: 1, width: 1, backgroundColor: '#DDE5DB', marginTop: 5 },
  activityCard: { flex: 1, padding: 14, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5EAE6' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  activityTitle: { flex: 1, color: '#173D35', fontSize: 13, fontWeight: '800' },
  date: { color: '#70817C', fontSize: 9 },
  detail: { color: '#425C55', fontSize: 12, marginTop: 7 },
  type: { color: '#658B4F', fontSize: 9, fontWeight: '700', marginTop: 8 },
});
