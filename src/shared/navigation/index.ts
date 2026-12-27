/** Public API навигационных контрактов, общих для app и pages. */
export type {
  RootStackParamList,
  ChatRoomMode,
  ChatShareOptions,
  NavigateToChatOptions,
  ChatRoomParams,
  ChatStackParamList,
  SettingsStackParamList,
} from './types';
export {
  MainTabsProvider,
  useMainTabs,
  useTabVisible,
  useOnTabVisible,
} from './MainTabsContext';
export {
  CHAT_TAB_INDEX,
  SCHEDULED_TAB_INDEX,
  setMainTabsApi,
  getMainTabsApi,
  setChatStackNavigation,
  popChatStackToTop,
  navigateToChat,
  revealChatListForShare,
  navigateToScheduled,
  openScheduledTab,
  setScheduledFocusListener,
  consumeScheduledFocus,
  setNavigationReady,
  __resetMainTabsApiForTests,
} from './mainTabsApi';
export type { MainTabsApi, ScheduledFocusPayload } from './mainTabsApi';
