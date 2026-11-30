import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthSessionProvider } from '@neup/auth/AuthSessionProvider';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import OutfitBold from '../@base/fonts/outfit.bold.ttf';
import OutfitMedium from '../@base/fonts/outfit.medium.ttf';
import OutfitRegular from '../@base/fonts/outfit.regular.ttf';
import OutfitSemiBold from '../@base/fonts/outfit.semibold.ttf';

void SplashScreen.preventAutoHideAsync();

/** Provides the native gesture, safe-area, and navigation roots. */
export default function RootLayout() {
  const [fontsLoaded] = useFonts({ 'Outfit-Regular': OutfitRegular, 'Outfit-Medium': OutfitMedium, 'Outfit-SemiBold': OutfitSemiBold, 'Outfit-Bold': OutfitBold });
  useEffect(() => { if (fontsLoaded) void SplashScreen.hideAsync(); }, [fontsLoaded]);
  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <AuthSessionProvider successRoute="/">
          <Stack screenOptions={{ headerShown: false }} />
        </AuthSessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
