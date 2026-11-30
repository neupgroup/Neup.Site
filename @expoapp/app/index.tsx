import * as SecureStore from 'expo-secure-store';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import appInfo from '@base/appinfo.json';
import BottomNavigation from '../components/BottomNavigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput,
  type TextProps,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Section = 'sites' | 'teams' | 'blogs' | 'redirects' | 'jobs' | 'settings';
type Site = { id: string; name: string; logoUrl?: string | null; description?: string | null; isDefault?: boolean; url?: string | null; domains?: unknown };
type SiteHealth = { running: boolean | null; checkedAt: Date | null; loading: boolean };
type Entry = Record<string, unknown> & { slug?: string; id?: string; name?: string; title?: string; status?: string; team?: string | null };
type Field = { name: string; label: string; multiline?: boolean; value?: string };
type RequestOptions = { method?: string; body?: unknown; site?: string; projectList?: boolean };
type DropTarget = { id: string | null; top: number; bottom: number; memberSlug?: string };

const API_PREFIX = '/bridge/api.v1';
const COLORS = {
  background: '#F6F8F6', surface: '#FFFFFF', surfaceMuted: '#EEF2EF', text: '#173D35',
  textMuted: '#70817C', border: '#E5EAE6', primary: '#658B4F', primarySoft: '#E5EDDF',
  success: '#4D7B50', danger: '#B91C1C',
};
const SECTION_LABELS: Partial<Record<Section, string>> = {
  sites: 'Home', teams: 'Teams', blogs: 'Blogs', redirects: 'Redirects', jobs: 'Jobs', settings: 'Settings',
};

/** Applies the app's Outfit font face while preserving style-defined weights. */
function Text(props: TextProps) {
  const weight = StyleSheet.flatten(props.style)?.fontWeight;
  const fontFamily = weight === '800' || weight === '900' ? 'Outfit-Bold'
    : weight === '700' || weight === '600' ? 'Outfit-SemiBold'
      : weight === '500' ? 'Outfit-Medium' : 'Outfit-Regular';
  return <NativeText {...props} style={[props.style, { fontFamily }]} />;
}

/** Converts the visible team board into the public reference format accepted by its API. */
function teamBoardPayload(teams: Entry[], members: Entry[]) {
  return {
    teams: teams.map((team) => String(team.slug)),
    groups: [
      ...teams.map((team) => ({
        team: String(team.slug),
        members: members.filter((member) => member.team === team.slug).map((member) => String(member.slug)),
      })),
      { team: null, members: members.filter((member) => !member.team).map((member) => String(member.slug)) },
    ],
  };
}

/** Strips trailing slashes and protocol path noise from the configured server URL. */
function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

/** Collects configured production and project URLs without exposing project details in Home. */
function getSiteUrl(project: Site | undefined) {
  if (!project) return '';
  const domains = project.domains;
  if (domains && typeof domains === 'object') {
    const production = (domains as Record<string, unknown>).production;
    if (production && typeof production === 'object' && typeof (production as Record<string, unknown>).url === 'string') {
      return normalizeSiteUrl((production as Record<string, unknown>).url as string);
    }
    if (production && typeof production === 'string') return normalizeSiteUrl(production);
  }
  return normalizeSiteUrl(project.url ?? '');
}

