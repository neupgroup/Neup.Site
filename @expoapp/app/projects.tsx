import * as SecureStore from 'expo-secure-store';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import appInfo from '@base/appinfo.json';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  type TextProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import BottomNavigation from '../components/BottomNavigation';

type Project = {
  id: string;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  status?: string | null;
};

const API_PREFIX = '/bridge/api.v1';
const COLORS = {
  background: '#F6F8F6', surface: '#FFFFFF', surfaceMuted: '#EEF2EF', text: '#173D35',
  textMuted: '#70817C', border: '#E5EAE6', primary: '#658B4F', primarySoft: '#E5EDDF', danger: '#B91C1C',
};

/** Applies the shared Outfit font face while preserving the requested weight. */
function Text(props: TextProps) {
  const weight = StyleSheet.flatten(props.style)?.fontWeight;
  const fontFamily = weight === '800' || weight === '900' ? 'Outfit-Bold'
    : weight === '700' || weight === '600' ? 'Outfit-SemiBold'
      : weight === '500' ? 'Outfit-Medium' : 'Outfit-Regular';
  return <NativeText {...props} style={[props.style, { fontFamily }]} />;
}

/** Removes trailing slashes from the saved site API URL. */
function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

/** Reads the signed-in account's complete project list from the site API. */
async function fetchProjects(baseUrl: string, token: string) {
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}${API_PREFIX}/projects`, {
    headers: { Accept: 'application/json', 'x-auth': token },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const error = typeof payload.error === 'string' ? payload.error : payload.error?.[0]?.message;
    throw new Error(error || `Projects could not be loaded (${response.status}).`);
  }
  return (payload.projects ?? payload.sites ?? []) as Project[];
}

/** Lists every project returned for the signed-in Neup account. */
export default function ProjectsPage() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token, authenticated } = useAuthSession();
  const [baseUrl, setBaseUrl] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void Promise.all([
      SecureStore.getItemAsync('site-manager.base-url'),
      SecureStore.getItemAsync('site-manager.site'),
    ]).then(([savedUrl, savedProject]) => {
      setBaseUrl(savedUrl || appInfo.apiBaseUrl);
      if (savedProject) setSelectedProject(savedProject);
    });
  }, []);

  /** Loads the project collection and keeps request errors visible on this page. */
  const loadProjects = useCallback(async () => {
    if (!baseUrl || !token) {
      setProjects([]);
      setLoading(false);
      return;
    }
    setError('');
    try {
      setProjects(await fetchProjects(baseUrl, token));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [baseUrl, token]);

  /** Saves the chosen project for all project-scoped API requests in the app. */
  async function selectProject(projectId: string) {
    await SecureStore.setItemAsync('site-manager.site', projectId);
    setSelectedProject(projectId);
    router.replace('/');
  }

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to site management" style={styles.backButton} onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>NEUP · SITE TOOLS</Text>
          <Text style={styles.title}>Projects</Text>
        </View>
        <View style={styles.countBadge}><Text style={styles.countText}>{projects.length}</Text></View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadProjects(); }} tintColor={COLORS.primary} />}
      >
        <View style={styles.intro}>
          <Text style={styles.sectionTitle}>All projects</Text>
          <Text style={styles.sectionCopy}>Projects available to your Neup account.</Text>
        </View>

        {loading && <View style={styles.centerState}><ActivityIndicator color={COLORS.primary} /><Text style={styles.stateCopy}>Loading projects…</Text></View>}
        {!loading && !authenticated && <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Sign in to view projects</Text>
          <Text style={styles.stateCopy}>Your projects are tied to your Neup account.</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}><Text style={styles.primaryButtonText}>Sign in to Neup</Text></Pressable>
        </View>}
        {!loading && authenticated && !baseUrl && <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Connect a site first</Text>
          <Text style={styles.stateCopy}>Add your Neup site API URL in Settings to load its projects.</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.replace('/')}><Text style={styles.primaryButtonText}>Open site management</Text></Pressable>
        </View>}
        {!loading && Boolean(error) && <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Projects could not load</Text>
          <Text style={styles.stateCopy}>{error}</Text>
          <Pressable style={styles.secondaryButton} onPress={() => { setLoading(true); void loadProjects(); }}><Text style={styles.secondaryButtonText}>Try again</Text></Pressable>
        </View>}
        {!loading && !error && baseUrl && token && projects.map((project, index) => (
          <Pressable key={project.id || `${project.name}-${index}`} accessibilityRole="button" accessibilityState={{ selected: selectedProject === project.id }} onPress={() => { void selectProject(project.id); }} style={[styles.projectCard, selectedProject === project.id && styles.projectCardSelected]}>
            <View style={styles.projectIcon}><Text style={styles.projectInitial}>{project.name?.slice(0, 1).toUpperCase() || 'P'}</Text></View>
            <View style={styles.projectDetails}>
              <Text style={styles.projectName}>{project.name || 'Untitled project'}</Text>
              <Text numberOfLines={2} style={styles.projectDescription}>{project.description || 'Neup project'}</Text>
            </View>
            {project.status ? <View style={styles.statusBadge}><Text style={styles.statusText}>{project.status}</Text></View> : null}
            {selectedProject === project.id && <Text style={styles.selectedMark}>✓</Text>}
          </Pressable>
        ))}
        {!loading && !error && baseUrl && token && projects.length === 0 && <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No projects yet</Text>
          <Text style={styles.stateCopy}>Projects you can access will appear here.</Text>
        </View>}
      </ScrollView>
      <BottomNavigation active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 76, paddingHorizontal: 20, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  backGlyph: { color: COLORS.text, fontSize: 31, lineHeight: 34, marginTop: -3 },
  headerText: { flex: 1 },
  eyebrow: { color: COLORS.primary, fontSize: 9, fontWeight: '800', letterSpacing: 1.3 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginTop: 3 },
  countBadge: { minWidth: 34, height: 34, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  countText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 11 },
  intro: { marginBottom: 3 },
  sectionTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sectionCopy: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  projectCard: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 13 },
  projectCardSelected: { borderColor: COLORS.primary, backgroundColor: '#F9FCF7' },
  projectIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  projectInitial: { color: COLORS.primary, fontSize: 17, fontWeight: '800' },
  projectDetails: { flex: 1 },
  projectName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  projectDescription: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  statusBadge: { backgroundColor: COLORS.surfaceMuted, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5 },
  statusText: { color: COLORS.textMuted, fontSize: 9, fontWeight: '700', textTransform: 'capitalize' },
  selectedMark: { color: COLORS.primary, fontSize: 18, fontWeight: '800' },
  centerState: { alignItems: 'center', gap: 10, paddingVertical: 45 },
  stateCopy: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  emptyCard: { alignItems: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, padding: 23, marginTop: 4 },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 7 },
  primaryButton: { minHeight: 45, borderRadius: 14, backgroundColor: COLORS.primary, paddingHorizontal: 15, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  errorCard: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 17, padding: 17, alignItems: 'center' },
  errorTitle: { color: COLORS.danger, fontSize: 14, fontWeight: '800', marginBottom: 7 },
  secondaryButton: { borderRadius: 13, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 10, marginTop: 13 },
  secondaryButtonText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
});
