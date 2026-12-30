import { renderHook } from '@testing-library/react-native';
import { updateMessage, type Message } from '../../../entities/message';
import { cancelNotification, scheduleNotification } from '../../notifications';
import { useEditMessage } from '../useEditMessage';

jest.mock('../../../entities/message', () => ({ updateMessage: jest.fn() }));
jest.mock('../../notifications', () => ({
  cancelNotification: jest.fn(),
  scheduleNotification: jest.fn(),
}));

const reminder: Message = {
  id: 'm1', chatId: 'c1', type: 'reminder', body: 'Milk', payload: null,
  enabled: true, scheduledAt: '2026-01-03T08:00:00.000Z', intervalMinutes: null,
  createdAt: '2026-01-03T08:00:00.000Z', updatedAt: '2026-01-03T08:00:00.000Z',
};

beforeEach(() => jest.resetAllMocks());

it.each(['simple', 'image'] as const)('saves edits to %s without touching notifications', type => {
  const message = { ...reminder, type, enabled: false, scheduledAt: null };
  const saved = { ...message, body: 'Bread' };
  jest.mocked(updateMessage).mockReturnValue(saved);
  const { result } = renderHook(useEditMessage);
  expect(result.current.saveEdit(message, { body: 'Bread' })).toEqual(saved);
  expect(updateMessage).toHaveBeenCalledWith(message.id, { body: 'Bread' });
  expect(cancelNotification).not.toHaveBeenCalled();
  expect(scheduleNotification).not.toHaveBeenCalled();
});

it('keeps the existing alarm if the write fails', () => {
  jest.mocked(updateMessage).mockImplementation(() => { throw new Error('Storage full'); });
  const { result } = renderHook(useEditMessage);
  expect(() => result.current.saveEdit(reminder, { body: 'Bread' })).toThrow('Storage full');
  expect(cancelNotification).not.toHaveBeenCalled();
  expect(scheduleNotification).not.toHaveBeenCalled();
});

it('does not change notifications for a missing message', () => {
  jest.mocked(updateMessage).mockReturnValue(null);
  const { result } = renderHook(useEditMessage);
  expect(result.current.saveEdit(reminder, { body: 'Bread' })).toBeNull();
  expect(cancelNotification).not.toHaveBeenCalled();
  expect(scheduleNotification).not.toHaveBeenCalled();
});

it.each(['reminder', 'alarm'] as const)('reactivates a delivered %s only after the new date is saved', type => {
  const delivered = { ...reminder, type, enabled: false };
  const scheduledAt = '2026-01-04T08:00:00.000Z';
  const saved = { ...delivered, enabled: true, scheduledAt };
  jest.mocked(updateMessage).mockReturnValue(saved);
  const { result } = renderHook(useEditMessage);
  result.current.saveEdit(delivered, { scheduledAt });
  expect(cancelNotification).toHaveBeenCalledWith(delivered.id);
  expect(scheduleNotification).toHaveBeenCalledWith(saved);
  expect(jest.mocked(updateMessage).mock.invocationCallOrder[0])
    .toBeLessThan(jest.mocked(cancelNotification).mock.invocationCallOrder[0]);
});

describe('text corrections around the delivery time', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(reminder.scheduledAt!));
  });
  afterEach(() => jest.useRealTimers());

  it.each(['reminder', 'alarm'] as const)('leaves a snoozed %s intact when correcting its history entry', type => {
    const delivered = { ...reminder, type, enabled: false };
    const saved = { ...delivered, body: 'Bread' };
    jest.mocked(updateMessage).mockReturnValue(saved);
    const { result } = renderHook(useEditMessage);
    expect(result.current.saveEdit(delivered, { body: 'Bread' })).toEqual(saved);
    expect(cancelNotification).not.toHaveBeenCalled();
    expect(scheduleNotification).not.toHaveBeenCalled();
  });

  it('preserves a signal that became due while the editor was open, before the next database refresh', () => {
    jest.mocked(updateMessage).mockReturnValue({ ...reminder, body: 'Bread' });
    const { result } = renderHook(useEditMessage);
    result.current.saveEdit(reminder, { body: 'Bread' });
    expect(cancelNotification).not.toHaveBeenCalled();
    expect(scheduleNotification).not.toHaveBeenCalled();
  });

  it('updates the text of an upcoming alarm at its original time', () => {
    const alarm = { ...reminder, type: 'alarm' as const, scheduledAt: '2026-01-03T08:01:00.000Z' };
    const saved = { ...alarm, body: 'Bread' };
    jest.mocked(updateMessage).mockReturnValue(saved);
    const { result } = renderHook(useEditMessage);
    result.current.saveEdit(alarm, { body: 'Bread' });
    expect(scheduleNotification).toHaveBeenCalledWith(saved);
  });
});

it('still cancels the existing signal when explicitly removing its time', () => {
  jest.mocked(updateMessage).mockReturnValue({ ...reminder, scheduledAt: null, enabled: false });
  const { result } = renderHook(useEditMessage);
  result.current.saveEdit(reminder, { scheduledAt: null });
  expect(cancelNotification).toHaveBeenCalledWith(reminder.id);
  expect(scheduleNotification).not.toHaveBeenCalled();
});

it('replaces a periodic notification using the saved interval', () => {
  const message: Message = { ...reminder, type: 'periodic', scheduledAt: null, intervalMinutes: 5 };
  const saved = { ...message, intervalMinutes: 10 };
  jest.mocked(updateMessage).mockReturnValue(saved);
  const { result } = renderHook(useEditMessage);
  result.current.saveEdit(message, { intervalMinutes: 10 });
  expect(cancelNotification).toHaveBeenCalledWith(message.id);
  expect(scheduleNotification).toHaveBeenCalledWith(saved);
});
