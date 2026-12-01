import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type BottomTab = 'home' | 'analytics' | 'content' | 'profile';

const TABS: { key: BottomTab; title: string; route: string }[] = [
  { key: 'home', title: 'Home', route: '/' },
  { key: 'analytics', title: 'Analytics', route: '/analytics' },
  { key: 'content', title: 'Content', route: '/content' },
  { key: 'profile', title: 'Profile', route: '/profile' },
];

/** Draws a tab icon with the bundled SVG package, avoiding an extra font dependency. */
function TabIcon({ tab, selected, color }: { tab: BottomTab; selected: boolean; color: string }) {
  const strokeWidth = selected ? 2.3 : 1.8;
  const shared = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  if (tab === 'home') return <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path {...shared} d="m3.5 10.5 8.5-7 8.5 7" />
    <Path {...shared} d="M5.5 9.5v10h13v-10M9.5 19.5v-6h5v6" />
  </Svg>;

  if (tab === 'analytics') return <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path {...shared} d="M4 20V12M10 20V5M16 20v-9M22 20H2" />
    <Path {...shared} d="m3 9 6-4 6 5 6-7" />
  </Svg>;

  if (tab === 'content') return <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path {...shared} d="M6 3.5h8l4 4v13H6z" />
    <Path {...shared} d="M14 3.5v5h4M9 13h6M9 16.5h6" />
  </Svg>;

  return <Svg width={24} height={24} viewBox="0 0 24 24">
    <Circle {...shared} cx="12" cy="8" r="3.5" />
    <Path {...shared} d="M4.5 20c.7-3.6 3.5-5.5 7.5-5.5s6.8 1.9 7.5 5.5" />
  </Svg>;
}

/** Renders the app's four primary destinations in the shared bottom bar. */
export default function BottomNavigation({ active }: { active: BottomTab }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return <View style={[styles.bar, { paddingBottom: insets.bottom, height: (Platform.OS === 'ios' ? 56 : 64) + insets.bottom }]}>
    {TABS.map((tab) => {
      const selected = tab.key === active;
      return <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => { if (!selected) router.replace(tab.route as never); }} style={styles.item}>
        <View style={[styles.iconWrap, selected && Platform.OS === 'android' && styles.iconWrapActive]}>
          <TabIcon tab={tab.key} selected={selected} color={selected ? '#658B4F' : '#70817C'} />
        </View>
        <Text style={[styles.label, selected && styles.labelActive]}>{tab.title}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D9DEDA', paddingTop: 6, paddingHorizontal: 8, flexDirection: 'row', justifyContent: 'space-around' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', gap: 2 },
  iconWrap: { height: 32, minWidth: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: '#E5EDDF' },
  label: { color: '#70817C', fontSize: 11, fontWeight: '500' },
  labelActive: { color: '#658B4F', fontWeight: '700' },
});
