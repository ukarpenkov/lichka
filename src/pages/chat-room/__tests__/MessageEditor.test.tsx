import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import type { Message } from '../../../entities/message';
import { MessageEditor } from '../MessageEditor';

jest.mock('../../../shared/ui/KeyboardInsetsNative', () => ({ InsetsProbe: 'KeyboardInsetsProbe' }));
jest.mock('../../../widgets/datetime-picker', () => ({
  DateTimePicker: ({ visible, onConfirm }: { visible: boolean; onConfirm: (date: Date) => void }) => {
    const { Text } = require('react-native');
    return visible ? <Text onPress={() => onConfirm(new Date(Date.now() + 60_000))}>In a minute</Text> : null;
  },
}));
jest.mock('../../../widgets/period-picker', () => ({ PeriodPicker: () => null }));
jest.mock('../../../shared/lib', () => ({ hapticTap: jest.fn() }));

function openEditor(overrides: Partial<Message> = {}) {
  const message: Message = {
    id: 'm1', chatId: 'c1', type: 'simple', body: 'Milk', payload: null,
    enabled: false, scheduledAt: null, intervalMinutes: null,
    createdAt: '2026-01-01T10:00:00.000Z', updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
  const onSave = jest.fn();
  const onClose = jest.fn();
  const screen = render(<MessageEditor visible message={message} onSave={onSave} onClose={onClose} />);
  return { ...screen, message, onSave, onClose };
}

describe('MessageEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-02T10:00:00.000Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('focuses the caption when the window gains focus and keeps the draft on refresh', () => {
    const screen = openEditor({ type: 'image', payload: '{"uri":"media/images/picture.jpg"}' });
    const input = screen.UNSAFE_getByType(TextInput);
    expect(input.props.autoFocus).toBeFalsy();
    expect(input.instance.focus).not.toHaveBeenCalled();

    const probe = screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true });
    fireEvent(probe, 'keyboardWindowFocus');
    expect(input.instance.focus).toHaveBeenCalledTimes(1);
    fireEvent.changeText(screen.getByDisplayValue('Milk'), 'Bread');
    screen.rerender(
      <MessageEditor visible message={{ ...screen.message }} onSave={screen.onSave} onClose={screen.onClose} />,
    );
    fireEvent(probe, 'keyboardWindowFocus');
    expect(screen.getByDisplayValue('Bread')).toBeTruthy();
    expect(input.instance.focus).toHaveBeenCalledTimes(1);
  });

  it('discards unsaved edits and focuses the original text again when reopened', () => {
    const screen = openEditor();
    const props = { message: screen.message, onSave: screen.onSave, onClose: screen.onClose };
    fireEvent(screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true }), 'keyboardWindowFocus');
    fireEvent.changeText(screen.getByDisplayValue('Milk'), 'Draft');
    screen.rerender(<MessageEditor {...props} visible={false} />);
    screen.rerender(<MessageEditor {...props} visible />);
    expect(screen.getByDisplayValue('Milk')).toBeTruthy();
    const focus = screen.UNSAFE_getByType(TextInput).instance.focus;
    focus.mockClear();
    fireEvent(screen.getByTestId('keyboard-insets-probe', { includeHiddenElements: true }), 'keyboardWindowFocus');
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it.each(['', '  \n '])('prevents saving an empty text message (%j)', body => {
    const { getByDisplayValue, getByText, onSave, onClose } = openEditor();
    fireEvent.changeText(getByDisplayValue('Milk'), body);
    expect(getByText('Save')).toBeDisabled();
    fireEvent.press(getByText('Save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('lets the user remove the caption of an attached image', () => {
    const { getByDisplayValue, getByText, onSave } = openEditor({
      type: 'image', payload: '{"uri":"media/images/picture.jpg"}',
    });
    fireEvent.changeText(getByDisplayValue('Milk'), '');
    fireEvent.press(getByText('Save'));
    expect(onSave).toHaveBeenCalledWith({ body: '' });
  });

  it('allows text corrections on delivered reminders without rescheduling', () => {
    const { getByDisplayValue, getByText, onSave } = openEditor({
      type: 'reminder', scheduledAt: '2026-01-01T10:00:00.000Z',
    });
    fireEvent.changeText(getByDisplayValue('Milk'), 'Bread');
    fireEvent.press(getByText('Save'));
    expect(onSave).toHaveBeenCalledWith({ body: 'Bread' });
  });

  it('keeps the editor open if a newly selected time has already passed, then accepts a future time', () => {
    const { getByText, onSave, onClose } = openEditor({
      type: 'alarm', scheduledAt: '2026-01-01T10:00:00.000Z',
    });
    fireEvent.press(getByText('Change'));
    fireEvent.press(getByText('In a minute'));
    jest.setSystemTime(new Date('2026-01-02T10:01:00.000Z'));
    fireEvent.press(getByText('Save'));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(getByText('Choose a future time')).toBeTruthy();

    fireEvent.press(getByText('Change'));
    fireEvent.press(getByText('In a minute'));
    fireEvent.press(getByText('Save'));
    expect(onSave).toHaveBeenCalledWith({ scheduledAt: '2026-01-02T10:02:00.000Z' });
  });
});
