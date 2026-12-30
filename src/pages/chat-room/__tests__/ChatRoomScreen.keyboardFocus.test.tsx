import React from 'react';
import { act, render } from '@testing-library/react-native';
import { Keyboard, View } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import type { ChatRoomParams } from '../../../shared/navigation';
import type { Message } from '../../../entities/message';
import type { HistoryListItem } from '../historyListItems';

const mockComposerMount = jest.fn();
const mockComposerUnmount = jest.fn();
const mockListMount = jest.fn();
const mockListUnmount = jest.fn();
const mockScrollToOffset = jest.fn();
const mockScrollToIndex = jest.fn();
const mockSaveEdit = jest.fn();
const mockLoadScheduled = jest.fn();
const mockGetTemplate = jest.fn();
let mockEnterFuture: () => void;
let mockRoute: ChatRoomParams;
let mockHistory: Message[];
const note: Message = {
  id: 'm1', chatId: 'chat-1', type: 'simple', body: 'Milk', payload: null,
  createdAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-01T10:00:00.000Z',
  enabled: false, scheduledAt: null, intervalMinutes: null,
};
const mockNavigation = {
  addListener: jest.fn(() => jest.fn()),
  goBack: jest.fn(),
  setParams: jest.fn(),
};

jest.mock('react-native-gesture-handler', () => {
  const ReactModule = require('react');
  const ReactNative = require('react-native');
  const chainable = () => {
    const gesture: Record<string, () => unknown> = {};
    [
      'enabled',
      'activeOffsetX',
      'activeOffsetY',
      'failOffsetX',
      'simultaneousWithExternalGesture',
      'blocksExternalGesture',
      'onBegin',
      'onUpdate',
      'onEnd',
    ].forEach((method) => {
      gesture[method] = () => gesture;
    });
    return gesture;
  };
  const MockFlatList = ReactModule.forwardRef(
    (props: {
      data: HistoryListItem[];
      renderItem: (row: { item: HistoryListItem; index: number }) => React.ReactNode;
    }, ref: React.Ref<unknown>) => {
      ReactModule.useEffect(() => {
        mockListMount();
        return mockListUnmount;
      }, []);
      ReactModule.useImperativeHandle(ref, () => ({
        scrollToEnd: jest.fn(),
        scrollToOffset: mockScrollToOffset,
        scrollToIndex: mockScrollToIndex,
      }));
      return ReactModule.createElement(ReactNative.View, {
        ...props,
        testID: 'history-list',
      }, props.data.map((item, index) =>
        ReactModule.createElement(ReactModule.Fragment, { key: item.key }, props.renderItem({ item, index })),
      ));
    },
  );
  return {
    Gesture: { Native: chainable, Pan: chainable, Manual: chainable, Tap: chainable },
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    FlatList: MockFlatList,
    TextInput: ReactNative.TextInput,
  };
});

jest.mock('@react-navigation/native', () => {
  const ReactModule = require('react');
  return {
    useNavigation: () => mockNavigation,
    useRoute: () => ({ params: mockRoute }),
    useFocusEffect: (callback: () => void | (() => void)) => {
      ReactModule.useEffect(callback, [callback]);
    },
  };
});

jest.mock('../../../shared/config', () => ({
  useTheme: () => ({ colors: { canvas: '#fff', ink: '#000' } }),
  useLocale: () => ({
    t: {
      chatNotFound: 'Chat not found',
      futureMode: 'Future',
      futureExitA11y: 'Exit future',
      futurePeekA11y: 'Enter future',
    },
  }),
  spacing: { sm: 8, gutter: 16 },
}));

jest.mock('../../../shared/lib', () => ({
  useKeyboardHeight: () => ({ value: 0 }),
  getAndroidChatAreaKeyboardPad: () => 0,
  KEYBOARD_ANDROID_LIFT_FUDGE: 0,
  KEYBOARD_COMPOSER_GAP: 0,
  MESSAGE_LIST_BOTTOM_GAP: 0,
  PAGER_TAB_BAR_HEIGHT: 0,
  setClipboardString: jest.fn(),
  hapticTap: jest.fn(),
}));

