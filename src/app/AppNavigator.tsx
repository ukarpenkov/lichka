import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StatusBar } from 'react-native';
import {
  NavigationContainer,
  BaseNavigationContainer,
  NavigationIndependentTree,
  useNavigationContainerRef,
} from '@react-navigation/native';
import type { NavigationState } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { withAlpha } from '../shared/lib/color';
import { hapticTap } from '../shared/lib/haptics';
import { IconButton } from '../shared/ui';
import { MessageCircle, CalendarDays, Settings, ArrowLeft } from '../shared/ui/pixel';
import { useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '../shared/config/ThemeProvider';
import { useLocale } from '../shared/config/LocaleProvider';
import { fonts, typography } from '../shared/config/tokens';
import { ChatListScreen } from '../pages/chat-list';
import { ChatRoomScreen } from '../pages/chat-room';
import { ScheduledScreen } from '../pages/scheduled';
import { SettingsScreen, ThemePickerScreen } from '../pages/settings';
import { AlarmScreen } from '../pages/alarm';
import { useNotificationNavigation } from '../features/notifications';
import { useWidgetNavigation, syncScheduledWidgetSnapshot } from '../features/scheduled-widget';
import { useShareNavigation } from '../features/share-into-chat';
import { useLauncherShortcut } from '../features/launcher-shortcut';
import { SPRING_SNAP } from '../shared/lib/animations';

import { SwipeablePager, PagerTabBar } from './SwipeablePager';
import {
  MainTabsProvider,
  CHAT_TAB_INDEX,
  useMainTabs,
  setMainTabsApi,
  setNavigationReady,
  popChatStackToTop,
  type RootStackParamList,
  type ChatStackParamList,
  type SettingsStackParamList,
} from '../shared/navigation';

/** Metro inline-requires delay this module until a binding is read. */
function loadMainTabsApi(): void {
  if (typeof setMainTabsApi !== 'function') {
    throw new Error('Main tabs API failed to load');
  }
}

loadMainTabsApi();

// --- Navigators ---

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Stack = createNativeStackNavigator<ChatStackParamList>();
const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();

const SETTINGS_TAB_INDEX = 2;

function NotificationHandler() {
  useNotificationNavigation();
  useWidgetNavigation();
  useShareNavigation();
  useLauncherShortcut();
  useEffect(() => {
    syncScheduledWidgetSnapshot();
  }, []);
  return null;
}

/** Синхронизация вложенного стека с pager + Android back → goBack вместо выхода. */
function useIndependentStackBridge(
  tabIndex: number,
  navRef: React.RefObject<{ canGoBack(): boolean; goBack(): void } | null>,
) {
  const { activeIndex, setNestedStackOpen } = useMainTabs();

  const syncNestedOpen = useCallback(
    (state: NavigationState | undefined) => {
      setNestedStackOpen(tabIndex, (state?.index ?? 0) > 0);
    },
    [tabIndex, setNestedStackOpen],
  );

  // BackHandler runs newest listeners first. Register before focused overlays,
  // including when returning from another pager tab.
  useLayoutEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeIndex !== tabIndex) return false;
      if (navRef.current?.canGoBack()) {
        hapticTap();
        navRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeIndex, tabIndex, navRef]);

  return syncNestedOpen;
}

function ChatStackScreen() {
  const { navTheme, screenOptions } = useNavigationTheme();
  const navRef = useNavigationContainerRef<ChatStackParamList>();
  const syncNestedOpen = useIndependentStackBridge(CHAT_TAB_INDEX, navRef);

  return (
    <NavigationIndependentTree>
      <BaseNavigationContainer
        ref={navRef}
        theme={navTheme}
        onStateChange={syncNestedOpen}>
        <Stack.Navigator
          screenOptions={screenOptions}>
          <Stack.Screen
            name="ChatList"
            component={ChatListScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ChatRoom"
            component={ChatRoomScreen}
            options={{ headerShown: false }}
          />
        </Stack.Navigator>
      </BaseNavigationContainer>
    </NavigationIndependentTree>
  );
}

const themePickerGoBack: { current: () => void } = {
  current: () => {},
};

function ThemePickerBackButton() {
  return (
    <IconButton
      icon={ArrowLeft}
      size={24}
      haptic
      onPress={() => themePickerGoBack.current()}
      testID="theme-picker-back"
    />
  );
}

function SettingsStackScreen() {
  const { navTheme, screenOptions } = useNavigationTheme();
  const { t } = useLocale();
  const navRef = useNavigationContainerRef<SettingsStackParamList>();
  themePickerGoBack.current = () => navRef.current?.goBack();
  const syncNestedOpen = useIndependentStackBridge(SETTINGS_TAB_INDEX, navRef);

  return (
    <NavigationIndependentTree>
      <BaseNavigationContainer
        ref={navRef}
        theme={navTheme}
        onStateChange={syncNestedOpen}>
        <SettingsStack.Navigator
          screenOptions={screenOptions}>
          <SettingsStack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ headerShown: false }}
          />
          <SettingsStack.Screen
            name="ThemePicker"
            component={ThemePickerScreen}
            options={{
              title: t.themeTitle,
              headerTitleStyle: {
                fontFamily: fonts.display,
                fontSize: typography.display.fontSize,
                fontWeight: Platform.OS === 'ios' ? ('400' as const) : ('normal' as const),
              },
              headerLeft: ThemePickerBackButton,
            }}
          />
        </SettingsStack.Navigator>
      </BaseNavigationContainer>
    </NavigationIndependentTree>
  );
}

