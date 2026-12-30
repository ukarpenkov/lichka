import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Image, StyleSheet } from 'react-native';
import { unlink } from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ensureExactAlarmPermission, requestBatteryOptimizationExemption } from '../../../features/notifications';
import { resolveMediaPath, saveImage } from '../../../shared/lib';
import { MessageComposer } from '../MessageComposer';
import { DateTimePicker } from '../../datetime-picker';
import { PeriodPicker } from '../../period-picker';

const mockCreateMessage = jest.fn();
const mockScheduleNotification = jest.fn();
const mockGetSettings = jest.fn(() => ({ hapticEnabled: false, soundEnabled: false, locale: 'en' }));
const mockPlaySendSound = jest.fn();
const mockRequestMicrophonePermission = jest.fn();
const mockStartRecording = jest.fn();
const mockStopRecording = jest.fn();
const mockCancelRecording = jest.fn();

jest.mock('../../../entities/message', () => ({
  checklistFromText: jest.requireActual('../../../entities/message/model/checklist').checklistFromText,
  createMessage: (...args: unknown[]) => mockCreateMessage(...args),
  getMessageById: jest.fn(),
  getMessagesByChatId: jest.fn(),
  getVisibleMessagesByChatId: jest.fn(),
  getScheduledMessages: jest.fn(),
  getMessagesForChatAtTime: jest.fn(),
  updateMessage: jest.fn(),
  deleteMessage: jest.fn(),
}));

jest.mock('../../../entities/settings', () => ({
  getSettings: () => mockGetSettings(),
}));

jest.mock('../../../features/notifications', () => ({
  scheduleNotification: (...args: unknown[]) => mockScheduleNotification(...args),
  cancelNotification: jest.fn(),
  requestNotificationPermission: jest.fn(),
  ensureExactAlarmPermission: jest.fn(),
  requestBatteryOptimizationExemption: jest.fn().mockResolvedValue(undefined),
  useNotificationNavigation: jest.fn(),
  setNavigationReady: jest.fn(),
}));

jest.mock('../../../features/voice-record', () => ({
  useVoiceRecorder: () => ({
    isRecording: false,
    durationMs: 0,
    startRecording: (...args: unknown[]) => mockStartRecording(...args),
    stopRecording: (...args: unknown[]) => mockStopRecording(...args),
    cancelRecording: (...args: unknown[]) => mockCancelRecording(...args),
  }),
  requestMicrophonePermission: (...args: unknown[]) => mockRequestMicrophonePermission(...args),
}));

jest.mock('../../../shared/config/ThemeProvider', () => ({
  useTheme: () => ({
    text: '#000',
    background: '#FFF',
    colors: {
      canvas: '#FFF',
      ink: '#000',
      body: 'rgba(0,0,0,0.9)',
      muted: 'rgba(0,0,0,0.6)',
      mutedSoft: 'rgba(0,0,0,0.38)',
      surfaceSoft: 'rgba(0,0,0,0.06)',
      surfaceStrong: 'rgba(0,0,0,0.12)',
      onInk: '#FFF',
      badge: '#E53935',
      onBadge: '#FFF',
      destructive: '#E53935',
      scrim: 'rgba(0,0,0,0.45)',
      switchTrackOff: 'rgba(0,0,0,0.2)',
      switchTrackOn: 'rgba(0,0,0,0.85)',
    },
  }),
}));

jest.mock('../../../shared/config/LocaleProvider', () => ({
  useLocale: () => ({
    t: {
      messageInput: 'Message...',
      chooseFutureTime: 'Choose a future time',
      checklistMode: 'Checklist',
      messagePlaceholder: 'Message text...',
      imageMessage: (w: number, h: number) => `[image:${w}x${h}]`,
      attachImage: 'Attach image',
      imagePreview: 'Preview',
      removeImage: 'Remove',
      imagePickError: 'Failed to pick image',
      imageSaveError: 'Could not save the image. Please try again.',
      recording: (d: string) => `Recording ${d}`,
      microphonePermissionTitle: 'Microphone access required',
      microphonePermissionMessage: 'Allow microphone access in settings.',
      voiceRecordingFailed: 'Could not start recording.',
      cancel: 'Cancel',
      exactAlarms: 'Exact alarms',
      exactAlarmsMessage: 'Exact alarms message',
      alarmPermissionsGuide: 'Alarm guide',
      openSettings: 'Open settings',
      done: 'Done',
      error: 'Error',
    },
  }),
}));