jest.mock('../../../shared/ui', () => {
  const ReactModule = require('react');
  const { Text } = require('react-native');
  return {
    Text: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactModule.createElement(Text, props, children),
    AlertDialog: () => null,
    useAlertDialog: () => ({
      show: jest.fn(),
      dialogProps: { visible: false, onClose: jest.fn() },
    }),
    KeyboardAwareView: require('../../../shared/ui/KeyboardAwareView').KeyboardAwareView,
  };
});

jest.mock('../../../entities/chat', () => ({
  getChatById: () => ({ id: 'chat-1', title: 'Saved', avatarPath: null }),
}));

jest.mock('../../../entities/message', () => ({
  getVisibleMessagesByChatId: () => mockHistory,
  getPeriodicDisplayMessages: () => [],
  getScheduledMessagesByChatId: () => mockLoadScheduled(),
  disableFiredMessages: jest.fn(),
  deleteMessage: jest.fn(),
  getMessageById: (id: string) => mockGetTemplate(id),
  isPeriodicDisplayId: (id: string) => id.startsWith('periodic:'),
  extractTemplateId: (id: string) => id.slice('periodic:'.length),
}));

jest.mock('../../../features/notifications', () => ({
  cancelNotification: jest.fn(),
  canStopPeriodicReminder: () => false,
  stopPeriodicReminder: jest.fn(),
  canSnoozeReminder: () => false,
  snoozeReminder: jest.fn(),
}));

jest.mock('../../../features/scheduled-widget', () => ({
  syncScheduledWidgetSnapshot: jest.fn(),
}));

jest.mock('../../../features/unread-badges', () => ({
  markChatAsRead: jest.fn(),
}));

jest.mock('../../../features/edit-message', () => ({
  useEditMessage: () => ({ saveEdit: mockSaveEdit }),
}));

const mockPeekGesture = () => ({
  gesture: {},
  gestureRef: { current: undefined },
  nativeGesture: {},
  pullDistance: { value: 0 },
  pastThreshold: { value: 0 },
  phase: { value: 'idle' },
  rubberBandStyle: {},
  overlayStyle: {},
  reset: jest.fn(),
});

jest.mock('../../../features', () => ({
  ImageViewer: () => null,
  FuturePeekOverlay: () => null,
  useImageViewer: () => ({
    open: jest.fn(),
    close: jest.fn(),
    visible: false,
    data: null,
    openKey: 0,
  }),
  useFuturePeekEntryGesture: ({ onCommit }: { onCommit: () => void }) => {
    mockEnterFuture = onCommit;
    return mockPeekGesture();
  },
  useFuturePeekExitGesture: () => mockPeekGesture(),
}));

jest.mock('../../../widgets/chat-form', () => ({
  ChatForm: () => null,
}));

jest.mock('../../../widgets/message-composer', () => {
  const ReactModule = require('react');
  const { View: NativeView } = require('react-native');
  return {
    MessageComposer: () => {
      ReactModule.useEffect(() => {
        mockComposerMount();
        return mockComposerUnmount;
      }, []);
      return ReactModule.createElement(NativeView, { testID: 'message-composer' });
    },
  };
});

jest.mock('../../../shared/navigation', () => ({
  navigateToScheduled: jest.fn(),
}));

jest.mock('../ChatHeader', () => ({ ChatHeader: () => null }));
jest.mock('../MessageLine', () => ({ MessageLine: () => null }));
jest.mock('../MessageContextMenu', () => ({ MessageContextMenu: () => null }));
jest.mock('../MessageEditor', () => ({ MessageEditor: () => null }));
jest.mock('../DateSeparator', () => ({ DateSeparator: () => null }));
jest.mock('../SearchOverlay', () => ({ SearchOverlay: () => null }));
jest.mock('../FutureTimeline', () => ({ FutureTimeline: () => null }));

