import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../../../components/BottomNavigation';
import useSiteApi from '../../../../../hooks/useSiteApi';

type Team = { slug: string; name: string; description?: string | null; order?: number | null };

/** Edits a team group's name and description through the active project's API. */
export default function EditTeamGroupPage() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const teamSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [team, setTeam] = useState<Team | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /** Loads the selected team using its public slug--id reference. */
  const loadTeam = useCallback(async () => {
    if (!teamSlug || apiLoading || apiError) return;
    try {
      const response = await request<{ data?: Team }>(`/members/team/${encodeURIComponent(teamSlug)}`);
      if (!response.data) throw new Error('Team not found.');
      setTeam(response.data);
      setName(response.data.name ?? '');
      setDescription(response.data.description ?? '');
      setOrder(response.data.order == null ? '' : String(response.data.order));
    } catch (cause) {
      Alert.alert('Could not load team', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [apiError, apiLoading, request, teamSlug]);

  useEffect(() => { void loadTeam(); }, [loadTeam]);
  useEffect(() => { if (apiError) setLoading(false); }, [apiError]);

  /** Saves team changes and opens the group using its updated public slug. */
  async function saveTeam() {
    if (!teamSlug || !name.trim() || saving) return;
    setSaving(true);
    try {
      const response = await request<{ data?: { slug?: string } }>(`/members/team/${encodeURIComponent(teamSlug)}`, {
        method: 'PATCH',
        body: { name: name.trim(), description: description.trim(), ...(order.trim() ? { order: Number(order) } : {}) },
      });
      router.replace(`/content/team/group/${encodeURIComponent(response.data?.slug ?? teamSlug)}`);
    } catch (cause) {
      Alert.alert('Could not save team', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const disabled = apiLoading || loading || saving || !name.trim() || Boolean(apiError);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to team" onPress={() => router.back()} style={styles.backButton}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Edit team</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} keyboardShouldPersistTaps="handled">
      {loading ? <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading team…</Text></View> : <>
        <View style={styles.formCard}>
          <Text style={styles.introTitle}>{team?.name || 'Team details'}</Text>
          <Text style={styles.introCopy}>Update this team's details.</Text>
          <Text style={styles.label}>Team name</Text><TextInput value={name} onChangeText={setName} placeholder="Team name" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
          <Text style={styles.label}>Description</Text><TextInput value={description} onChangeText={setDescription} placeholder="What this team works on" placeholderTextColor="#8A9894" multiline style={[styles.input, styles.multiline]} />
          <Text style={styles.label}>Display order</Text><TextInput value={order} onChangeText={setOrder} placeholder="Optional" placeholderTextColor="#8A9894" keyboardType="number-pad" style={[styles.input, styles.lastInput]} />
        </View>
        {apiError ? <View style={styles.errorCard}><Text style={styles.errorTitle}>Site API unavailable</Text><Text style={styles.errorCopy}>{apiError}</Text></View> : null}
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void saveTeam()} style={[styles.submitButton, disabled && styles.disabled]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Save changes</Text>}</Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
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
  title: { color: '#173D35', fontSize: 23, fontWeight: '800', marginTop: 3 },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 19, padding: 17 },
  introTitle: { color: '#173D35', fontSize: 16, fontWeight: '800' },
  introCopy: { color: '#70817C', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  label: { color: '#70817C', fontSize: 11, fontWeight: '700', marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 13, borderColor: '#E5EAE6', borderWidth: 1, backgroundColor: '#FFFFFF', color: '#173D35', paddingHorizontal: 13, paddingVertical: 11, fontSize: 14, marginBottom: 14 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  lastInput: { marginBottom: 0 },
  submitButton: { minHeight: 49, borderRadius: 15, backgroundColor: '#658B4F', alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#70817C', fontSize: 12, fontWeight: '700' },
  state: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  muted: { color: '#70817C', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  errorCard: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 15, padding: 14 },
  errorTitle: { color: '#B91C1C', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  errorCopy: { color: '#70817C', fontSize: 11, lineHeight: 16 },
});