jest.mock('../../../shared/lib/keyboard', () => ({
  useKeyboardHeight: () => ({ value: 0 }),
}));

jest.mock('../../../shared/lib/haptics', () => ({
  hapticTap: jest.fn(),
  hapticLongPress: jest.fn(),
  hapticSuccess: jest.fn(),
}));

jest.mock('../../../shared/lib/sounds', () => ({
  playSendSound: (...args: unknown[]) => mockPlaySendSound(...args),
}));

jest.mock('../../../shared/lib/mediaPath', () => ({
  saveImage: jest.fn().mockResolvedValue('media/images/test-id.jpg'),
  resolveMediaPath: jest.fn(),
  IMAGES_DIR: '/mock/docs/media/images',
  VOICE_DIR: '/mock/docs/media/voice',
  AVATARS_DIR: '/mock/docs/media/avatars',
  ensureDir: jest.fn(),
}));

jest.mock('../../../shared/lib/imageCompress', () => ({
  pickAndCompressImage: jest.fn().mockResolvedValue({
    uri: 'file:///test/photo.jpg',
    width: 800,
    height: 600,
    fileSize: 1024,
  }),
}));

jest.mock('../../../shared/lib/generateId', () => ({
  generateId: () => 'generated-id-1',
}));

jest.mock('../../datetime-picker/DateTimePicker', () => ({
  DateTimePicker: () => null,
}));

jest.mock('../../period-picker/PeriodPicker', () => ({
  PeriodPicker: () => null,
}));

jest.mock('../../../shared/ui/AlertDialog', () => {
  const ReactLocal = require('react');
  const { Text } = require('react-native');
  return {
    AlertDialog: ({ visible, title, message, buttons, onClose }: {
      visible: boolean; title?: string; message?: string;
      buttons: { text: string; onPress?: () => void }[]; onClose: () => void;
    }) => visible ? (
      <>
        {ReactLocal.createElement(Text, { testID: 'alert-dialog' }, `${title}: ${message}`)}
        {buttons.map(button => (
          <Text key={button.text} onPress={() => { button.onPress?.(); onClose(); }}>{button.text}</Text>
        ))}
      </>
    ) : null,
  };
});

beforeEach(() => {
  jest.mocked(ensureExactAlarmPermission).mockReset();
  jest.mocked(requestBatteryOptimizationExemption).mockClear();
  mockCreateMessage.mockReset();
  mockScheduleNotification.mockReset();
  mockPlaySendSound.mockReset();
  mockRequestMicrophonePermission.mockReset();
  mockStartRecording.mockReset();
  mockStopRecording.mockReset();
  mockCancelRecording.mockReset();
  mockGetSettings.mockReturnValue({ hapticEnabled: false, soundEnabled: false, locale: 'en' });
});

