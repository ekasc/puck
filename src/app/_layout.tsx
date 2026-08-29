import 'react-native-gesture-handler';
import '@/global.css';
import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useColorScheme } from 'react-native';

import { QueryClientProvider } from '@tanstack/react-query';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { CommandPalette } from '@/features/search/CommandPalette';
import { UpdateBanner } from '@/features/pwa/UpdateBanner';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useRegisterSW } from '@/hooks/useRegisterSW';
import { useConnection } from '@/core/hermes/connection';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync();

function PaletteHost() {
  useKeyboardShortcuts();
  useRegisterSW();
  return <CommandPalette />;
}

export default function TabLayout() {
  const colorScheme = useColorScheme();

  // Restore persisted connection and auto-reconnect if the user connected
  // before — makes Puck's Hermes link persistent across reloads.
  useEffect(() => {
    void useConnection.getState().init();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          <AppTabs />
          <PaletteHost />
          <UpdateBanner />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
