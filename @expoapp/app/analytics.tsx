import * as SecureStore from 'expo-secure-store';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import appInfo from '@base/appinfo.json';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../components/BottomNavigation';

type Metrics = { projects: number; teams: number; blogs: number; redirects: number; jobs: number };
const EMPTY_METRICS: Metrics = { projects: 0, teams: 0, blogs: 0, redirects: 0, jobs: 0 };
const API_PREFIX = '/bridge/api.v1';
const METRIC_CARDS: { key: keyof Metrics; title: string; icon: string }[] = [
  { key: 'projects', title: 'Projects', icon: '⌂' },
  { key: 'teams', title: 'Teams', icon: '♙' },
  { key: 'blogs', title: 'Blog posts', icon: '▤' },
  { key: 'redirects', title: 'Redirects', icon: '↗' },
  { key: 'jobs', title: 'Job postings', icon: '▣' },
];

/** Reads a JSON API response and reports its server error when the request fails. */
async function getApiPayload(baseUrl: string, token: string, path: string, project?: string) {
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${API_PREFIX}${path}`, {
    headers: { Accept: 'application/json', [project ? 'token' : 'x-auth']: token, ...(project ? { 'x-project': project } : {}) },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = typeof payload.error === 'string' ? payload.error : payload.error?.[0]?.message;
    throw new Error(message || `Analytics data could not be loaded (${response.status}).`);
  }
  return payload;
}

/** Counts records from the collection shapes returned by the bridge APIs. */
function collectionCount(payload: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) if (Array.isArray(payload[key])) return (payload[key] as unknown[]).length;
  return 0;
}

/** Displays live project and content totals from the connected Neup.Site API. */
export default function AnalyticsPage() {
  const insets = useSafeAreaInsets();
  const { token, authenticated } = useAuthSession();
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  /** Loads the signed-in account's project total and active project's content totals. */
  const loadMetrics = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    setError('');
    try {
      const [savedBaseUrl, savedProject] = await Promise.all([
        SecureStore.getItemAsync('site-manager.base-url'),
        SecureStore.getItemAsync('site-manager.site'),
      ]);
      const baseUrl = (savedBaseUrl || appInfo.apiBaseUrl).replace(/\/+$/, '');
      const projectPayload = await getApiPayload(baseUrl, token, '/projects');
      const projectRows = (projectPayload.projects ?? projectPayload.sites ?? []) as { id?: string }[];
      const project = savedProject || projectRows[0]?.id || '';
      if (!project) {
        setMetrics({ ...EMPTY_METRICS, projects: projectRows.length });
        return;
      }
      const [teams, blogs, redirects, jobs] = await Promise.all([
        getApiPayload(baseUrl, token, '/members/team', project),
        getApiPayload(baseUrl, token, '/articles', project),
        getApiPayload(baseUrl, token, '/redirects', project),
        getApiPayload(baseUrl, token, '/careers', project),
      ]);
      setMetrics({
        projects: projectRows.length,
        teams: collectionCount(teams, 'teams', 'data'),
        blogs: collectionCount(blogs, 'data', 'articles'),
        redirects: collectionCount(redirects, 'redirects', 'data'),
        jobs: collectionCount(jobs, 'data', 'postings'),
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { void loadMetrics(); }, [loadMetrics]);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Text style={styles.eyebrow}>NEUP · SITE TOOLS</Text>
      <Text style={styles.title}>Analytics</Text>
      <Text style={styles.subtitle}>A live overview of your projects and content.</Text>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadMetrics(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading analytics…</Text></View>}
      {!loading && !authenticated && <View style={styles.messageCard}><Text style={styles.cardTitle}>Sign in to view analytics</Text><Text style={styles.muted}>Project and content totals are available after you sign in to Neup.</Text></View>}
      {!loading && authenticated && Boolean(error) && <View style={styles.messageCard}><Text style={styles.errorTitle}>Analytics unavailable</Text><Text style={styles.muted}>{error}</Text><Pressable onPress={() => { setLoading(true); void loadMetrics(); }} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View>}
      {!loading && authenticated && !error && <View style={styles.grid}>
        {METRIC_CARDS.map((card) => <View key={card.key} style={styles.metricCard}>
          <View style={styles.metricTop}><Text style={styles.metricIcon}>{card.icon}</Text><Text style={styles.metricValue}>{metrics[card.key]}</Text></View>
          <Text style={styles.metricTitle}>{card.title}</Text>
        </View>)}
      </View>}
    </ScrollView>
    <BottomNavigation active="analytics" />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F6' },
  header: { paddingHorizontal: 22, paddingTop: 15, paddingBottom: 15 },
  eyebrow: { color: '#658B4F', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#173D35', fontSize: 29, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 },
  subtitle: { color: '#70817C', fontSize: 12, marginTop: 6 },
  content: { paddingHorizontal: 20, paddingTop: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  metricCard: { width: '48%', minHeight: 115, flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAE6', padding: 15, justifyContent: 'space-between' },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricIcon: { color: '#658B4F', fontSize: 19, width: 34, height: 34, textAlign: 'center', textAlignVertical: 'center', backgroundColor: '#E5EDDF', borderRadius: 12, overflow: 'hidden' },
  metricValue: { color: '#173D35', fontSize: 26, fontWeight: '800' },
  metricTitle: { color: '#70817C', fontSize: 11, fontWeight: '600', marginTop: 10 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 45 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  messageCard: { alignItems: 'center', padding: 22, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAE6' },
  cardTitle: { color: '#173D35', fontSize: 15, fontWeight: '800', marginBottom: 7 },
  errorTitle: { color: '#B91C1C', fontSize: 15, fontWeight: '800', marginBottom: 7 },
  retry: { backgroundColor: '#658B4F', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, marginTop: 12 },
  retryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