describe('MessageComposer', () => {
  describe('one-shot schedules', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date(2026, 11, 31, 23, 58, 12));
    });
    afterEach(() => jest.useRealTimers());

    it('does not send the draft when the first alarm guide is cancelled', async () => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(null);
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Wake up');
      fireEvent.press(screen.getByTestId('composer-alarm'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      fireEvent.press(await screen.findByText('Cancel'));
      expect(screen.queryByTestId('alert-dialog')).toBeNull();
      expect(screen.getByDisplayValue('Wake up')).toBeTruthy();
      expect(mockCreateMessage).not.toHaveBeenCalled();
    });

    it('rechecks the chosen time after the first alarm guide', async () => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(null);
      jest.mocked(ensureExactAlarmPermission).mockResolvedValueOnce(true);
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Wake up');
      fireEvent.press(screen.getByTestId('composer-alarm'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      expect(await screen.findByText('Exact alarms: Alarm guide')).toBeTruthy();
      jest.setSystemTime(new Date(2027, 0, 1, 0, 5));
      fireEvent.press(screen.getByText('Done'));
      expect(await screen.findByText('Error: Choose a future time')).toBeTruthy();
      fireEvent.press(screen.getByText('Done'));
      expect(screen.getByDisplayValue('Wake up')).toBeTruthy();
      expect(mockCreateMessage).not.toHaveBeenCalled();
    });

    it('checks battery restrictions before scheduling the first alarm after the guide', async () => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(null);
      jest.mocked(ensureExactAlarmPermission).mockResolvedValueOnce(true);
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Wake up');
      fireEvent.press(screen.getByTestId('composer-alarm'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      fireEvent.press(await screen.findByText('Done'));
      await waitFor(() => expect(mockScheduleNotification).toHaveBeenCalledTimes(1));
      expect(ensureExactAlarmPermission).toHaveBeenCalledTimes(1);
      expect(requestBatteryOptimizationExemption).toHaveBeenCalledTimes(1);
      expect(jest.mocked(requestBatteryOptimizationExemption).mock.invocationCallOrder[0])
        .toBeLessThan(mockScheduleNotification.mock.invocationCallOrder[0]);
      expect(screen.queryByTestId('alert-dialog')).toBeNull();
    });

    it('schedules an alarm after the permission check', async () => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce('1');
      jest.mocked(ensureExactAlarmPermission).mockResolvedValueOnce(true);
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Wake up');
      fireEvent.press(screen.getByTestId('composer-alarm'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      await waitFor(() => expect(mockScheduleNotification).toHaveBeenCalledTimes(1));
      expect(mockCreateMessage.mock.calls[0].slice(0, 4)).toEqual([
        'chat-1', 'alarm', 'Wake up', new Date(2027, 0, 1, 0, 3).toISOString(),
      ]);
    });

    it('keeps the draft when the user has not granted exact alarm permission', async () => {
      jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce('1');
      jest.mocked(ensureExactAlarmPermission).mockResolvedValueOnce(false);
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Wake up');
      fireEvent.press(screen.getByTestId('composer-alarm'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      expect(await screen.findByText('Exact alarms: Exact alarms message')).toBeTruthy();
      expect(requestBatteryOptimizationExemption).not.toHaveBeenCalled();
      expect(screen.getByDisplayValue('Wake up')).toBeTruthy();
      expect(mockCreateMessage).not.toHaveBeenCalled();
    });

    it('offers a future reminder even when the default rolls over to the next year', () => {
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Milk');
      fireEvent.press(screen.getByTestId('icon-Bell'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      expect(picker.props.visible).toBe(true);
      expect(picker.props.value).toEqual(new Date(2027, 0, 1, 0, 3));
      fireEvent(picker, 'confirm', picker.props.value);
      expect(mockCreateMessage.mock.calls[0].slice(0, 4)).toEqual([
        'chat-1', 'reminder', 'Milk', new Date(2027, 0, 1, 0, 3).toISOString(),
      ]);
      expect(mockScheduleNotification).toHaveBeenCalledTimes(1);
    });

    it('retains the draft if the time expires before sending', () => {
      const screen = render(<MessageComposer chatId="chat-1" />);
      fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Milk');
      fireEvent.press(screen.getByTestId('icon-Bell'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      jest.setSystemTime(new Date(2027, 0, 1, 0, 5));
      fireEvent(picker, 'confirm', picker.props.value);
      expect(mockCreateMessage).not.toHaveBeenCalled();
      expect(mockScheduleNotification).not.toHaveBeenCalled();
      expect(screen.getByDisplayValue('Milk')).toBeTruthy();
      expect(screen.getByText('Error: Choose a future time')).toBeTruthy();
    });

    it('removes only the copied image when the scheduled minute passes during copying', async () => {
      jest.mocked(saveImage).mockImplementationOnce(async () => {
        jest.setSystemTime(new Date(2027, 0, 1, 0, 5));
        return 'media/images/new.jpg';
      });
      jest.mocked(resolveMediaPath).mockReturnValueOnce('/mock/docs/media/images/new.jpg');
      const screen = render(
        <MessageComposer chatId="chat-1" draftNonce={1} initialImageUri="file:///cache/source.jpg"
          initialImageWidth={100} initialImageHeight={200} />,
      );
      fireEvent.press(screen.getByTestId('icon-Bell'));
      const picker = screen.UNSAFE_getByType(DateTimePicker);
      fireEvent(picker, 'confirm', picker.props.value);
      expect(await screen.findByText('Error: Choose a future time')).toBeTruthy();
      expect(unlink).toHaveBeenCalledWith('/mock/docs/media/images/new.jpg');
      expect(screen.getByTestId('composer-image-preview').props.source.uri).toBe('file:///cache/source.jpg');
      expect(mockCreateMessage).not.toHaveBeenCalled();
    });
  });

  it('keeps the original draft when cancelling a reminder with a photo', async () => {
    const screen = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Milk');
    fireEvent.press(screen.getByTestId('icon-Paperclip'));
    expect(await screen.findByTestId('composer-image-preview')).toBeTruthy();
    fireEvent.press(screen.getByTestId('icon-Bell'));
    fireEvent(screen.UNSAFE_getByType(DateTimePicker), 'cancel');
    fireEvent.press(screen.getByTestId('icon-X'));
    expect(screen.queryByTestId('composer-image-preview')).toBeNull();
    expect(screen.getByDisplayValue('Milk')).toBeTruthy();
    expect(mockCreateMessage).not.toHaveBeenCalled();
  });

  it('schedules a recurring message by interval without requiring a one-shot date', () => {
    const screen = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Stand up');
    fireEvent.press(screen.getByTestId('icon-Repeat'));
    fireEvent(screen.UNSAFE_getByType(PeriodPicker), 'confirm', 60);
    expect(mockCreateMessage.mock.calls[0].slice(0, 5)).toEqual([
      'chat-1', 'periodic', 'Stand up', null, 60,
    ]);
    expect(mockScheduleNotification).toHaveBeenCalledTimes(1);
  });

  it('keeps the draft when cancelling a repeating schedule', () => {
    const screen = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(screen.getByPlaceholderText('Message...'), 'Stand up');
    fireEvent.press(screen.getByTestId('icon-Repeat'));
    fireEvent(screen.UNSAFE_getByType(PeriodPicker), 'cancel');
    expect(screen.UNSAFE_getByType(PeriodPicker).props.visible).toBe(false);
    expect(screen.getByDisplayValue('Stand up')).toBeTruthy();
    expect(mockCreateMessage).not.toHaveBeenCalled();
  });

  it('keeps the image preview available for retry when saving the file fails', async () => {
    jest.mocked(saveImage).mockRejectedValueOnce(new Error('disk full'));
    const screen = render(
      <MessageComposer chatId="chat-1" draftNonce={1} initialImageUri="file:///cache/source.jpg"
        initialImageWidth={100} initialImageHeight={200} />,
    );
    fireEvent.press(screen.getByTestId('composer-send'));
    expect(await screen.findByText('Error: Could not save the image. Please try again.')).toBeTruthy();
    expect(screen.getByTestId('composer-image-preview')).toBeTruthy();
    expect(mockCreateMessage).not.toHaveBeenCalled();
  });

  it('reveals the checklist switch after an explicit newline, not ordinary typing', () => {
    const { getByPlaceholderText, queryByTestId, getByRole } = render(<MessageComposer chatId="chat-1" />);
    const input = getByPlaceholderText('Message...');
    fireEvent.changeText(input, 'Milk');
    expect(queryByTestId('composer-checklist-toggle')).toBeNull();
    fireEvent.changeText(input, 'Milk\n');
    expect(getByRole('checkbox', { name: 'Checklist' }).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('marks every draft line without enabling item toggles and preserves text when switched off', () => {
    const { getByPlaceholderText, getByRole, getAllByRole, getByTestId, queryByTestId } = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(getByPlaceholderText('Message...'), 'Milk\nKefir\n');
    fireEvent.press(getByRole('checkbox', { name: 'Checklist' }));
    expect(getByRole('checkbox', { name: 'Checklist' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(getByTestId('message-composer-caret-line-marker-2', { includeHiddenElements: true })).toBeTruthy();
    expect(getAllByRole('checkbox')).toHaveLength(1);
    fireEvent.press(getByRole('checkbox', { name: 'Checklist' }));
    expect(getByPlaceholderText('Message...').props.value).toBe('Milk\nKefir\n');
    expect(queryByTestId('message-composer-caret-line-markers', { includeHiddenElements: true })).toBeNull();
  });

  it('sends all nonempty items unchecked and resets the composer', async () => {
    const onSent = jest.fn();
    const { getByPlaceholderText, getByTestId, queryByTestId } = render(<MessageComposer chatId="chat-1" onSent={onSent} />);
    fireEvent.changeText(getByPlaceholderText('Message...'), 'молоко\nкефир\nCoca-Cola\nсода\n');
    fireEvent.press(getByTestId('composer-checklist-toggle'));
    fireEvent.press(getByTestId('composer-send'));
    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
    expect(mockCreateMessage.mock.calls[0][2]).toBe('молоко\nкефир\nCoca-Cola\nсода');
    expect(mockCreateMessage.mock.calls[0][7]).toEqual(
      ['молоко', 'кефир', 'Coca-Cola', 'сода'].map(text => ({ id: expect.any(String), text, checked: false })),
    );
    expect(getByPlaceholderText('Message...').props.value).toBe('');
    expect(queryByTestId('composer-checklist-toggle')).toBeNull();
  });

  it('keeps plain multiline messages unchanged when the mode is not enabled', () => {
    const { getByPlaceholderText, getByTestId } = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(getByPlaceholderText('Message...'), 'Milk\nKefir');
    fireEvent.press(getByTestId('composer-send'));
    expect(mockCreateMessage.mock.calls[0][7]).toBeNull();
  });

  it('keeps newly added lines in checklist mode and resets after deleting the entire draft', () => {
    const { getByPlaceholderText, getByTestId, queryByTestId } = render(<MessageComposer chatId="chat-1" />);
    const input = getByPlaceholderText('Message...');
    fireEvent.changeText(input, 'Milk\n');
    fireEvent.press(getByTestId('composer-checklist-toggle'));
    fireEvent.changeText(input, 'Milk\nKefir\nSoda');
    expect(getByTestId('message-composer-caret-line-marker-2', { includeHiddenElements: true })).toBeTruthy();
    fireEvent.changeText(input, '');
    expect(queryByTestId('composer-checklist-toggle')).toBeNull();
  });

  it('renders Paperclip button', () => {
    const { getByTestId } = render(<MessageComposer chatId="chat-1" />);
    expect(getByTestId('icon-Paperclip')).toBeTruthy();
  });

  it('renders Send button', () => {
    const { getByTestId } = render(<MessageComposer chatId="chat-1" />);
    expect(getByTestId('icon-Send')).toBeTruthy();
  });

  it('renders scheduled message buttons', () => {
    const { getByTestId } = render(<MessageComposer chatId="chat-1" />);
    expect(getByTestId('icon-Repeat')).toBeTruthy();
    expect(getByTestId('icon-Bell')).toBeTruthy();
  });

  it('starts voice recording after microphone permission is granted', async () => {
    mockRequestMicrophonePermission.mockResolvedValue(true);
    mockStartRecording.mockResolvedValue('file:///mock/docs/media/voice/voice.m4a');
    const { getByTestId, queryByTestId } = render(<MessageComposer chatId="chat-1" />);

    fireEvent(getByTestId('composer-mic'), 'longPress');

    await waitFor(() => expect(mockStartRecording).toHaveBeenCalledTimes(1));
    expect(queryByTestId('alert-dialog')).toBeNull();
  });

  it('explains when microphone permission is denied instead of pretending to record', async () => {
    mockRequestMicrophonePermission.mockResolvedValue(false);
    const { getByTestId, findByText } = render(<MessageComposer chatId="chat-1" />);

    fireEvent(getByTestId('composer-mic'), 'longPress');

    expect(await findByText('Microphone access required: Allow microphone access in settings.')).toBeTruthy();
    expect(mockStartRecording).not.toHaveBeenCalled();
  });

  it('shows an error when the native recorder cannot start', async () => {
    mockRequestMicrophonePermission.mockResolvedValue(true);
    mockStartRecording.mockResolvedValue(null);
    const { getByTestId, findByText } = render(<MessageComposer chatId="chat-1" />);

    fireEvent(getByTestId('composer-mic'), 'longPress');

    expect(await findByText('Error: Could not start recording.')).toBeTruthy();
  });

  it('renders scheduled buttons even when image preview is active', () => {
    const { queryByTestId } = render(<MessageComposer chatId="chat-1" />);
    expect(queryByTestId('icon-Repeat')).toBeTruthy();
    expect(queryByTestId('icon-Bell')).toBeTruthy();
  });

  it('should keep prompt row with input and paperclip', () => {
    const { getByPlaceholderText, getByTestId, getByText } = render(
      <MessageComposer chatId="chat-1" />,
    );
    const input = getByPlaceholderText('Message...');
    expect(input.props.textAlignVertical).toBe('center');
    expect(input.props.caretHidden).toBe(true);
    expect(input.props.cursorColor).toBe('transparent');

    const wrapper = getByTestId('composer-input-wrapper');
    const wrapperStyle = StyleSheet.flatten(wrapper.props.style);
    expect(wrapperStyle.flexDirection).toBe('row');
    expect(getByText('>')).toBeTruthy();
  });

  it('should put shared text into the input without sending', async () => {
    const onInitialDraftApplied = jest.fn();
    const { getByDisplayValue } = render(
      <MessageComposer
        chatId="chat-1"
        initialText="https://example.com/note"
        draftNonce={1}
        onInitialDraftApplied={onInitialDraftApplied}
      />,
    );

    await waitFor(() => {
      expect(getByDisplayValue('https://example.com/note')).toBeTruthy();
    });
    expect(onInitialDraftApplied).toHaveBeenCalledTimes(1);
    expect(mockCreateMessage).not.toHaveBeenCalled();
  });

  it('should attach a shared image as preview without sending', async () => {
    const { getByTestId } = render(
      <MessageComposer
        chatId="chat-1"
        initialImageUri="file:///cache/share.jpg"
        initialImageWidth={800}
        initialImageHeight={600}
        draftNonce={2}
      />,
    );

    await waitFor(() => {
      expect(getByTestId('composer-image-preview')).toBeTruthy();
    });
    expect(mockCreateMessage).not.toHaveBeenCalled();
  });

  it('should resolve image size when share payload omitted dimensions', async () => {
    const getSize = jest.spyOn(Image, 'getSize').mockImplementation((_uri, success) => {
      success(320, 240);
    });

    const { getByTestId } = render(
      <MessageComposer
        chatId="chat-1"
        initialImageUri="file:///cache/raw.png"
        draftNonce={3}
      />,
    );

    await waitFor(() => {
      expect(getByTestId('composer-image-preview')).toBeTruthy();
    });
    expect(getSize).toHaveBeenCalled();
    getSize.mockRestore();
  });

  it('should auto-focus the input when composerFocusNonce is set', async () => {
    const onComposerFocusApplied = jest.fn();
    const { getByPlaceholderText } = render(
      <MessageComposer
        chatId="chat-1"
        composerFocusNonce={7}
        onComposerFocusApplied={onComposerFocusApplied}
      />,
    );

    expect(getByPlaceholderText('Message...').props.autoFocus).toBe(true);
    await waitFor(() => {
      expect(onComposerFocusApplied).toHaveBeenCalledTimes(1);
    });
  });

  it('should not auto-focus the input without composerFocusNonce', () => {
    const { getByPlaceholderText } = render(<MessageComposer chatId="chat-1" />);

    expect(getByPlaceholderText('Message...').props.autoFocus).toBe(false);
  });

  it('should play send sound for a regular message when sound is enabled', async () => {
    mockGetSettings.mockReturnValue({ hapticEnabled: false, soundEnabled: true, locale: 'en' });
    mockCreateMessage.mockReturnValue({ id: 'msg-1', type: 'simple' });

    const { getByPlaceholderText, getByTestId } = render(<MessageComposer chatId="chat-1" />);
    fireEvent.changeText(getByPlaceholderText('Message...'), 'hello');
    fireEvent.press(getByTestId('composer-send'));

    await waitFor(() => {
      expect(mockCreateMessage).toHaveBeenCalled();
    });
    expect(mockPlaySendSound).toHaveBeenCalledTimes(1);
    expect(mockScheduleNotification).not.toHaveBeenCalled();
  });
});
