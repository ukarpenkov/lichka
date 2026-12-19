import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { useReduceMotion } from '../useReduceMotion';

describe('useReduceMotion', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should share one native subscription between consumers and broadcast changes', async () => {
    let changeListener: ((enabled: boolean) => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockImplementation(((event: string, listener: (enabled: boolean) => void) => {
        if (event === 'reduceMotionChanged') {
          changeListener = listener;
        }
        return { remove };
      }) as unknown as typeof AccessibilityInfo.addEventListener);

    const first = renderHook(() => useReduceMotion());
    const second = renderHook(() => useReduceMotion());

    expect(AccessibilityInfo.addEventListener).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
    });

    expect(first.result.current).toBe(true);
    expect(second.result.current).toBe(true);

    act(() => {
      changeListener?.(false);
    });

    expect(first.result.current).toBe(false);
    expect(second.result.current).toBe(false);

    first.unmount();
    expect(remove).not.toHaveBeenCalled();
    second.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