function isBackgroundDark(background: string): boolean {
  const hex = background.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
}

function buildNavTheme(text: string, background: string) {
  const isDark = isBackgroundDark(background);
  return {
    dark: isDark,
    colors: {
      primary: text,
      background: background,
      card: background,
      text: text,
      border: withAlpha(text, 0.12),
      notification: text,
    },
    fonts: {
      regular: { fontFamily: fonts.regular, fontWeight: Platform.OS === 'ios' ? ('400' as const) : ('normal' as const) },
      medium: { fontFamily: fonts.medium, fontWeight: Platform.OS === 'ios' ? ('500' as const) : ('normal' as const) },
      bold: { fontFamily: fonts.semiBold, fontWeight: Platform.OS === 'ios' ? ('600' as const) : ('normal' as const) },
      heavy: { fontFamily: fonts.bold, fontWeight: Platform.OS === 'ios' ? ('700' as const) : ('normal' as const) },
    },
  };
}

function stackScreenOptions(text: string, background: string) {
  return {
    headerStyle: { backgroundColor: background },
    headerTintColor: text,
    headerTitleStyle: { color: text },
    contentStyle: { backgroundColor: background },
    gestureEnabled: true as const,
    fullScreenGestureEnabled: true as const,
  };
}

function useNavigationTheme() {
  const { text, background } = useTheme();
  const isDark = isBackgroundDark(background);
  const navTheme = React.useMemo(
    () => buildNavTheme(text, background),
    [text, background],
  );
  const screenOptions = React.useMemo(
    () => stackScreenOptions(text, background),
    [text, background],
  );
  return { text, background, isDark, navTheme, screenOptions };
}

const TAB_ICONS = [MessageCircle, CalendarDays, Settings];

function MainTabsPager({
  activeIndex,
  onIndexChange,
}: {
  activeIndex: number;
  onIndexChange: (index: number, fromGesture: boolean) => void;
}) {
  const { colors } = useTheme();
  const { tabSwipeEnabled } = useMainTabs();

  return (
    <>
      <SwipeablePager
        index={activeIndex}
        onIndexChange={onIndexChange}
        enabled={tabSwipeEnabled}>
        <ChatStackScreen />
        <ScheduledScreen />
        <SettingsStackScreen />
      </SwipeablePager>
      <PagerTabBar
        activeIndex={activeIndex}
        onIndexChange={onIndexChange}
        icons={TAB_ICONS}
        activeColor={colors.ink}
        inactiveColor={colors.muted}
        backgroundColor={colors.canvas}
      />
    </>
  );
}

function MainTabs() {
  const indexSV = useSharedValue(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const fromGestureRef = useRef(false);

  const handleIndexChange = useCallback((index: number, fromGesture: boolean) => {
    // Повторный тап по активному табу Чаты → список чатов (из ChatRoom / Future).
    if (!fromGesture && index === activeIndexRef.current && index === CHAT_TAB_INDEX) {
      popChatStackToTop();
      return;
    }
    if (fromGesture) {
      fromGestureRef.current = true;
    }
    setActiveIndex(index);
  }, []);

  // Программный переход (тап по иконке / вызов API) — анимируем shared value.
  useEffect(() => {
    if (fromGestureRef.current) {
      fromGestureRef.current = false;
      return;
    }
    indexSV.value = withSpring(activeIndex, SPRING_SNAP);
  }, [activeIndex, indexSV]);

  // Регистрируем imperative API для программного переключения табов
  // (уведомления, переходы из Запланировано).
  useEffect(() => {
    const api = {
      switchToTab: (i: number) => handleIndexChange(i, false),
    };
    setMainTabsApi(api);
    return () => setMainTabsApi(null);
  }, [handleIndexChange]);

  return (
    <MainTabsProvider activeIndex={activeIndex}>
      <MainTabsPager
        activeIndex={activeIndex}
        onIndexChange={handleIndexChange}
      />
    </MainTabsProvider>
  );
}

export function AppNavigator() {
  loadMainTabsApi();
  const { isDark, navTheme } = useNavigationTheme();

  return (
    <NavigationContainer
      theme={navTheme}
      onReady={() => setNavigationReady()}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />
      <NotificationHandler />
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        <RootStack.Screen name="Main" component={MainTabs} />
        <RootStack.Screen
          name="Alarm"
          component={AlarmScreen}
          options={{
            presentation: 'fullScreenModal',
            animation: 'fade',
            contentStyle: { backgroundColor: 'transparent' },
          }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
