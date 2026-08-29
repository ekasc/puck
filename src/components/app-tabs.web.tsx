import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
  TabTriggerSlotProps,
  TabListProps,
} from 'expo-router/ui';
import { SymbolView } from 'expo-symbols';
import { Pressable, useColorScheme, View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';

import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

function useIsMobile() {
  const { width } = useWindowDimensions();
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    setIsMobile(width < 768);
  }, [width]);
  return isMobile;
}

// Mobile bottom-nav geometry. The nav is `position: absolute`, so its height is
// derived from explicit, fixed pieces and the content offset is computed from
// the same height. This keeps content clearance exact (nothing hidden behind
// the nav) and avoids both an oversized empty gap and a top-weighted bar.
function mobileNavMetrics(insets: { bottom: number }) {
  const top = Spacing.two;
  const bottom = Math.max(insets.bottom, Spacing.two);
  const button = 48;
  const height = top + button + bottom;
  return { top, bottom, button, height, contentBottom: height + Spacing.two };
}

import { ExternalLink } from './external-link';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type TabConfig = {
  name: string;
  href: any;
  label: string;
  icon: { ios: string; web: string };
};

const TABS: TabConfig[] = [
  { name: 'index', href: '/', label: 'Chats', icon: { ios: 'bubble.left', web: 'message' } },
  { name: 'bots', href: '/bots', label: 'Bots', icon: { ios: 'person.2', web: 'users' } },
  { name: 'activity', href: '/activity', label: 'Activity', icon: { ios: 'chart.bar', web: 'activity' } },
  { name: 'settings', href: '/settings', label: 'Settings', icon: { ios: 'gearshape', web: 'settings' } },
];

export default function AppTabs() {
  const isMobile = useIsMobile();
  const insets = useSafeAreaInsets();
  const nav = mobileNavMetrics(insets);

  return (
    <Tabs>
      <TabSlot
        style={{ height: '100%', paddingBottom: isMobile ? nav.contentBottom : 0 }}
      />
      <TabList asChild>
        <CustomTabList>
          {TABS.map(tab => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton label={tab.label} icon={tab.icon} />
            </TabTrigger>
          ))}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, label, icon, isFocused, ...props }: TabTriggerSlotProps & { label?: string; icon?: { ios: string; web: string } }) {
  const text = (label as string) ?? (typeof children === 'string' ? children : '');
  const isMobile = useIsMobile();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'unspecified' ? 'light' : scheme];
  const iconName = icon ?? { ios: 'circle', web: 'circle' };
  if (isMobile) {
    return (
      <Pressable {...props} style={({ pressed }) => [styles.mobileTabButton, pressed && styles.pressed]}>
        <SymbolView
          name={iconName as any}
          size={22}
          tintColor={isFocused ? colors.accent : colors.textSecondary}
          style={{ opacity: isFocused ? 1 : 0.85 }}
        />
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'} style={{ fontSize: 11, lineHeight: 12, marginTop: 2 }}>
          {text}
        </ThemedText>
      </Pressable>
    );
  }
  return (
    <Pressable {...props} style={({ pressed }) => [pressed && styles.pressed, { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' }]}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.tabButtonView}>
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'}>
          {text}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'unspecified' ? 'light' : scheme];
  const isMobile = useIsMobile();
  const insets = useSafeAreaInsets();
  const nav = mobileNavMetrics(insets);

  if (isMobile) {
    return (
      <View
        {...props}
        style={[
          styles.mobileTabBar,
          {
            height: nav.height,
            paddingTop: nav.top,
            paddingBottom: nav.bottom,
            backgroundColor: colors.background,
            borderTopColor: colors.border,
          },
        ]}>
        {props.children}
      </View>
    );
  }

  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        <ThemedText type="smallBold" style={styles.brandText}>
          Puck
        </ThemedText>

        {props.children}

        <ExternalLink href="https://docs.expo.dev" asChild>
          <Pressable style={styles.externalPressable}>
            <ThemedText type="link">Docs</ThemedText>
            <SymbolView
              tintColor={colors.text}
              name={{ ios: 'arrow.up.right.square', web: 'link' }}
              size={12}
            />
          </Pressable>
        </ExternalLink>
      </ThemedView>
    </View>
  );
}

function MobileTabButton({ label, icon, isFocused, ...props }: TabTriggerSlotProps & { label: string; icon: { ios: string; web: string } }) {
  return (
    <Pressable {...props} style={({ pressed }) => [styles.mobileTabButton, pressed && styles.pressed]}>
      <SymbolView
        name={icon as any}
        size={22}
        tintColor={isFocused ? Colors.light.accent : Colors.light.textSecondary}
        style={{ opacity: isFocused ? 1 : 0.85 }}
      />
      <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'} style={{ fontSize: 11, lineHeight: 12, marginTop: 2 }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    top: 0,
    width: '100%',
    padding: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    zIndex: 10,
  },
  mobileTabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 0,
    paddingBottom: 0,
    paddingHorizontal: Spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
  mobileTabButton: {
    flex: 1,
    height: 48,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.five,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
    flexWrap: 'wrap',
  },
  brandText: {
    marginRight: 'auto',
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    minHeight: 36,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  externalPressable: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    marginLeft: Spacing.three,
  },
});
