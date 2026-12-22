export type RootStackParamList = {
  Main: undefined;
  Alarm: { body?: string; chatTitle?: string };
};

export type ChatRoomMode = 'history' | 'future';

/** Payload shared with the chat room when opening it with a share draft. */
export type ChatShareOptions = {
  shareText?: string;
  shareImageUri?: string;
  shareImageWidth?: number;
  shareImageHeight?: number;
};

/** Options accepted by imperative navigateToChat(). */
export type NavigateToChatOptions = ChatShareOptions & {
  mode?: ChatRoomMode;
  composerFocus?: boolean;
};

export type ChatRoomParams = NavigateToChatOptions & {
  chatId: string;
  messageId?: string;
  focusNonce?: number;
  shareNonce?: number;
  composerFocusNonce?: number;
};

export type ChatStackParamList = {
  ChatList: undefined;
  ChatRoom: ChatRoomParams;
};

export type SettingsStackParamList = {
  Settings: undefined;
  ThemePicker: undefined;
};
