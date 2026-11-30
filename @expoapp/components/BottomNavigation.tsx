import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type BottomTab = 'home' | 'analytics' | 'content' | 'profile';

const TABS: { key: BottomTab; title: string; icon: string; route: string }[] = [
  { key: 'home', title: 'Home', icon: '⌂', route: '/' },
  { key: 'analytics', title: 'Analytics', icon: '◷', route: '/analytics' },
  { key: 'content', title: 'Content', icon: '▤', route: '/content' },
  { key: 'profile', title: 'Profile', icon: '☺', route: '/profile' },
];

/** Renders the app's four primary destinations in the shared bottom bar. */
export default function BottomNavigation({ active }: { active: BottomTab }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return <View style={[styles.bar, { paddingBottom: Math.max(10, insets.bottom) }]}>
    {TABS.map((tab) => {
      const selected = tab.key === active;
      return <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => router.navigate(tab.route as never)} style={styles.item}>
        <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
          <Text style={[styles.icon, selected && styles.iconActive]}>{tab.icon}</Text>
        </View>
        <Text style={[styles.label, selected && styles.labelActive]}>{tab.title}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 65, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E5EAE6', paddingTop: 7, paddingHorizontal: 8, flexDirection: 'row', justifyContent: 'space-around' },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  iconWrap: { height: 30, minWidth: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: '#E5EDDF' },
  icon: { color: '#70817C', fontSize: 19 },
  iconActive: { color: '#658B4F' },
  label: { color: '#70817C', fontSize: 9, fontWeight: '700' },
  labelActive: { color: '#658B4F' },
});
