import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Image, ScrollView, TextInput } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import { createChat, updateChat } from '../../../entities/chat';
import { base64ToBytes, getThemeTintedAvatarDataUri } from '../../../features/pixel-avatar';
import { ChatForm } from '../ChatForm';

jest.mock('react-native/Libraries/Utilities/Platform', () => ({
  __esModule: true,
  default: { OS: 'android', select: (values: Record<string, unknown>) => values.android ?? values.default },
}));
jest.mock('react-native/Libraries/ReactNative/requireNativeComponent', () => ({
  __esModule: true, default: () => 'KeyboardInsetsProbe',
}));
jest.mock('../../../shared/config', () => ({
  useTheme: () => ({ text: '#0f0', background: '#000' }),
  useLocale: () => ({ t: { newChat: 'New chat', editChat: 'Edit chat', save: 'Save', create: 'Create', chatNamePlaceholder: 'Chat name', photo: 'Photo', icon: 'Icon' } }),
  monoWeight: () => ({}),
}));
jest.mock('../../../shared/ui', () => {
  const ReactModule = require('react');
  const { Text, Pressable } = require('react-native');
  return {
    Text,
    Input: require('../../../shared/ui/Input').Input,
    Button: ({ title, ...props }: { title: string }) => ReactModule.createElement(
      Pressable, props, ReactModule.createElement(Text, null, title),
    ),
    AlertDialog: () => null,
    useAlertDialog: () => ({
      show: jest.fn(),
      dialogProps: { visible: false, onClose: jest.fn() },
    }),
    KeyboardAwareView: require('../../../shared/ui/KeyboardAwareView').KeyboardAwareView,
  };
});
jest.mock('../../../shared/lib', () => ({
  generateId: () => 'new-chat',
  resolveMediaPath: (path: string) => '/docs/' + path,
  saveAvatarPng: async (_mask: string, id: string) => 'media/avatars/' + id + '.png',
}));
jest.mock('../../../entities/chat', () => ({ createChat: jest.fn(), updateChat: jest.fn() }));
jest.mock('react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  copyFile: jest.fn(),
  exists: jest.fn().mockResolvedValue(true),
  readFile: jest.fn().mockResolvedValue('resized'),
  unlink: jest.fn(),
}));
jest.mock('../../../features/pixel-avatar', () => ({
  isThemePixelFileAvatar: (path: string) => path.endsWith('.png'),
  getThemeTintedAvatarDataUri: jest.fn().mockResolvedValue('tinted-avatar'),
  base64ToBytes: jest.fn(() => new Uint8Array([0])),
  createThemePixelAvatarFromBytes: () => ({ maskDataUri: 'mask' }),
  recolorThemePixelAvatarFromBase64: () => ({ dataUri: 'new-avatar' }),
}));
jest.mock('../IconGrid', () => ({
  IconGrid: ({ onSelect }: { onSelect: (id: string) => void }) => {
    const { Text } = require('react-native');
    return <Text onPress={() => onSelect('pet-animals-cat')}>Cat</Text>;
  },
}));

const chat = {
  id: 'one', title: 'Saved', avatarPath: null, isSystem: false,
  createdAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-01T10:00:00.000Z',
};

beforeEach(() => jest.clearAllMocks());

it.each([null, chat])('focuses the title only after the form opens for %j', editChat => {
  const screen = render(<ChatForm visible editChat={editChat} onSaved={jest.fn()} onClose={jest.fn()} />);
  const input = screen.UNSAFE_getByType(TextInput);
  expect(input.props.value).toBe(editChat?.title ?? '');
  expect(input.props.autoFocus).toBeFalsy();
  expect(input.instance.focus).not.toHaveBeenCalled();
  const probe = screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true });
  fireEvent(probe, 'keyboardWindowFocus');
  fireEvent(probe, 'keyboardWindowFocus');
  expect(input.instance.focus).toHaveBeenCalledTimes(1);
});

it('preserves a new title when the chat is refreshed while editing', async () => {
  const props = { onSaved: jest.fn(), onClose: jest.fn() };
  const screen = render(<ChatForm {...props} visible editChat={chat} />);
  fireEvent.changeText(screen.getByDisplayValue('Saved'), 'Travel');
  screen.rerender(<ChatForm {...props} visible editChat={{ ...chat }} />);
  expect(screen.getByDisplayValue('Travel')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText('Save')); });
  expect(updateChat).toHaveBeenCalledWith('one', { title: 'Travel', avatarPath: null });
});

it('starts with the saved name after cancel or when changing chats', () => {
  const props = { onSaved: jest.fn(), onClose: jest.fn() };
  const screen = render(<ChatForm {...props} visible editChat={chat} />);
  fireEvent.changeText(screen.getByDisplayValue('Saved'), 'Draft');
  screen.rerender(<ChatForm {...props} visible={false} editChat={chat} />);
  screen.rerender(<ChatForm {...props} visible editChat={chat} />);
  expect(screen.getByDisplayValue('Saved')).toBeTruthy();
  screen.rerender(<ChatForm {...props} visible editChat={{ ...chat, id: 'two', title: 'Trips' }} />);
  expect(screen.getByDisplayValue('Trips')).toBeTruthy();
});

