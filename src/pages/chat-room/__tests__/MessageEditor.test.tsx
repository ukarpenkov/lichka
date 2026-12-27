import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import type { Message } from '../../../entities/message';
import { MessageEditor } from '../MessageEditor';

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
  return { ...screen, onSave, onClose };
}

describe('MessageEditor', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-02T10:00:00.000Z'));
  });
  afterEach(() => jest.useRealTimers());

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
