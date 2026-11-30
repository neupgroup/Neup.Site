import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../../../components/BottomNavigation';
import useSiteApi from '../../../hooks/useSiteApi';

/** Provides a full-page form for creating a team in the active project. */
export default function NewTeamPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loading: apiLoading, error: apiError, request } = useSiteApi();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  /** Creates the team and returns to the refreshed team list. */
  async function createTeam() {
    if (!name.trim() || apiLoading || saving) return;
    setSaving(true);
    try {
      await request('/members/team', { method: 'POST', body: { name: name.trim(), description: description.trim() } });
      router.replace('/content/team');
    } catch (cause) {
      Alert.alert('Could not create team', cause instanceof Error ? cause.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to teams" onPress={() => router.back()} style={styles.backButton}><Text style={styles.backGlyph}>‹</Text></Pressable>
      <View style={styles.headerCopy}><Text style={styles.eyebrow}>CONTENT · TEAM MANAGEMENT</Text><Text style={styles.title}>Create a team</Text></View>
    </View>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 105 + insets.bottom }]} keyboardShouldPersistTaps="handled">
      <View style={styles.formCard}>
        <Text style={styles.introTitle}>Team details</Text>
        <Text style={styles.introCopy}>Create a team to organize members for this site.</Text>
        <Text style={styles.label}>Team name</Text>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. Leadership" placeholderTextColor="#8A9894" autoCapitalize="words" style={styles.input} />
        <Text style={styles.label}>Description</Text>
        <TextInput value={description} onChangeText={setDescription} placeholder="What this team works on" placeholderTextColor="#8A9894" multiline style={[styles.input, styles.multiline]} />
      </View>
      {apiError ? <View style={styles.errorCard}><Text style={styles.errorTitle}>Site API unavailable</Text><Text style={styles.errorCopy}>{apiError}</Text></View> : null}
      <Pressable accessibilityRole="button" disabled={apiLoading || saving || !name.trim() || Boolean(apiError)} onPress={() => void createTeam()} style={[styles.submitButton, (apiLoading || saving || !name.trim() || Boolean(apiError)) && styles.disabled]}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Create team</Text>}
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
  title: { color: '#173D35', fontSize: 24, fontWeight: '800', marginTop: 3 },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  formCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EAE6', borderRadius: 19, padding: 17 },
  introTitle: { color: '#173D35', fontSize: 16, fontWeight: '800' },
  introCopy: { color: '#70817C', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  label: { color: '#70817C', fontSize: 11, fontWeight: '700', marginBottom: 6 },
  input: { minHeight: 48, borderRadius: 13, borderColor: '#E5EAE6', borderWidth: 1, backgroundColor: '#FFFFFF', color: '#173D35', paddingHorizontal: 13, paddingVertical: 11, fontSize: 14, marginBottom: 14 },
  multiline: { minHeight: 105, textAlignVertical: 'top' },
  submitButton: { minHeight: 49, borderRadius: 15, backgroundColor: '#658B4F', alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  cancelButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#70817C', fontSize: 12, fontWeight: '700' },
  errorCard: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 15, padding: 14 },
  errorTitle: { color: '#B91C1C', fontSize: 12, fontWeight: '800', marginBottom: 4 },
  errorCopy: { color: '#70817C', fontSize: 11, lineHeight: 16 },
});
