import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../../../../components/BottomNavigation';
import useSiteApi from '../../../../../../hooks/useSiteApi';

/** Provides a full-page form for adding a member to the selected team. */
export default function NewTeamMemberPage() {
  const { slug: routeSlug } = useLocalSearchParams<{ slug: string }>();
  const teamSlug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [values, setValues] = useState({ name: '', email: '', phone: '', role: '', description: '', imageUrl: '' });
  const [saving, setSaving] = useState(false);

  /** Creates this member in the selected team and returns to its member list. */
  async function createMember() {
    if (!teamSlug || !values.name.trim() || apiLoading || saving) return;
    setSaving(true);
    try {
      await request('/members', {
        method: 'POST',
        body: {
          name: values.name.trim(),
          email: values.email.trim(),
          role: values.role.trim(),
          imageUrl: values.imageUrl.trim() || undefined,
          permissions: {
            phone: values.phone.trim(),
            description: values.description.trim(),
          },
          team: teamSlug,
          status: 'active',
        },
      });
      router.replace(`/content/team/group/${encodeURIComponent(teamSlug)}`);
    } catch (cause) {
      Alert.alert('Could not add member', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const disabled = apiLoading || saving || !values.name.trim() || Boolean(apiError) || !teamSlug;

  return <View style={[styles.screen, { paddingTop: insets.top }] }>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to team" onPress={() => router.back()} style={styles.backButton}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Add a team member</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} keyboardShouldPersistTaps="handled">
      <View style={styles.formCard}>
        <Text style={styles.introTitle}>Member details</Text>
        <Text style={styles.introCopy}>This person will be added to the selected team.</Text>
        <Text style={styles.label}>Full name</Text>
        <TextInput value={values.name} onChangeText={(name) => setValues((current) => ({ ...current, name }))} placeholder="e.g. Alex Morgan" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
        <Text style={styles.label}>Email address</Text>
        <TextInput value={values.email} onChangeText={(email) => setValues((current) => ({ ...current, email }))} placeholder="name@example.com" placeholderTextColor="#8A9894" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
        <Text style={styles.label}>Phone</Text>
        <TextInput value={values.phone} onChangeText={(phone) => setValues((current) => ({ ...current, phone }))} placeholder="Phone number" placeholderTextColor="#8A9894" keyboardType="phone-pad" style={styles.input} />
        <Text style={styles.label}>Role or title</Text>
        <TextInput value={values.role} onChangeText={(role) => setValues((current) => ({ ...current, role }))} placeholder="e.g. Product designer" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
        <Text style={styles.label}>Image URL</Text>
        <TextInput value={values.imageUrl} onChangeText={(imageUrl) => setValues((current) => ({ ...current, imageUrl }))} placeholder="https://example.com/photo.jpg" placeholderTextColor="#8A9894" autoCapitalize="none" keyboardType="url" style={styles.input} />
        <Text style={styles.label}>Description</Text>
        <TextInput value={values.description} onChangeText={(description) => setValues((current) => ({ ...current, description }))} placeholder="A short introduction" placeholderTextColor="#8A9894" multiline style={[styles.input, styles.multiline, styles.lastInput]} />
      </View>
      {apiError ? <View style={styles.errorCard}><Text style={styles.errorTitle}>Site API unavailable</Text><Text style={styles.errorCopy}>{apiError}</Text></View> : null}
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => void createMember()} style={[styles.submitButton, disabled && styles.disabled]}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Add member</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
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
  errorCard: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 15, padding: 14 },
  errorTitle: { color: '#B91C1C', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  errorCopy: { color: '#70817C', fontSize: 11, lineHeight: 16 },
});