/** Adds HTTPS to a domain when its project URL omits a protocol. */
function normalizeSiteUrl(value: string) {
  const trimmed = value.trim();
  return trimmed ? (/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`) : '';
}

/** Sends authenticated requests to the selected site's bridge API. */
async function sendRequest<T>(baseUrl: string, token: string, options: RequestOptions, path: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) {
    headers[options.projectList ? 'x-auth' : 'token'] = token;
  }
  if (options.site) headers['x-project'] = options.site;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}${API_PREFIX}${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = typeof payload.error === 'string' ? payload.error : payload.error?.[0]?.message;
    throw new Error(message || `Request failed (${response.status}).`);
  }
  return payload as T;
}

/** Creates a safe text value for compact record cards. */
function displayValue(value: unknown, fallback = '—') {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

/** Removes article markup and decodes common HTML entities for native previews. */
function readableContent(value: unknown) {
  return typeof value === 'string'
    ? value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim()
    : 'No content';
}

/** Collects editable text fields and submits them from a native bottom sheet. */
function EditSheet({ visible, title, fields, submitLabel, onClose, onSubmit }: {
  visible: boolean; title: string; fields: Field[]; submitLabel: string;
  onClose: () => void; onSubmit: (values: Record<string, string>) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) setValues(Object.fromEntries(fields.map((field) => [field.name, field.value ?? ''])));
  }, [visible, fields]);

  /** Runs the form handler and keeps the sheet open when validation fails. */
  async function save() {
    setSaving(true);
    try {
      await onSubmit(values);
      onClose();
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.modalShade}>
        <View style={styles.sheet}>
          <View style={styles.sheetGrabber} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {fields.map((field) => (
              <View key={field.name} style={styles.fieldWrap}>
                <Text style={styles.fieldLabel}>{field.label}</Text>
                <TextInput
                  value={values[field.name] ?? ''}
                  onChangeText={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
                  placeholder={field.label}
                  placeholderTextColor={COLORS.textMuted}
                  multiline={field.multiline}
                  autoCapitalize={field.name === 'email' ? 'none' : 'sentences'}
                  style={[styles.input, field.multiline && styles.multilineInput]}
                />
              </View>
            ))}
          </ScrollView>
          <Pressable style={[styles.primaryButton, saving && styles.disabledButton]} disabled={saving} onPress={save}>
            {saving ? <ActivityIndicator color="white" /> : <Text style={styles.primaryButtonText}>{submitLabel}</Text>}
          </Pressable>
          <Pressable style={styles.cancelButton} onPress={onClose}><Text style={styles.cancelText}>Cancel</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** Provides a member row that can be dragged onto another team to reassign it. */
function DraggableMember({ member, draggingId, onStart, onDrop, onTargetLayout, dropTargets }: {
  member: Entry; draggingId: string | null; onStart: (memberId: string | null) => void;
  onDrop: (member: Entry, teamId: string | null, targetMemberSlug?: string) => void;
  onTargetLayout: (member: Entry, top: number, bottom: number) => void; dropTargets: DropTarget[];
}) {
  const translation = useRef(new Animated.ValueXY()).current;
  const rowRef = useRef<View>(null);
  const memberId = String(member.slug ?? member.id ?? '');
  const handlers = useRef({ member, onStart, onDrop, dropTargets });
  handlers.current = { member, onStart, onDrop, dropTargets };
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 5,
    onPanResponderGrant: () => handlers.current.onStart(memberId),
    onPanResponderMove: Animated.event([null, { dx: translation.x, dy: translation.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gesture) => {
      const rowTarget = handlers.current.dropTargets.find((item) => item.memberSlug && gesture.moveY >= item.top && gesture.moveY <= item.bottom);
      const target = rowTarget ?? handlers.current.dropTargets.find((item) => !item.memberSlug && gesture.moveY >= item.top && gesture.moveY <= item.bottom);
      if (target && (rowTarget || String(handlers.current.member.team ?? '') !== String(target.id ?? ''))) handlers.current.onDrop(handlers.current.member, target.id, rowTarget?.memberSlug);
      translation.setValue({ x: 0, y: 0 });
      handlers.current.onStart(null);
    },
    onPanResponderTerminate: () => { translation.setValue({ x: 0, y: 0 }); handlers.current.onStart(null); },
  })).current;
  const active = draggingId === memberId;
  return (
    <Animated.View ref={rowRef} onLayout={() => rowRef.current?.measureInWindow((_x, top, _width, height) => onTargetLayout(member, top, top + height))} {...panResponder.panHandlers} style={[styles.memberRow, active && styles.draggingRow, { transform: translation.getTranslateTransform() }]}>
      <Text style={styles.dragGrip}>⠿</Text>
      <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{displayValue(member.name, '?').slice(0, 1).toUpperCase()}</Text></View>
      <View style={styles.memberDetails}>
        <Text style={styles.recordTitle}>{displayValue(member.name)}</Text>
        <Text style={styles.recordSubtitle}>{displayValue(member.role, 'Team member')}</Text>
      </View>
      <Text style={styles.dragHint}>DRAG</Text>
    </Animated.View>
  );
}

/** Lets the team board reorder teams by dragging a header grip onto another team lane. */
function DraggableTeamGrip({ teamSlug, onStart, onDrop, dropTargets }: {
  teamSlug: string; onStart: (value: string | null) => void; onDrop: (source: string, target: string) => void; dropTargets: DropTarget[];
}) {
  const translation = useRef(new Animated.ValueXY()).current;
  const handlers = useRef({ teamSlug, onStart, onDrop, dropTargets });
  handlers.current = { teamSlug, onStart, onDrop, dropTargets };
  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) + Math.abs(gesture.dy) > 5,
    onPanResponderGrant: () => handlers.current.onStart(`team:${handlers.current.teamSlug}`),
    onPanResponderMove: Animated.event([null, { dx: translation.x, dy: translation.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_, gesture) => {
      const target = handlers.current.dropTargets.find((item) => !item.memberSlug && item.id && gesture.moveY >= item.top && gesture.moveY <= item.bottom);
      if (target?.id) handlers.current.onDrop(handlers.current.teamSlug, target.id);
      translation.setValue({ x: 0, y: 0 });
      handlers.current.onStart(null);
    },
    onPanResponderTerminate: () => { translation.setValue({ x: 0, y: 0 }); handlers.current.onStart(null); },
  })).current;
  return <Animated.View {...panResponder.panHandlers} style={[styles.teamGrip, { transform: translation.getTranslateTransform() }]}><Text style={styles.dragGrip}>⠿</Text></Animated.View>;
}

/** Displays app setup and site collection requests. */
export default function SiteManagerHome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ section?: string; tab?: string }>();
  const { token: authToken, authenticated, loading: authLoading, setToken } = useAuthSession();
  const [section, setSection] = useState<Section>('sites');
  const [baseUrl, setBaseUrl] = useState('');
  const [connectionLoaded, setConnectionLoaded] = useState(false);
  const token = authToken ?? '';
  const [sites, setSites] = useState<Site[]>([]);
  const [siteHealth, setSiteHealth] = useState<SiteHealth>({ running: null, checkedAt: null, loading: false });
  const [site, setSite] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [teamBoard, setTeamBoard] = useState<{ teams: Entry[]; members: Entry[] }>({ teams: [], members: [] });
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<{ title: string; fields: Field[]; submitLabel: string; save: (values: Record<string, string>) => Promise<void> } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargets, setDropTargets] = useState<DropTarget[]>([]);
  const siteRefs = useRef<Record<string, View | null>>({});

  const endpoint = useMemo(() => ({
    teams: '/members/team', blogs: '/articles', redirects: '/redirects', jobs: '/careers',
  } as const), []);

  useEffect(() => {
    void Promise.all([
      SecureStore.getItemAsync('site-manager.base-url'),
      SecureStore.getItemAsync('site-manager.site'),
    ]).then(([savedBaseUrl, savedSite]) => {
      setBaseUrl(savedBaseUrl || appInfo.apiBaseUrl);
      if (savedSite) setSite(savedSite);
    }).finally(() => setConnectionLoaded(true));
  }, []);

  useEffect(() => {
    const routeSection = routeParams.section;
    const validSections: Section[] = ['sites', 'teams', 'blogs', 'redirects', 'jobs', 'settings'];
    setSection(validSections.includes(routeSection as Section) ? routeSection as Section : 'sites');
  }, [routeParams.section]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void SecureStore.getItemAsync('site-manager.site').then((savedSite) => {
      if (active && savedSite) setSite(savedSite);
    });
    return () => { active = false; };
  }, []));

  /** Retrieves every site available to the signed-in account. */
  const loadSites = useCallback(async () => {
    if (!baseUrl || !token) return;
    const result = await sendRequest<{ projects?: Site[]; sites?: Site[] }>(baseUrl, token, { projectList: true }, '/projects');
    const nextSites = result.projects ?? result.sites ?? [];
    setSites(nextSites);
    if (!site && nextSites[0]) setSite(nextSites[0].id);
    const selectedSite = nextSites.find((project) => project.id === (site || nextSites[0]?.id));
    const url = getSiteUrl(selectedSite);
    if (!url) {
      setSiteHealth({ running: false, checkedAt: new Date(), loading: false });
      return;
    }
    setSiteHealth((current) => ({ ...current, loading: true }));
    let running = false;
    try {
      const response = await fetch(`${normalizeBaseUrl(baseUrl)}${API_PREFIX}/ping?url=${encodeURIComponent(url)}`, { headers: { Accept: 'application/json' } });
      const payload = await response.json().catch(() => ({}));
      running = response.ok && payload.success === true && typeof payload.status === 'number' && payload.status < 500;
    } catch {
      running = false;
    }
    setSiteHealth({ running, checkedAt: new Date(), loading: false });
  }, [baseUrl, token, site]);

  /** Loads the current section's records for the active site. */
  const loadSection = useCallback(async () => {
    if (!baseUrl || !token || !site || section === 'sites' || section === 'settings') return;
    setBusy(true);
    try {
      if (section === 'teams') {
        const [teamResult, memberResult] = await Promise.all([
          sendRequest<{ teams?: Entry[]; data?: Entry[] }>(baseUrl, token, { site }, endpoint.teams),
          sendRequest<{ members?: Entry[]; data?: Entry[] }>(baseUrl, token, { site }, '/members'),
        ]);
        setTeamBoard({ teams: teamResult.teams ?? teamResult.data ?? [], members: memberResult.members ?? memberResult.data ?? [] });
        return;
      }
      const result = await sendRequest<{ data?: Entry[]; articles?: Entry[]; postings?: Entry[]; redirects?: Entry[] }>(baseUrl, token, { site }, endpoint[section]);
      setEntries(result.data ?? result.articles ?? result.postings ?? result.redirects ?? []);
    } catch (error) {
      Alert.alert('Unable to load', error instanceof Error ? error.message : 'Check your connection and try again.');
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, [baseUrl, token, site, section, endpoint]);

  useEffect(() => { void loadSites().catch((error) => Alert.alert('Sites could not load', error instanceof Error ? error.message : 'Check your settings.')); }, [loadSites]);
  useEffect(() => { void loadSection(); }, [loadSection]);

  /** Persists the connection details in encrypted device storage. */
  async function saveConnection(values: Record<string, string>) {
    const nextBaseUrl = normalizeBaseUrl(values.baseUrl ?? '');
    if (!/^https?:\/\//i.test(nextBaseUrl)) throw new Error('Enter the site URL including https://.');
    if (!authenticated) throw new Error('Sign in to your Neup account before connecting a site.');
    await SecureStore.setItemAsync('site-manager.base-url', nextBaseUrl);
    setBaseUrl(nextBaseUrl);
  }

  /** Creates a site for the authenticated account. */
  function createSite() {
    setSheet({ title: 'Create a site', submitLabel: 'Create site', fields: [
      { name: 'name', label: 'Site name' }, { name: 'description', label: 'Description', multiline: true }, { name: 'logoUrl', label: 'Logo URL' },
    ], save: async (values) => {
      const result = await sendRequest<{ project?: Site; asset?: Site }>(baseUrl, token, { method: 'POST', body: values, projectList: true }, '/projects');
      const newSite = result.project ?? result.asset;
      await loadSites();
      if (newSite?.id) setSite(newSite.id);
    } });
  }

  /** Opens the site details form for the selected workspace. */
  function editSite(item: Site) {
    setSheet({ title: 'Edit site', submitLabel: 'Save site', fields: [
      { name: 'name', label: 'Site name', value: item.name },
      { name: 'description', label: 'Description', multiline: true, value: item.description ?? '' },
      { name: 'logoUrl', label: 'Logo URL', value: item.logoUrl ?? '' },
    ], save: async (values) => {
      await sendRequest(baseUrl, token, { method: 'PATCH', body: values, projectList: true }, `/projects/${encodeURIComponent(item.id)}`);
      await loadSites();
    } });
  }

  /** Stores the active site and reloads its management data. */
  async function selectSite(siteId: string) {
    setSite(siteId);
    await SecureStore.setItemAsync('site-manager.site', siteId);
  }

  /** Builds forms and HTTP operations for supported collections. */
  function openCreateOrEdit(item?: Entry) {
    if (section === 'sites') return createSite();
    if (section === 'teams') {
      const team = item;
      setSheet({ title: team ? 'Edit team' : 'Create a team', submitLabel: team ? 'Save changes' : 'Create team', fields: [
        { name: 'name', label: 'Team name', value: displayValue(team?.name, '') },
        { name: 'description', label: 'Description', multiline: true, value: displayValue(team?.description, '') },
      ], save: async (values) => {
        if (team?.slug) await sendRequest(baseUrl, token, { method: 'PATCH', body: values, site }, `/members/team/${encodeURIComponent(team.slug)}`);
        else await sendRequest(baseUrl, token, { method: 'POST', body: values, site }, endpoint.teams);
        await loadSection();
      } });
      return;
    }
    if (section === 'blogs') {
      const article = item;
      setSheet({ title: article ? 'Edit blog post' : 'Write a blog post', submitLabel: article ? 'Save changes' : 'Publish post', fields: [
        { name: 'title', label: 'Title', value: displayValue(article?.title, '') },
        { name: 'author', label: 'Author', value: displayValue(article?.writtenBy, '') },
        { name: 'content', label: 'Article content (HTML)', multiline: true, value: displayValue(article?.content, '') },
        { name: 'metaDescription', label: 'Short description', multiline: true, value: displayValue(article?.metaDescription, '') },
      ], save: async (values) => {
        const path = article?.slug ? `/articles/${encodeURIComponent(article.slug)}` : endpoint.blogs;
        const body = { ...values, writtenBy: values.author, content: values.content || '<p></p>' };
        if (article?.slug) await sendRequest(baseUrl, token, { method: 'PATCH', body, site }, path);
        else await sendRequest(baseUrl, token, { method: 'POST', body, site }, endpoint.blogs);
        await loadSection();
      } });
      return;
    }
    if (section === 'redirects') {
      const redirect = item;
      setSheet({ title: redirect ? 'Edit redirect' : 'Create redirect', submitLabel: redirect ? 'Save redirect' : 'Create redirect', fields: [
        { name: 'from', label: 'From path', value: displayValue(redirect?.from, '') },
        { name: 'to', label: 'Destination path or URL', value: displayValue(redirect?.to, '') },
        { name: 'type', label: 'Type (permanent or temporary)', value: displayValue(redirect?.type, 'permanent') },
      ], save: async (values) => {
        if (redirect?.id) await sendRequest(baseUrl, token, { method: 'PATCH', body: values, site }, `/redirects/${encodeURIComponent(redirect.id)}`);
        else await sendRequest(baseUrl, token, { method: 'POST', body: values, site }, '/redirects');
        await loadSection();
      } });
      return;
    }
    if (section === 'jobs') {
      const job = item;
      setSheet({ title: job ? 'Edit job posting' : 'Post a job', submitLabel: job ? 'Save changes' : 'Create job', fields: [
        { name: 'title', label: 'Role title', value: displayValue(job?.title, '') },
        { name: 'location', label: 'Location', value: displayValue(job?.location, '') },
        { name: 'type', label: 'Work type', value: displayValue(job?.type, '') },
        { name: 'status', label: 'Status (Draft, Open, or Closed)', value: displayValue(job?.status, 'Draft') },
        { name: 'salary', label: 'Salary range', value: displayValue(job?.salary, '') },
        { name: 'openings', label: 'Number of openings', value: displayValue(job?.openings, '') },
        { name: 'description', label: 'Description', multiline: true, value: displayValue(job?.description, '') },
      ], save: async (values) => {
        const openings = values.openings?.trim() ? Number(values.openings) : null;
        if (openings !== null && (!Number.isInteger(openings) || openings < 1)) throw new Error('Openings must be a positive whole number.');
        const body = { ...values, openings };
        if (job?.slug) await sendRequest(baseUrl, token, { method: 'PATCH', body, site }, `/careers/${encodeURIComponent(job.slug)}`);
        else await sendRequest(baseUrl, token, { method: 'POST', body, site }, endpoint.jobs);
        await loadSection();
      } });
    }
  }

  /** Removes a team, post, redirect, or job after the user confirms. */
  function removeEntry(item: Entry) {
    const label = displayValue(item.name ?? item.title ?? item.from, 'this item');
    Alert.alert(`Delete ${label}?`, 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void (async () => {
        const slug = item.slug ?? item.id;
        if (!slug) return;
        const path = section === 'teams' ? `/members/team/${encodeURIComponent(slug)}`
          : section === 'blogs' ? `/articles/${encodeURIComponent(slug)}`
            : section === 'jobs' ? `/careers/${encodeURIComponent(slug)}` : `/redirects/${encodeURIComponent(slug)}`;
        await sendRequest(baseUrl, token, { method: 'DELETE', site }, path);
        await loadSection();
      })().catch((error) => Alert.alert('Could not delete', error instanceof Error ? error.message : 'Please try again.')); } },
    ]);
  }

  /** Updates a member assignment when it is dropped over a team lane. */
  async function moveMember(member: Entry, teamSlug: string | null, targetMemberSlug?: string) {
    try {
      if (!member.slug) return;
      const groupMap = new Map<string | null, Entry[]>(teamBoard.teams.map((team) => [String(team.slug), []]));
      groupMap.set(null, []);
      teamBoard.members.forEach((entry) => {
        if (entry.slug === member.slug) return;
        const groupKey = typeof entry.team === 'string' ? entry.team : null;
        if (!groupMap.has(groupKey)) groupMap.set(groupKey, []);
        groupMap.get(groupKey)!.push(entry);
      });
      const targetMember = targetMemberSlug ? teamBoard.members.find((entry) => entry.slug === targetMemberSlug) : undefined;
      const destination = targetMember ? (typeof targetMember.team === 'string' ? targetMember.team : null) : teamSlug;
      const destinationMembers = groupMap.get(destination) ?? [];
      const insertionIndex = targetMember ? destinationMembers.findIndex((entry) => entry.slug === targetMemberSlug) : destinationMembers.length;
      destinationMembers.splice(Math.max(0, insertionIndex), 0, { ...member, team: destination });
      groupMap.set(destination, destinationMembers);
      const nextMembers = Array.from(groupMap.entries()).flatMap(([group, entries]) => entries.map((entry) => ({ ...entry, team: group })));
      const body = teamBoardPayload(teamBoard.teams, nextMembers);
      await sendRequest(baseUrl, token, { method: 'POST', body, site }, '/members/team/order');
      await loadSection();
    } catch (error) {
      Alert.alert('Could not move member', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  /** Reorders a team lane and persists the full visible board in one API call. */
  async function moveTeam(sourceSlug: string, targetSlug: string) {
    const sourceIndex = teamBoard.teams.findIndex((team) => team.slug === sourceSlug);
    const targetIndex = teamBoard.teams.findIndex((team) => team.slug === targetSlug);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
    const nextTeams = [...teamBoard.teams];
    const [source] = nextTeams.splice(sourceIndex, 1);
    nextTeams.splice(targetIndex, 0, source);
    try {
      await sendRequest(baseUrl, token, { method: 'POST', body: teamBoardPayload(nextTeams, teamBoard.members), site }, '/members/team/order');
      await loadSection();
    } catch (error) {
      Alert.alert('Could not reorder teams', error instanceof Error ? error.message : 'Please try again.');
    }
  }

  /** Tracks each member row so a drop can be placed before its target member. */
  function updateMemberDropTarget(member: Entry, top: number, bottom: number) {
    if (!member.slug) return;
    setDropTargets((current) => [
      ...current.filter((target) => target.memberSlug !== member.slug),
      { id: typeof member.team === 'string' ? member.team : null, memberSlug: member.slug, top, bottom },
    ]);
  }

  /** Renders a site picker or the active management section. */
  function renderBody() {
    if (authLoading || !connectionLoaded) return <View style={styles.emptyCard}>
      <ActivityIndicator color={COLORS.primary} />
      <Text style={styles.emptyCopy}>Loading your account and site connection…</Text>
    </View>;
    if (section === 'settings') return <View style={styles.card}>
      <Text style={styles.cardTitle}>API connection</Text>
      {!authenticated || !token ? <>
        <Text style={styles.cardCopy}>Sign in with your Neup account before connecting a site API.</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}><Text style={styles.primaryButtonText}>Sign in to Neup</Text></Pressable>
      </> : <>
        <Text style={styles.cardCopy}>Your Neup sign-in is secured by the shared account flow. Enter the URL for the site API that manages your projects and content.</Text>
        <Pressable style={styles.secondaryButton} onPress={() => setSheet({ title: 'Connect site API', submitLabel: 'Save connection', fields: [
          { name: 'baseUrl', label: 'Site API URL', value: baseUrl },
        ], save: saveConnection })}><Text style={styles.secondaryButtonText}>{baseUrl ? 'Edit site API URL' : 'Connect site API'}</Text></Pressable>
      </>}
      {authenticated && <Pressable style={styles.textButton} onPress={() => Alert.alert('Sign out?', 'You can sign in again at any time.', [
        { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => {
          void setToken(null); setSection('sites');
        } },
      ])}><Text style={styles.dangerText}>Disconnect account</Text></Pressable>}
    </View>;
    if (!authenticated || !token) {
      return <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>✦</Text><Text style={styles.emptyTitle}>Connect your Neup account</Text>
        <Text style={styles.emptyCopy}>Sign in to your Neup account to access your projects and site management tools.</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}><Text style={styles.primaryButtonText}>Sign in to Neup</Text></Pressable>
      </View>;
    }
    if (!baseUrl) return <View style={styles.emptyCard}>
      <Text style={styles.emptyIcon}>⌂</Text><Text style={styles.emptyTitle}>Connect a site API</Text>
      <Text style={styles.emptyCopy}>You’re signed in to Neup. Add the site API URL to load your projects and manage content.</Text>
      <Pressable style={styles.primaryButton} onPress={() => setSection('settings')}><Text style={styles.primaryButtonText}>Set up site connection</Text></Pressable>
    </View>;
    if (section === 'sites') {
      return <View>
        <View style={styles.healthCard}>
          {siteHealth.loading ? <ActivityIndicator color={COLORS.primary} size="large" /> : <>
            <View style={[styles.healthDot, siteHealth.running ? styles.healthDotLive : styles.healthDotDown]} />
            <Text style={styles.healthTitle}>{siteHealth.running ? 'Site is running' : 'Site is not running'}</Text>
          </>}
          <Pressable style={styles.secondaryButton} disabled={siteHealth.loading} onPress={() => { setRefreshing(true); void loadSites().finally(() => setRefreshing(false)); }}><Text style={styles.secondaryButtonText}>Check again</Text></Pressable>
        </View>
      </View>;
    }
    if (!site) return <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Choose a site first</Text><Pressable onPress={() => setSection('sites')} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Open sites</Text></Pressable></View>;
    if (section === 'teams') return <View>
      <View style={styles.noticeBox}><Text style={styles.noticeText}>Hold a member card, drag it, and release it over a team to move them.</Text></View>
      <Pressable accessibilityRole="button" onPress={() => openCreateOrEdit()} style={styles.createCollectionCard}>
        <View style={styles.createCollectionIcon}><Text style={styles.createCollectionIconText}>＋</Text></View><View style={styles.memberDetails}><Text style={styles.createCollectionTitle}>Create a team</Text><Text style={styles.createCollectionCopy}>Add a new team to this site.</Text></View><Text style={styles.moreAction}>›</Text>
      </Pressable>
      {teamBoard.teams.map((team, index) => {
        const teamKey = String(team.slug ?? team.id ?? '');
        const members = teamBoard.members.filter((member) => member.team === team.slug);
        return <View key={teamKey} ref={(view) => { siteRefs.current[teamKey] = view; }} onLayout={() => {
          siteRefs.current[teamKey]?.measureInWindow((_x, top, _width, height) => setDropTargets((current) => [
            ...current.filter((target) => target.id !== teamKey), { id: teamKey, top, bottom: top + height },
          ]));
        }} style={[styles.teamLane, draggingId && styles.dropLane]}>
          <View style={styles.laneHeader}>
            <DraggableTeamGrip teamSlug={teamKey} onStart={setDraggingId} onDrop={moveTeam} dropTargets={dropTargets} />
            <View style={styles.laneDot} /><View style={styles.memberDetails}><Text style={styles.recordTitle}>{displayValue(team.name)}</Text><Text style={styles.recordSubtitle}>{members.length} members</Text></View>
            <Pressable onPress={() => openCreateOrEdit(team)}><Text style={styles.moreAction}>Edit</Text></Pressable>
            <Pressable onPress={() => removeEntry(team)}><Text style={styles.moreActionDanger}>Delete</Text></Pressable>
          </View>
          {members.map((member) => <DraggableMember key={String(member.slug ?? member.id)} member={member} draggingId={draggingId} onStart={setDraggingId} onDrop={moveMember} onTargetLayout={updateMemberDropTarget} dropTargets={dropTargets} />)}
          {!members.length && <Text style={styles.laneEmpty}>Drop a member here</Text>}
        </View>;
      })}
      <Text style={styles.smallSectionHeading}>Members not assigned to a team</Text>
      <View ref={(view) => { siteRefs.current.unassigned = view; }} onLayout={() => {
        siteRefs.current.unassigned?.measureInWindow((_x, top, _width, height) => setDropTargets((current) => [
          ...current.filter((target) => target.id !== null), { id: null, top, bottom: top + height },
        ]));
      }} style={[styles.teamLane, draggingId && styles.dropLane]}>
        <Text style={styles.recordTitle}>Unassigned</Text>
        {teamBoard.members.filter((member) => !member.team).map((member) => <DraggableMember key={String(member.slug ?? member.id)} member={member} draggingId={draggingId} onStart={setDraggingId} onDrop={moveMember} onTargetLayout={updateMemberDropTarget} dropTargets={dropTargets} />)}
      </View>
      <Pressable style={styles.secondaryButton} onPress={() => setSheet({ title: 'Add a team member', submitLabel: 'Add member', fields: [
        { name: 'name', label: 'Full name' }, { name: 'email', label: 'Email address' }, { name: 'role', label: 'Role or title' },
      ], save: async (values) => { await sendRequest(baseUrl, token, { method: 'POST', body: { ...values, status: 'active' }, site }, '/members'); await loadSection(); } })}>
        <Text style={styles.secondaryButtonText}>＋ Add member</Text>
      </Pressable>
    </View>;
    const isEmpty = entries.length === 0;
    return <View>
      <View style={styles.sectionIntro}><Text style={styles.sectionTitle}>{section === 'blogs' ? 'Blog posts' : section === 'jobs' ? 'Job postings' : 'Redirects'}</Text>
        <Text style={styles.sectionCopy}>{section === 'blogs' ? 'Write, edit, publish, and remove posts.' : section === 'jobs' ? 'Create openings and manage their status.' : 'Keep old links working on your site.'}</Text></View>
      {section === 'blogs' && <Pressable accessibilityRole="button" onPress={() => openCreateOrEdit()} style={styles.createCollectionCard}>
        <View style={styles.createCollectionIcon}><Text style={styles.createCollectionIconText}>＋</Text></View><View style={styles.memberDetails}><Text style={styles.createCollectionTitle}>Write a post</Text><Text style={styles.createCollectionCopy}>Create a new blog article for this site.</Text></View><Text style={styles.moreAction}>›</Text>
      </Pressable>}
      {entries.map((item, index) => <View key={String(item.slug ?? item.id ?? item.from ?? index)} style={styles.card}>
        <View style={styles.cardTop}><View style={styles.cardTitleWrap}><Text style={styles.recordTitle}>{displayValue(item.title ?? item.name ?? item.from)}</Text>
          <Text style={styles.recordSubtitle}>{displayValue(item.status ?? item.to ?? item.location ?? item.writtenBy)}</Text></View>
          {section === 'blogs' && <Pressable onPress={() => openCreateOrEdit(item)}><Text style={styles.moreAction}>Edit</Text></Pressable>}
          {section === 'jobs' && <Pressable onPress={() => openCreateOrEdit(item)}><Text style={styles.moreAction}>Edit</Text></Pressable>}
          {section === 'redirects' && <Pressable onPress={() => openCreateOrEdit(item)}><Text style={styles.moreAction}>Edit</Text></Pressable>}
          <Pressable onPress={() => removeEntry(item)}><Text style={styles.moreActionDanger}>Delete</Text></Pressable>
        </View>
        {section === 'blogs' && <>
          <Text numberOfLines={2} style={styles.cardCopy}>{displayValue(item.metaDescription, displayValue(item.content))}</Text>
          <Pressable style={styles.viewAction} onPress={() => Alert.alert(displayValue(item.title), `${displayValue(item.writtenBy, 'Unknown author')}\n\n${readableContent(item.content)}`)}><Text style={styles.moreAction}>View post</Text></Pressable>
        </>}
        {section === 'jobs' && <Text numberOfLines={2} style={styles.cardCopy}>{[item.type, item.location, item.salary].filter(Boolean).join(' · ') || 'No additional details'}</Text>}
      </View>)}
      {isEmpty && <View style={styles.emptyInline}><Text style={styles.bodyCopy}>Nothing here yet. Add your first {section === 'blogs' ? 'post' : section === 'jobs' ? 'job posting' : 'redirect'}.</Text></View>}
      {section === 'jobs' && <Pressable style={styles.primaryButton} onPress={() => openCreateOrEdit()}><Text style={styles.primaryButtonText}>＋ Post a job</Text></Pressable>}
      {section === 'redirects' && <Pressable style={styles.primaryButton} onPress={() => openCreateOrEdit()}><Text style={styles.primaryButtonText}>＋ Create redirect</Text></Pressable>}
    </View>;
  }

  const activeSite = sites.find((item) => item.id === site);
  const heading = SECTION_LABELS[section] ?? 'Home';
  const activeBottomTab = routeParams.tab === 'content' || ['teams', 'blogs', 'redirects', 'jobs'].includes(section) ? 'content' : 'home';
  const openSetup = () => setSheet({ title: 'Connect account', submitLabel: 'Save connection', fields: [
    { name: 'baseUrl', label: 'Site URL', value: baseUrl },
  ], save: saveConnection });

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View><Text style={styles.brandEyebrow}>NEUP · SITE TOOLS</Text><Text style={styles.headerTitle}>{heading}</Text></View>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" style={styles.headerAction} onPress={() => router.push('/profile')}><Text style={styles.headerActionText}>☺</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" style={styles.headerAction} onPress={() => setSection('settings')}><Text style={styles.headerActionText}>⚙</Text></Pressable>
        </View>
      </View>
      {section !== 'sites' && section !== 'settings' && <Pressable style={styles.activeSiteBar} onPress={() => setSection('sites')}>
        <View style={styles.activeSiteDot} /><Text style={styles.activeSiteName}>{activeSite?.name ?? 'Choose a site'}</Text><Text style={styles.switchHint}>CHANGE  ⌄</Text>
      </Pressable>}
      {section === 'settings' && !authenticated && <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}><Text style={styles.primaryButtonText}>{authLoading ? 'Checking account…' : 'Sign in to Neup'}</Text></Pressable>}
      {section === 'settings' && authenticated && !baseUrl && <Pressable style={styles.primaryButton} onPress={openSetup}><Text style={styles.primaryButtonText}>Connect a site URL</Text></Pressable>}
      {busy && section !== 'sites' && section !== 'settings' && <View style={styles.loading}><ActivityIndicator color={COLORS.primary} /></View>}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 118 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); if (section === 'sites') void loadSites().finally(() => setRefreshing(false)); else void loadSection(); }} tintColor={COLORS.primary} />}
      >{renderBody()}</ScrollView>
      <BottomNavigation active={activeBottomTab} />
      <EditSheet visible={Boolean(sheet)} title={sheet?.title ?? ''} fields={sheet?.fields ?? []} submitLabel={sheet?.submitLabel ?? 'Save'} onClose={() => setSheet(null)} onSubmit={async (values) => { await sheet?.save(values); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandEyebrow: { color: COLORS.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  headerTitle: { color: COLORS.text, fontSize: 29, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerAction: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  headerActionText: { color: COLORS.text, fontSize: 20 },
  activeSiteBar: { marginHorizontal: 20, marginBottom: 16, borderRadius: 15, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: COLORS.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 9 },
  activeSiteDot: { width: 8, height: 8, backgroundColor: COLORS.primary, borderRadius: 8 },
  activeSiteName: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: '700' },
  switchHint: { color: COLORS.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 12 },
  sectionIntro: { paddingTop: 4, paddingBottom: 5 },
  sectionTitle: { color: COLORS.text, fontSize: 19, fontWeight: '800' },
  sectionCopy: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  createCollectionCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: '#C9D9C2', borderStyle: 'dashed', borderRadius: 18, marginBottom: 10 },
  createCollectionIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: 'center', justifyContent: 'center' },
  createCollectionIconText: { color: COLORS.primary, fontSize: 23, lineHeight: 26 },
  createCollectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  createCollectionCopy: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  healthCard: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 20, padding: 28, marginTop: 4, minHeight: 190, alignItems: 'center', justifyContent: 'center', gap: 12 },
  healthDot: { width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.textMuted },
  healthDotLive: { backgroundColor: COLORS.success },
  healthDotDown: { backgroundColor: COLORS.danger },
  healthTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitleWrap: { flex: 1 },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  cardCopy: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18, marginTop: 9 },
  recordTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  recordSubtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  siteCard: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 18, padding: 15, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 13 },
  siteCardSelected: { borderColor: COLORS.primary, backgroundColor: '#F9FCF7' },
  siteIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.primarySoft, justifyContent: 'center', alignItems: 'center' },
  siteIconText: { color: COLORS.primary, fontSize: 16, fontWeight: '800' },
  siteDetails: { flex: 1 },
  siteCardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 13 },
  siteEditButton: { minWidth: 40, alignItems: 'flex-end' },
  selectedMark: { color: COLORS.primary, fontSize: 19, fontWeight: '800' },
  primaryButton: { height: 50, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginVertical: 8, paddingHorizontal: 14 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  secondaryButton: { minHeight: 46, borderRadius: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  secondaryButtonText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  textButton: { paddingVertical: 15, alignItems: 'center' },
  dangerText: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },
  cancelButton: { padding: 12, alignItems: 'center' },
  cancelText: { color: COLORS.textMuted, fontWeight: '700' },
  emptyCard: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 21, borderColor: COLORS.border, borderWidth: 1, padding: 26, minHeight: 290 },
  emptyIcon: { color: COLORS.primary, fontSize: 35 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  emptyCopy: { textAlign: 'center', color: COLORS.textMuted, fontSize: 13, lineHeight: 20, marginVertical: 10 },
  emptyInline: { backgroundColor: COLORS.surface, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border, padding: 20, alignItems: 'center' },
  bodyCopy: { textAlign: 'center', color: COLORS.textMuted, fontSize: 12, lineHeight: 18 },
  loading: { alignItems: 'center', paddingVertical: 8 },
  modalShade: { flex: 1, backgroundColor: 'rgba(16,24,40,0.42)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', backgroundColor: COLORS.background, padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetGrabber: { width: 42, height: 4, backgroundColor: '#D1D5DB', borderRadius: 5, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { color: COLORS.text, fontWeight: '800', fontSize: 20, marginBottom: 14 },
  fieldWrap: { marginBottom: 13 },
  fieldLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 13, borderColor: COLORS.border, borderWidth: 1, backgroundColor: COLORS.surface, color: COLORS.text, paddingHorizontal: 13, paddingVertical: 11, fontSize: 14 },
  multilineInput: { height: 100, textAlignVertical: 'top' },
  disabledButton: { opacity: 0.7 },
  noticeBox: { backgroundColor: COLORS.primarySoft, padding: 13, borderRadius: 14 },
  noticeText: { color: COLORS.primary, fontSize: 11, lineHeight: 16, fontWeight: '600' },
  teamLane: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 18, marginTop: 4, padding: 13, minHeight: 88 },
  dropLane: { borderColor: COLORS.primary, borderStyle: 'dashed' },
  laneHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 9 },
  laneDot: { width: 9, height: 9, borderRadius: 9, backgroundColor: COLORS.primary },
  teamGrip: { paddingVertical: 5, paddingRight: 2 },
  memberDetails: { flex: 1 },
  moreAction: { color: COLORS.primary, fontSize: 11, fontWeight: '700', padding: 4 },
  moreActionDanger: { color: COLORS.danger, fontSize: 11, fontWeight: '700', padding: 4 },
  viewAction: { alignSelf: 'flex-start', marginTop: 6 },
  memberRow: { minHeight: 51, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: '#F1F2F4', backgroundColor: COLORS.surface, zIndex: 2 },
  draggingRow: { borderRadius: 12, backgroundColor: COLORS.primarySoft, elevation: 4, shadowColor: '#111827', shadowOpacity: 0.13, shadowRadius: 8 },
  dragGrip: { color: '#9CA3AF', fontSize: 18, paddingRight: 2 },
  memberAvatar: { width: 29, height: 29, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceMuted },
  memberAvatarText: { color: COLORS.textMuted, fontWeight: '800', fontSize: 11 },
  dragHint: { color: '#9CA3AF', fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  laneEmpty: { color: COLORS.textMuted, fontSize: 11, paddingVertical: 8, textAlign: 'center' },
  smallSectionHeading: { color: COLORS.textMuted, fontSize: 11, fontWeight: '800', marginTop: 17, marginBottom: 6 },
});
