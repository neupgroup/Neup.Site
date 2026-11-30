import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../../../components/BottomNavigation';
import useSiteApi from '../../../../../hooks/useSiteApi';

type Member = { slug: string; name?: string; email?: string; phone?: string | null; role?: string; description?: string | null; displayImage?: string | null; status?: string };
type MemberForm = { name: string; email: string; phone: string; role: string; description: string; imageUrl: string };

/** Edits a member profile through the active project's member API. */
export default function EditTeamMemberPage() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const memberSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [member, setMember] = useState<Member | null>(null);
  const [form, setForm] = useState<MemberForm>({ name: '', email: '', phone: '', role: '', description: '', imageUrl: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /** Loads the member using its public slug--id reference. */
  const loadMember = useCallback(async () => {
    if (!memberSlug || apiLoading || apiError) return;
    try {
      const response = await request<{ data?: Member }>(`/members/${encodeURIComponent(memberSlug)}`);
      const record = response.data;
      if (!record) throw new Error('Member not found.');
      setMember(record);
      setForm({ name: record.name ?? '', email: record.email ?? '', phone: record.phone ?? '', role: record.role ?? '', description: record.description ?? '', imageUrl: record.displayImage ?? '' });
    } catch (cause) {
      Alert.alert('Could not load member', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [apiError, apiLoading, memberSlug, request]);

  useEffect(() => { void loadMember(); }, [loadMember]);
  useEffect(() => { if (apiError) setLoading(false); }, [apiError]);

  /** Saves the edited member and opens the profile using its updated slug. */
  async function saveMember() {
    if (!memberSlug || !form.name.trim() || saving) return;
    setSaving(true);
    try {
      const response = await request<{ data?: { slug?: string } }>(`/members/${encodeURIComponent(memberSlug)}`, {
        method: 'PATCH',
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role.trim(),
          imageUrl: form.imageUrl.trim() || null,
          phone: form.phone.trim(),
          description: form.description.trim(),
        },
      });
      router.replace(`/content/team/member/${encodeURIComponent(response.data?.slug ?? memberSlug)}`);
    } catch (cause) {
      Alert.alert('Could not save member', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  /** Updates a single member form field while preserving the other values. */
  function updateField(field: keyof MemberForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  const disabled = apiLoading || loading || saving || !form.name.trim() || Boolean(apiError);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to member" onPress={() => router.back()} style={styles.backButton}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Edit member</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} keyboardShouldPersistTaps="handled">
      {loading ? <View style={styles.state}><ActivityIndicator color="#658B4F" /><Text style={styles.muted}>Loading member…</Text></View> : <>
        {member ? <View style={styles.preview}><View style={styles.previewAvatar}><Text style={styles.previewInitial}>{form.name.trim().slice(0, 1).toUpperCase() || '?'}</Text></View><Text style={styles.previewName}>{member.name || 'Member profile'}</Text></View> : null}
        <View style={styles.formCard}>
          <Text style={styles.label}>Full name</Text><TextInput value={form.name} onChangeText={(value) => updateField('name', value)} placeholder="Full name" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
          <Text style={styles.label}>Email</Text><TextInput value={form.email} onChangeText={(value) => updateField('email', value)} placeholder="name@example.com" placeholderTextColor="#8A9894" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          <Text style={styles.label}>Phone</Text><TextInput value={form.phone} onChangeText={(value) => updateField('phone', value)} placeholder="Phone number" placeholderTextColor="#8A9894" keyboardType="phone-pad" style={styles.input} />
          <Text style={styles.label}>Role or title</Text><TextInput value={form.role} onChangeText={(value) => updateField('role', value)} placeholder="Role or title" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
          <Text style={styles.label}>Image URL</Text><TextInput value={form.imageUrl} onChangeText={(value) => updateField('imageUrl', value)} placeholder="https://example.com/photo.jpg" placeholderTextColor="#8A9894" autoCapitalize="none" keyboardType="url" style={styles.input} />
          <Text style={styles.label}>Description</Text><TextInput value={form.description} onChangeText={(value) => updateField('description', value)} placeholder="A short introduction" placeholderTextColor="#8A9894" multiline style={[styles.input, styles.multiline, styles.lastInput]} />
        </View>
        {apiError ? <View style={styles.errorCard}><Text style={styles.errorTitle}>Site API unavailable</Text><Text style={styles.errorCopy}>{apiError}</Text></View> : null}
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void saveMember()} style={[styles.submitButton, disabled && styles.disabled]}>{saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Save changes</Text>}</Pressable>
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
  preview: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 18, padding: 16 },
  previewAvatar: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  previewInitial: { color: '#658B4F', fontSize: 20, fontWeight: '800' },
  previewName: { color: '#173D35', fontSize: 14, fontWeight: '800', marginTop: 8 },
  formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 19, padding: 17 },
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
