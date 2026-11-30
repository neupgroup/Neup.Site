import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from './BottomNavigation';
import useSiteApi from '../hooks/useSiteApi';

type RecordItem = Record<string, unknown> & { id?: string; slug?: string; reference?: string; title?: string; name?: string };
type Field = { name: string; label: string; multiline?: boolean };
type PageConfig = {
  title: string;
  eyebrow?: string;
  endpoint: string;
  mode: 'list' | 'detail' | 'form' | 'categories' | 'settings';
  fields?: Field[];
  createRoute?: string;
  createLabel?: string;
  detailRoute?: string;
  editRoute?: string;
  collectionKeys?: string[];
};

/** Converts API records to a stable list shape for collection pages. */
function recordsFromResponse(payload: Record<string, unknown>, keys: string[]) {
  for (const key of keys) if (Array.isArray(payload[key])) return payload[key] as RecordItem[];
  return [];
}

/** Selects a human-readable title and summary for a remote record. */
function recordText(record: RecordItem) {
  const title = String(record.title ?? record.name ?? record.subject ?? record.from ?? record.id ?? 'Untitled');
  const summary = String(record.metaDescription ?? record.description ?? record.status ?? record.email ?? record.createdAt ?? '');
  return { title, summary };
}

/** Provides API-backed list, detail, category, and edit screens for content routes. */
export default function ResourcePage({ config }: { config: PageConfig }) {
  const configKey = JSON.stringify(config);
  const pageConfig = useMemo(() => config, [configKey]);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [record, setRecord] = useState<RecordItem | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  /** Loads a collection or a single record from its configured bridge endpoint. */
  const loadResource = useCallback(async () => {
    if (apiLoading || apiError) return;
    setError('');
    try {
      if (pageConfig.mode === 'list' || pageConfig.mode === 'categories') {
        const payload = await request<Record<string, unknown>>(pageConfig.endpoint);
        setRecords(recordsFromResponse(payload, pageConfig.collectionKeys ?? ['data', 'items', 'reviews', 'news', 'uploads', 'messages', 'categories']));
      } else if (pageConfig.mode === 'detail' || (pageConfig.mode === 'form' && id)) {
        if (!id) throw new Error('This record URL is missing its identifier.');
        const payload = await request<Record<string, unknown>>(`${pageConfig.endpoint}/${encodeURIComponent(id)}`);
        const data = (payload.data ?? payload.item ?? payload.record ?? payload) as RecordItem;
        setRecord(data);
        if (pageConfig.mode === 'form' || pageConfig.mode === 'settings') setValues(Object.fromEntries((pageConfig.fields ?? []).map((field) => {
          const value = data[field.name];
          return [field.name, typeof value === 'string' ? value : value === undefined || value === null ? '' : JSON.stringify(value, null, 2)];
        })));
      } else if (pageConfig.mode === 'settings') {
        const payload = await request<Record<string, unknown>>(pageConfig.endpoint);
        const data = (payload.data ?? payload) as RecordItem;
        setRecord(data);
        setValues(Object.fromEntries((pageConfig.fields ?? []).map((field) => {
          const value = data[field.name];
          return [field.name, typeof value === 'string' ? value : value === undefined || value === null ? '' : JSON.stringify(value, null, 2)];
        })));
      } else {
        setValues(Object.fromEntries((pageConfig.fields ?? []).map((field) => [field.name, ''])));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Unable to load ${pageConfig.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [apiError, apiLoading, pageConfig, id, request]);

  useEffect(() => { void loadResource(); }, [loadResource]);
  useEffect(() => { if (apiError) { setError(apiError); setLoading(false); } }, [apiError]);

  /** Saves a new record or updates the selected record using the matching bridge verb. */
  async function saveRecord() {
    setSaving(true);
    try {
      const method = pageConfig.mode === 'settings' || id ? 'PATCH' : 'POST';
      await request(id ? `${pageConfig.endpoint}/${encodeURIComponent(id)}` : pageConfig.endpoint, { method, body: values });
      router.back();
    } catch (cause) {
      Alert.alert('Could not save', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const heading = pageConfig.mode === 'form' ? (id ? `Edit ${pageConfig.title.toLowerCase()}` : `New ${pageConfig.title.toLowerCase()}`) : pageConfig.title;

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/content')} style={styles.back}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>{pageConfig.eyebrow ?? 'NEUP · SITE TOOLS'}</Text><Text numberOfLines={1} style={styles.title}>{heading}</Text></View>
    </View>
    {pageConfig.mode === 'form' || pageConfig.mode === 'settings' ? <ScrollView contentContainerStyle={[styles.formContent, { paddingBottom: 105 + insets.bottom }]}>
      {(pageConfig.fields ?? []).map((field) => <View key={field.name} style={styles.field}>
        <Text style={styles.label}>{field.label}</Text>
        <TextInput value={values[field.name] ?? ''} onChangeText={(value) => setValues((current) => ({ ...current, [field.name]: value }))} placeholder={field.label} placeholderTextColor="#8A9894" multiline={field.multiline} autoCapitalize="sentences" style={[styles.input, field.multiline && styles.multiline]} />
      </View>)}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <Pressable disabled={saving} onPress={() => void saveRecord()} style={[styles.primaryButton, saving && styles.disabled]}><Text style={styles.primaryText}>{saving ? 'Saving…' : id ? 'Save changes' : 'Create'}</Text></Pressable>
    </ScrollView> : <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadResource(); }} tintColor="#658B4F" />}>
      {loading && <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading…</Text></View>}
      {!loading && Boolean(error) && <View style={styles.message}><Text style={styles.errorTitle}>{pageConfig.title} unavailable</Text><Text style={styles.muted}>{error}</Text><Pressable style={styles.retry} onPress={() => { setLoading(true); void loadResource(); }}><Text style={styles.primaryText}>Try again</Text></Pressable></View>}
      {!loading && !error && (pageConfig.mode === 'list' || pageConfig.mode === 'categories') && pageConfig.createRoute ? <Pressable accessibilityRole="button" accessibilityLabel={`Create ${pageConfig.title}`} onPress={() => router.push(pageConfig.createRoute as never)} style={styles.createCard}>
        <View style={styles.createIcon}><Text style={styles.createIconText}>＋</Text></View>
        <View style={styles.recordCopy}><Text style={styles.createTitle}>{pageConfig.createLabel ?? `Create ${pageConfig.title.toLowerCase()}`}</Text><Text style={styles.recordSummary}>Add a new item to this site.</Text></View>
        <Text style={styles.chevron}>›</Text>
      </Pressable> : null}
      {!loading && !error && pageConfig.mode === 'detail' && record && <View style={styles.detailCard}>
        {Object.entries(record).filter(([key, value]) => !['id', 'slug', 'reference'].includes(key) && value !== null && value !== undefined).map(([key, value]) => <View key={key} style={styles.detailRow}><Text style={styles.detailLabel}>{key.replace(/([A-Z])/g, ' $1')}</Text><Text selectable style={styles.detailValue}>{typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}</Text></View>)}
        {pageConfig.editRoute ? <Pressable style={styles.primaryButton} onPress={() => router.push(pageConfig.editRoute!.replace('[id]', encodeURIComponent(id ?? '')) as never)}><Text style={styles.primaryText}>Edit</Text></Pressable> : null}
      </View>}
      {!loading && !error && (pageConfig.mode === 'list' || pageConfig.mode === 'categories') && records.map((item, index) => {
        const text = recordText(item);
        const reference = item.reference ?? item.slug ?? item.id ?? String(index);
        return <Pressable key={String(reference)} accessibilityRole="button" onPress={() => pageConfig.detailRoute && router.push(pageConfig.detailRoute.replace('[id]', encodeURIComponent(String(reference))) as never)} style={styles.recordCard}>
          <View style={styles.recordIcon}><Text style={styles.recordInitial}>{text.title.slice(0, 1).toUpperCase()}</Text></View>
          <View style={styles.recordCopy}><Text style={styles.recordTitle}>{text.title}</Text><Text numberOfLines={2} style={styles.recordSummary}>{text.summary || 'Tap to view details'}</Text></View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>;
      })}
      {!loading && !error && (pageConfig.mode === 'list' || pageConfig.mode === 'categories') && records.length === 0 && <View style={styles.message}><Text style={styles.emptyTitle}>Nothing here yet</Text><Text style={styles.muted}>Records available from the site API will appear here.</Text></View>}
    </ScrollView>}
    <BottomNavigation active="content" />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F6' },
  header: { minHeight: 76, paddingHorizontal: 20, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', alignItems: 'center', justifyContent: 'center' },
  backGlyph: { color: '#173D35', fontSize: 31, lineHeight: 34, marginTop: -3 },
  headerCopy: { flex: 1 },
  eyebrow: { color: '#658B4F', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: '#173D35', fontSize: 22, fontWeight: '800', marginTop: 3 },
  list: { paddingHorizontal: 20, paddingTop: 10, gap: 10 },
  formContent: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  field: { gap: 6 },
  label: { color: '#70817C', fontSize: 11, fontWeight: '700' },
  input: { minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: '#E5EAE6', backgroundColor: '#FFFFFF', color: '#173D35', paddingHorizontal: 13, paddingVertical: 11, fontSize: 14 },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  primaryButton: { minHeight: 46, borderRadius: 14, backgroundColor: '#658B4F', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 5 },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  message: { alignItems: 'center', padding: 22, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAE6' },
  emptyTitle: { color: '#173D35', fontSize: 15, fontWeight: '800', marginBottom: 7 },
  errorTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '800', marginBottom: 7 },
  errorText: { color: '#B91C1C', fontSize: 12 },
  retry: { borderRadius: 12, backgroundColor: '#658B4F', paddingHorizontal: 15, paddingVertical: 10, marginTop: 12 },
  createCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C9D9C2', borderStyle: 'dashed', borderRadius: 18 },
  createIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  createIconText: { color: '#658B4F', fontSize: 23, lineHeight: 26 },
  createTitle: { color: '#173D35', fontSize: 14, fontWeight: '700' },
  recordCard: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18 },
  recordIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  recordInitial: { color: '#658B4F', fontSize: 17, fontWeight: '800' },
  recordCopy: { flex: 1 },
  recordTitle: { color: '#173D35', fontSize: 14, fontWeight: '700' },
  recordSummary: { color: '#70817C', fontSize: 11, marginTop: 4, lineHeight: 16 },
  chevron: { color: '#70817C', fontSize: 23 },
  detailCard: { padding: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, gap: 12 },
  detailRow: { gap: 4, borderBottomWidth: 1, borderBottomColor: '#E5EAE6', paddingBottom: 9 },
  detailLabel: { color: '#70817C', fontSize: 10, textTransform: 'capitalize' },
  detailValue: { color: '#173D35', fontSize: 13 },
});