import { ChatRoomScreen } from '../ChatRoomScreen';
import { ChatHeader } from '../ChatHeader';
import { MessageContextMenu } from '../MessageContextMenu';
import { MessageEditor } from '../MessageEditor';
import { MessageLine } from '../MessageLine';
import { FutureTimeline } from '../FutureTimeline';
import { SearchOverlay } from '../SearchOverlay';
import { ChatForm } from '../../../widgets/chat-form';
import { MessageComposer } from '../../../widgets/message-composer';

const scrollEvent = (y: number) => ({
  contentOffset: { y }, contentSize: { height: 1000 }, layoutMeasurement: { height: 400 },
});

function trackKeyboard() {
  const listeners = jest.spyOn(Keyboard, 'addListener');
  return (event: 'keyboardDidShow' | 'keyboardDidHide') => {
    const callback = listeners.mock.calls.find(([name]) => name === event)![1];
    act(() => {
      callback({ endCoordinates: { height: 320 } } as never);
      jest.advanceTimersByTime(300);
    });
  };
}

function openEditorFor(message: Message) {
  mockHistory = [message];
  const screen = render(<ChatRoomScreen />);
  const row = screen.UNSAFE_getByType(MessageLine);
  act(() => row.props.onLongPress(row.props.message));
  const menu = screen.UNSAFE_getByType(MessageContextMenu).props;
  expect(menu.visible).toBe(true);
  act(() => {
    menu.onClose();
    menu.onEdit();
  });
  return screen;
}