it('preserves the icon picker and selected icon across refreshes without reopening the keyboard', async () => {
  const props = { onSaved: jest.fn(), onClose: jest.fn() };
  const current = { ...chat, avatarPath: 'transportation-plane' };
  const screen = render(<ChatForm {...props} visible editChat={current} />);
  const probe = screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true });
  fireEvent(probe, 'keyboardWindowFocus');
  fireEvent.press(screen.getByTestId('icon-Pixel'));
  screen.rerender(<ChatForm {...props} visible editChat={{ ...current }} />);
  fireEvent.press(screen.getByText('Cat'));
  screen.rerender(<ChatForm {...props} visible editChat={{ ...current }} />);
  fireEvent(probe, 'keyboardWindowFocus');
  expect(screen.UNSAFE_getByType(TextInput).instance.focus).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.press(screen.getByText('Save')); });
  expect(updateChat).toHaveBeenCalledWith(chat.id, { title: chat.title, avatarPath: 'pet-animals-cat' });
});

it('does not reload an unchanged photo or overwrite the draft during a refresh', async () => {
  const props = { onSaved: jest.fn(), onClose: jest.fn() };
  const current = { ...chat, avatarPath: 'media/avatars/one.png' };
  const screen = render(<ChatForm {...props} visible editChat={current} />);
  await screen.findByDisplayValue(chat.title);
  fireEvent.changeText(screen.getByDisplayValue(chat.title), 'Books');
  screen.rerender(<ChatForm {...props} visible editChat={{ ...current }} />);
  expect(screen.UNSAFE_getByType(Image).props.source.uri).toBe('tinted-avatar');
  expect(getThemeTintedAvatarDataUri).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.press(screen.getByText('Save')); });
  expect(updateChat).toHaveBeenCalledWith(chat.id, { title: 'Books', avatarPath: current.avatarPath });
});

it.each(['file:///tmp/avatar.jpg', '/tmp/avatar.jpg', 'content://photos/avatar'])(
  'keeps the selected photo from %s when the edited chat refreshes', async uri => {
    const props = { onSaved: jest.fn(), onClose: jest.fn() };
    const screen = render(<ChatForm {...props} visible editChat={chat} />);
    fireEvent.press(screen.getByText('Photo'));
    await act(async () => {
      jest.mocked(launchImageLibrary).mock.calls[0][1]?.({ assets: [{ uri, base64: 'original' }] });
    });
    screen.rerender(<ChatForm {...props} visible editChat={{ ...chat }} />);
    expect(base64ToBytes).toHaveBeenCalledWith('resized');
    expect(screen.UNSAFE_getByType(Image).props.source.uri).toBe('new-avatar');
    await act(async () => { fireEvent.press(screen.getByText('Save')); });
    expect(updateChat).toHaveBeenCalledWith(chat.id, { title: chat.title, avatarPath: 'media/avatars/one.png' });
  },
);

it('uses picker data when the temporary file vanished and saves it with the new chat', async () => {
  jest.mocked(RNFS.exists).mockResolvedValueOnce(false);
  const screen = render(<ChatForm visible onSaved={jest.fn()} onClose={jest.fn()} />);
  fireEvent.changeText(screen.getByPlaceholderText('Chat name'), 'Books');
  fireEvent.press(screen.getByText('Photo'));
  await act(async () => {
    jest.mocked(launchImageLibrary).mock.calls[0][1]?.({
      assets: [{ uri: 'file:///tmp/gone.jpg', base64: 'original' }],
    });
  });
  expect(base64ToBytes).toHaveBeenCalledWith('original');
  await act(async () => { fireEvent.press(screen.getByText('Create')); });
  expect(createChat).toHaveBeenCalledWith('Books', 'media/avatars/new-chat.png', { id: 'new-chat' });
});

it('retains the original photo and title when the picker is cancelled', async () => {
  const current = { ...chat, avatarPath: 'media/avatars/one.jpg' };
  const screen = render(<ChatForm visible editChat={current} onSaved={jest.fn()} onClose={jest.fn()} />);
  fireEvent.press(screen.UNSAFE_getByType(Image));
  act(() => { jest.mocked(launchImageLibrary).mock.calls[0][1]?.({ didCancel: true }); });
  await act(async () => { fireEvent.press(screen.getByText('Save')); });
  expect(updateChat).toHaveBeenCalledWith(chat.id, { title: chat.title, avatarPath: current.avatarPath });
});

it('keeps the create action outside scrolling content and saves the draft above the keyboard', async () => {
  const onSaved = jest.fn();
  const onClose = jest.fn();
  const screen = render(<ChatForm visible onClose={onClose} onSaved={onSaved} />);
  fireEvent.changeText(screen.getByPlaceholderText('Chat name'), 'Keyboard test');
  fireEvent(screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true }),
    'keyboardOverlap', { nativeEvent: { overlap: 320 } });

  // Saving stays fixed; only avatar and name need to scroll on a short viewport.
  const scroll = screen.UNSAFE_getByType(ScrollView);
  expect(scroll.findAllByProps({ children: 'Create' })).toHaveLength(0);
  expect(screen.getByPlaceholderText('Chat name').props.value).toBe('Keyboard test');
  await act(async () => { fireEvent.press(screen.getByText('Create')); });
  expect(createChat).toHaveBeenCalledWith('Keyboard test', null);
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});
