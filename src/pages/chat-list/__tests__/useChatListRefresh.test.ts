import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { getScheduledMessages, type Message } from '../../../entities/message';
import { useMainTabs } from '../../../shared/navigation';
import { useChatListRefresh } from '../useChatListRefresh';

jest.mock('../../../entities/message', () => ({
  ...jest.requireActual('../../../entities/message'),
  getScheduledMessages: jest.fn(),
}));
jest.mock('../../../shared/navigation', () => ({
  CHAT_TAB_INDEX: 0,
  useMainTabs: jest.fn(),
}));

const start = '2026-12-26T15:00:00.000Z';
const reminder: Message = {
  id: 'm1', chatId: 'c1', type: 'reminder', body: 'Milk', enabled: true,
  scheduledAt: '2026-12-26T15:01:00.000Z', intervalMinutes: null, payload: null,
  createdAt: start, updatedAt: start,
};

describe('chat list delivery refresh', () => {
  let onState: (state: AppStateStatus) => void;
  const refresh = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(start));
    refresh.mockClear();
    jest.mocked(useMainTabs).mockReturnValue({
      activeIndex: 0, tabSwipeEnabled: true, setNestedStackOpen: jest.fn(),
    });
    jest.mocked(getScheduledMessages).mockReset().mockReturnValue([]);
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
      onState = handler;
      return { remove: jest.fn() };
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('updates at the first due time and then at the next one without polling', () => {
    const alarm: Message = { ...reminder, type: 'alarm', scheduledAt: '2026-12-26T15:02:00.000Z' };
    jest.mocked(getScheduledMessages).mockReturnValueOnce([alarm, reminder]).mockReturnValueOnce([alarm]);
    renderHook(() => useChatListRefresh(refresh));
    act(() => jest.advanceTimersByTime(59_999));
    expect(refresh).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(1));
    expect(refresh).toHaveBeenCalledTimes(2);
    act(() => jest.advanceTimersByTime(60_000));
    expect(refresh).toHaveBeenCalledTimes(3);
    act(() => jest.advanceTimersByTime(3_600_000));
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('uses the original periodic schedule even after reopening the list between repeats', () => {
    jest.setSystemTime(new Date('2026-12-26T15:09:00.000Z'));
    jest.mocked(getScheduledMessages).mockReturnValue([
      { ...reminder, type: 'periodic', scheduledAt: null, intervalMinutes: 5 },
    ]);
    renderHook(() => useChatListRefresh(refresh));
    act(() => jest.advanceTimersByTime(60_000));
    expect(refresh).toHaveBeenCalledTimes(2);
    act(() => jest.advanceTimersByTime(300_000));
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('pauses in the background and refreshes on resume', () => {
    jest.mocked(getScheduledMessages).mockReturnValueOnce([reminder]);
    renderHook(() => useChatListRefresh(refresh));
    act(() => onState('background'));
    act(() => jest.advanceTimersByTime(90_000));
    expect(refresh).toHaveBeenCalledTimes(1);
    act(() => onState('active'));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does not refresh the list on another tab', () => {
    jest.mocked(useMainTabs).mockReturnValue({
      activeIndex: 1, tabSwipeEnabled: true, setNestedStackOpen: jest.fn(),
    });
    renderHook(() => useChatListRefresh(refresh));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('cancels a pending update when leaving the list', () => {
    jest.mocked(getScheduledMessages).mockReturnValueOnce([reminder]);
    const screen = renderHook(() => useChatListRefresh(refresh));
    screen.unmount();
    act(() => jest.advanceTimersByTime(60_000));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