describe('ChatRoomScreen keyboard focus regression', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockLoadScheduled.mockReturnValue([]);
    mockRoute = { chatId: 'chat-1', mode: 'history' };
    mockHistory = [];
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('opens the selected message immediately and saves text without reloading the schedule', () => {
    const screen = openEditorFor(note);
    const editor = screen.UNSAFE_getByType(MessageEditor);
    expect(editor.props.message).toBe(note);
    expect(screen.UNSAFE_getByType(MessageContextMenu).props.visible).toBe(false);
    mockLoadScheduled.mockClear();
    act(() => editor.props.onSave({ body: 'Bread' }));
    expect(mockSaveEdit).toHaveBeenCalledWith(note, { body: 'Bread' });
    expect(editor.props.visible).toBe(false);
    expect(mockLoadScheduled).not.toHaveBeenCalled();
  });

  it('edits the series behind a periodic occurrence and refreshes the schedule', () => {
    const series: Message = { ...note, type: 'periodic', enabled: true, intervalMinutes: 5 };
    mockGetTemplate.mockReturnValueOnce(series);
    const screen = openEditorFor({ ...series, id: 'periodic:m1' });
    const editor = screen.UNSAFE_getByType(MessageEditor);
    expect(editor.props.message).toBe(series);
    expect(mockGetTemplate).toHaveBeenCalledWith('m1');
    mockLoadScheduled.mockClear();
    act(() => editor.props.onSave({ intervalMinutes: 10 }));
    expect(mockSaveEdit).toHaveBeenCalledWith(series, { intervalMinutes: 10 });
    expect(mockLoadScheduled).toHaveBeenCalledTimes(1);
  });

  it('refreshes future messages after rescheduling a delivered reminder', () => {
    const delivered: Message = { ...note, type: 'reminder', scheduledAt: note.createdAt };
    const screen = openEditorFor(delivered);
    const scheduledAt = '2027-01-01T10:00:00.000Z';
    mockSaveEdit.mockReturnValueOnce({ ...delivered, enabled: true, scheduledAt });
    mockLoadScheduled.mockClear();
    act(() => screen.UNSAFE_getByType(MessageEditor).props.onSave({ scheduledAt }));
    expect(mockLoadScheduled).toHaveBeenCalledTimes(1);
  });

  it.each([0, 320])('preserves the history position at offset %i when editing and closing', offset => {
    const emitKeyboard = trackKeyboard();
    jest.spyOn(View.prototype, 'measureInWindow').mockImplementation(callback => callback(0, 0, 400, 400));
    jest.spyOn(Reanimated, 'useAnimatedScrollHandler').mockImplementation(
      handlers => (typeof handlers === 'function' ? handlers : handlers.onScroll) as never,
    );
    const screen = openEditorFor(note);
    const list = screen.getByTestId('history-list');
    act(() => list.props.onScroll(scrollEvent(offset)));
    mockScrollToOffset.mockClear();
    for (const event of ['keyboardDidShow', 'keyboardDidHide'] as const) {
      emitKeyboard(event);
      if (offset > 0) expect(mockScrollToOffset).not.toHaveBeenCalled();
      else expect(mockScrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
    }
    act(() => screen.UNSAFE_getByType(MessageEditor).props.onClose());
    expect(mockSaveEdit).not.toHaveBeenCalled();
  });

  it('hides the keyboard on entering the future timeline and returns to history on Back', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const screen = render(<ChatRoomScreen />);
    dismiss.mockClear();
    act(() => mockEnterFuture());
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('message-composer')).toBeNull();
    act(() => screen.UNSAFE_getByType(ChatHeader).props.onBack());
    expect(screen.getByTestId('message-composer')).toBeTruthy();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    act(() => screen.UNSAFE_getByType(ChatHeader).props.onBack());
    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('clears the future route when the user chooses to compose a scheduled message', () => {
    mockRoute.mode = 'future';
    const screen = render(<ChatRoomScreen />);
    act(() => screen.UNSAFE_getByType(FutureTimeline).props.onSchedulePress());
    expect(screen.getByTestId('message-composer')).toBeTruthy();
    expect(mockNavigation.setParams).toHaveBeenCalledWith({ mode: 'history' });
  });

  it('keeps the selected message in view when arriving from a notification', () => {
    mockHistory = [note];
    mockRoute.messageId = note.id;
    const screen = render(<ChatRoomScreen />);
    const list = screen.getByTestId('history-list');
    act(() => {
      list.props.onLayout({ nativeEvent: { layout: { height: 400 } } });
      jest.advanceTimersByTime(200);
    });
    expect(mockScrollToOffset).not.toHaveBeenCalled();
    expect(mockScrollToIndex).toHaveBeenCalledWith({ index: 0, animated: true, viewPosition: 0.5 });
    expect(screen.UNSAFE_getByType(MessageLine).props.highlighted).toBe(true);
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.UNSAFE_getByType(MessageLine).props.highlighted).toBe(false);
  });

  it('returns from a scheduled message to history and focuses a search result', () => {
    mockHistory = [note];
    mockLoadScheduled.mockReturnValue([{ ...note, id: 'next', type: 'reminder' }]);
    mockRoute = { chatId: note.chatId, mode: 'future', messageId: 'next' };
    const screen = render(<ChatRoomScreen />);
    const future = screen.UNSAFE_getByType(FutureTimeline);
    act(() => {
      future.props.onLayout(400);
      future.props.onContentSizeChange(400, 1000);
      future.props.onScroll({ nativeEvent: scrollEvent(100) });
      jest.advanceTimersByTime(200);
    });
    expect(future.props.scrollEnabled).toBe(true);
    expect(future.props.highlightedMessageId).toBe('next');
    act(() => screen.UNSAFE_getByType(ChatHeader).props.onSearch());
    act(() => {
      const overlay = screen.UNSAFE_getByType(SearchOverlay);
      overlay.props.onSelect(note.id);
      overlay.props.onClose();
    });
    act(() => jest.advanceTimersByTime(250));
    expect(mockScrollToIndex).toHaveBeenCalledWith(expect.objectContaining({ index: 0 }));
    expect(screen.UNSAFE_getByType(MessageLine).props.highlighted).toBe(true);
  });

  it('opens the title editor from the header and keeps the composer mounted on save', () => {
    const screen = render(<ChatRoomScreen />);
    act(() => screen.UNSAFE_getByType(ChatHeader).props.onTitlePress());
    const form = screen.UNSAFE_getByType(ChatForm);
    expect(form.props.visible).toBe(true);
    expect(form.props.editChat.id).toBe('chat-1');
    act(() => {
      form.props.onSaved();
      form.props.onClose();
    });
    expect(form.props.visible).toBe(false);
    expect(mockComposerMount).toHaveBeenCalledTimes(1);
  });

  it('opens a shared draft in history when the composer receives a focus request', () => {
    mockRoute = { chatId: note.chatId, mode: 'future', shareText: 'Travel', composerFocusNonce: 1 };
    const screen = render(<ChatRoomScreen />);
    const composer = screen.UNSAFE_getByType(MessageComposer);
    expect(composer.props.initialText).toBe('Travel');
    act(() => {
      composer.props.onInitialDraftApplied();
      composer.props.onComposerFocusApplied();
      composer.props.onSent();
    });
    expect(mockNavigation.setParams).toHaveBeenCalledWith({ composerFocusNonce: undefined });
    expect(mockLoadScheduled).toHaveBeenCalledTimes(2);
  });

  it('should keep the composer mounted when at-bottom state changes', () => {
    const screen = render(<ChatRoomScreen />);

    expect(screen.getByTestId('message-composer')).toBeTruthy();
    expect(mockComposerMount).toHaveBeenCalledTimes(1);

    const list = screen.getByTestId('history-list');

    act(() => {
      list.props.onContentSizeChange(0, 1000);
    });

    expect(mockComposerMount).toHaveBeenCalledTimes(1);
    expect(mockComposerUnmount).not.toHaveBeenCalled();
  });

  it('should keep the composer mounted when the keyboard opens', () => {
    const emitKeyboard = trackKeyboard();
    const screen = render(<ChatRoomScreen />);
    expect(screen.getByTestId('message-composer')).toBeTruthy();
    expect(mockComposerMount).toHaveBeenCalledTimes(1);

    emitKeyboard('keyboardDidShow');

    expect(screen.getByTestId('message-composer')).toBeTruthy();
    expect(mockComposerMount).toHaveBeenCalledTimes(1);
    expect(mockComposerUnmount).not.toHaveBeenCalled();
  });

  it('should keep the history list mounted when the keyboard opens and closes', () => {
    const emitKeyboard = trackKeyboard();
    render(<ChatRoomScreen />);
    expect(mockListMount).toHaveBeenCalledTimes(1);

    emitKeyboard('keyboardDidShow');
    expect(mockListMount).toHaveBeenCalledTimes(1);
    expect(mockListUnmount).not.toHaveBeenCalled();

    emitKeyboard('keyboardDidHide');
    expect(mockListMount).toHaveBeenCalledTimes(1);
    expect(mockListUnmount).not.toHaveBeenCalled();
  });

  it('should not flex-grow inverted history content when overflow flips scrollability', () => {
    const screen = render(<ChatRoomScreen />);
    const list = screen.getByTestId('history-list');

    const flatten = (style: unknown) =>
      Array.isArray(style)
        ? Object.assign({}, ...style.filter(Boolean))
        : (style as Record<string, unknown> | undefined);

    expect(flatten(list.props.contentContainerStyle)?.flexGrow).toBeUndefined();
    expect(flatten(list.props.contentContainerStyle)?.justifyContent).toBeUndefined();
    expect(list.props.inverted).toBe(true);
    expect(list.props.maintainVisibleContentPosition).toBeUndefined();

    act(() => {
      list.props.onLayout?.({ nativeEvent: { layout: { height: 400 } } });
      list.props.onContentSizeChange(0, 1000);
    });

    const overflowing = screen.getByTestId('history-list');
    expect(flatten(overflowing.props.contentContainerStyle)?.flexGrow).toBeUndefined();
    expect(overflowing.props.scrollEnabled).toBe(true);

    act(() => {
      overflowing.props.onContentSizeChange(0, 300);
    });

    const short = screen.getByTestId('history-list');
    expect(flatten(short.props.contentContainerStyle)?.flexGrow).toBeUndefined();
  });
});
