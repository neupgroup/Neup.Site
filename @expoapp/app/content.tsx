import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNavigation from '../components/BottomNavigation';
import { useState } from 'react';

const CONTENT_SECTIONS = [
  { key: 'teams', title: 'Teams', description: 'Create teams and organize members.', icon: '♙' },
  { key: 'blogs', title: 'Blogs', description: 'Write, edit, and publish articles.', icon: '▤' },
  { key: 'reviews', title: 'Reviews', description: 'View and manage customer reviews.', icon: '★' },
  { key: 'news', title: 'News', description: 'Publish news and manage categories.', icon: '◉' },
  { key: 'newsCategories', title: 'News categories', description: 'Browse categories for site news.', icon: '◷' },
  { key: 'redirects', title: 'Redirects', description: 'Manage old and replacement URLs.', icon: '↗' },
  { key: 'jobs', title: 'Jobs', description: 'Post openings and manage listings.', icon: '▣' },
  { key: 'inbox', title: 'Inbox', description: 'View messages and form submissions.', icon: '✉' },
  { key: 'uploads', title: 'Uploads', description: 'Browse files uploaded to your site.', icon: '⇧' },
  { key: 'siteinfo', title: 'Site information', description: 'Manage site identity, design, and features.', icon: '⚙' },
  { key: 'siteDesign', title: 'Site design', description: 'Edit the site theme and design settings.', icon: '◈' },
  { key: 'siteFeatures', title: 'Site features', description: 'Manage enabled site features.', icon: '✦' },
] as const;

/** Shows the available site content collections. */
export default function ContentPage() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <Text style={styles.eyebrow}>NEUP · SITE TOOLS</Text>
      <Text style={styles.title}>Content</Text>
      <Text style={styles.subtitle}>Choose a collection to manage for your site.</Text>
    </View>
    <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 105 + insets.bottom }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); requestAnimationFrame(() => setRefreshing(false)); }} tintColor="#658B4F" />}>
      {CONTENT_SECTIONS.map((section) => <Pressable key={section.key} accessibilityRole="button" onPress={() => {
        if (section.key === 'teams') router.push('/content/team');
        else if (section.key === 'reviews' || section.key === 'news') router.push(`/content/${section.key}` as never);
        else if (section.key === 'newsCategories') router.push('/content/news/categories');
        else if (section.key === 'inbox' || section.key === 'uploads') router.push(`/${section.key}` as never);
        else if (section.key === 'siteinfo') router.push('/siteinfo/identity');
        else if (section.key === 'siteDesign') router.push('/siteinfo/design');
        else if (section.key === 'siteFeatures') router.push('/siteinfo/features');
        else router.navigate({ pathname: '/', params: { tab: 'content', section: section.key } });
      }} style={styles.card}>
        <View style={styles.iconBox}><Text style={styles.icon}>{section.icon}</Text></View>
        <View style={styles.details}><Text style={styles.cardTitle}>{section.title}</Text><Text style={styles.cardCopy}>{section.description}</Text></View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>)}
    </ScrollView>
    <BottomNavigation active="content" />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8F6' },
  header: { paddingHorizontal: 22, paddingTop: 15, paddingBottom: 15 },
  eyebrow: { color: '#658B4F', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#173D35', fontSize: 29, fontWeight: '800', letterSpacing: -0.8, marginTop: 5 },
  subtitle: { color: '#70817C', fontSize: 12, marginTop: 6 },
  list: { paddingHorizontal: 20, paddingTop: 7, gap: 11 },
  card: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E5EAE6' },
  iconBox: { width: 43, height: 43, borderRadius: 14, backgroundColor: '#E5EDDF', alignItems: 'center', justifyContent: 'center' },
  icon: { color: '#658B4F', fontSize: 20 },
  details: { flex: 1 },
  cardTitle: { color: '#173D35', fontSize: 14, fontWeight: '700' },
  cardCopy: { color: '#70817C', fontSize: 11, marginTop: 4 },
  chevron: { color: '#70817C', fontSize: 24, paddingHorizontal: 3 },
});
