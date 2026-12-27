import React from 'react';
import { Dimensions, Modal } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { DateTimePicker } from '../DateTimePicker';
import { polarToCartesian } from '../circularMath';
import { makeGeometry } from '../geometry';

// Keep shared values stable across renders so changing a date doesn't reset the picker.
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const { View, Text } = require('react-native');
  return {
    __esModule: true,
    default: { View, Text, createAnimatedComponent: (component: unknown) => component },
    useSharedValue: (value: number) => useRef({ value }).current,
    useAnimatedStyle: () => ({}),
    withSpring: (value: number) => value,
    runOnJS: (fn: unknown) => fn,
  };
});

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  function gesture() {
    const handlers: Record<string, unknown> = {};
    const builder = {
      handlers,
      enabled: () => builder,
      activeOffsetX: () => builder,
      failOffsetY: () => builder,
      onEnd: (fn: unknown) => { handlers.onSwipe = fn; return builder; },
      onTouchesDown: (fn: unknown) => { handlers.onDown = fn; return builder; },
      onTouchesMove: (fn: unknown) => { handlers.onMove = fn; return builder; },
      onTouchesUp: (fn: unknown) => { handlers.onUp = fn; return builder; },
      onTouchesCancelled: (fn: unknown) => { handlers.onCancel = fn; return builder; },
    };
    return builder;
  }
  return {
    GestureHandlerRootView: View,
    Gesture: { Pan: gesture, Manual: gesture },
    GestureDetector: ({ gesture: detector, children }: { gesture: ReturnType<typeof gesture>; children: React.ReactNode }) =>
      <View testID={detector.handlers.onDown ? 'rings' : 'swipe'} {...detector.handlers}>{children}</View>,
  };
});

jest.mock('../../../shared/config', () => ({
  useTheme: () => ({
    text: '#000000',
    background: '#ffffff',
    colors: { muted: '#777777' },
  }),
  useLocale: () => ({
    locale: 'en',
    t: { today: 'Today', cancel: 'Cancel', done: 'Done', chooseFutureTime: 'Choose a future time' },
  }),
  getMonthLabels: () => Array.from({ length: 12 }, (_, index) => `M${index + 1}`),
  getFullMonthNames: () => Array.from({ length: 12 }, (_, index) => `Month ${index + 1}`),
  getWeekdayShort: () => 'Mon',
  monoWeight: () => ({ fontFamily: 'monospace' }),
}));

jest.mock('../../../shared/lib', () => ({
  hapticTap: jest.fn(),
  useReduceMotion: () => false,
}));
jest.mock('../../../entities/settings', () => ({
  getSettings: () => ({ hapticEnabled: false }),
}));
jest.mock('../Bezel', () => ({ Bezel: () => null }));
jest.mock('../TimeScroller', () => ({ TimeScroller: () => null }));
jest.mock('../YearPicker', () => ({
  YearPicker: () => null,
  MIN_YEAR: 2020,
  MAX_YEAR: 2035,
}));
jest.mock('../YearGridModal', () => ({ YearGridModal: () => null }));

describe('DateTimePicker', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 25, 12, 30, 20));
  });
  afterEach(() => jest.useRealTimers());

  function openPicker(value: Date) {
    const onConfirm = jest.fn();
    const screen = render(<DateTimePicker visible value={value} onConfirm={onConfirm} onCancel={jest.fn()} />);
    return { ...screen, onConfirm };
  }

  it('keeps the chosen clock time when returning to today', () => {
    const screen = openPicker(new Date(2027, 0, 1, 17, 15));
    fireEvent.press(screen.getByText('Today'));
    fireEvent.press(screen.getByText('Done'));
    expect(screen.onConfirm).toHaveBeenCalledWith(new Date(2026, 9, 25, 17, 15));
  });

  it.each([
    ['year', 0, new Date(2027, 9, 25, 12, 30)],
    ['month', 1, new Date(2026, 10, 25, 12, 30)],
    ['day', 2, new Date(2026, 9, 26, 12, 30)],
  ] as const)('accepts a future date after correcting the %s by swiping', (_, index, expected) => {
    const screen = openPicker(new Date(2026, 9, 25, 12, 30));
    fireEvent.press(screen.getByText('Done'));
    fireEvent(screen.getAllByTestId('swipe')[index], 'swipe', { translationX: -50, velocityX: 0 });
    expect(screen.queryByText('Choose a future time')).toBeNull();
    fireEvent.press(screen.getByText('Done'));
    expect(screen.onConfirm).toHaveBeenCalledWith(expected);
  });

  it.each([
    ['month', -30, new Date(2026, 10, 25, 12, 30)],
    ['day', -55, new Date(2026, 9, 26, 12, 30)],
  ] as const)('allows fixing a past time by rotating the %s ring', (ring, angle, expected) => {
    const screen = openPicker(new Date(2026, 9, 25, 12, 30));
    const geometry = makeGeometry(Math.min(Dimensions.get('window').width - 40, 312));
    const point = (degrees: number) => ({
      changedTouches: [polarToCartesian(geometry.cx, geometry.cx, geometry[ring].center, degrees)],
    });
    const manager = { activate: jest.fn(), end: jest.fn(), fail: jest.fn() };
    const rings = screen.getByTestId('rings');
    fireEvent(rings, 'down', point(0), manager);
    fireEvent(rings, 'move', point(angle));
    fireEvent(rings, 'up', {}, manager);
    fireEvent.press(screen.getByText('Done'));
    expect(screen.onConfirm).toHaveBeenCalledWith(expected);
  });

  it.each([29, 30])('keeps the picker open when 12:%i has already passed', minute => {
    const onConfirm = jest.fn();
    const screen = render(
      <DateTimePicker visible value={new Date(2026, 9, 25, 12, minute)} onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    fireEvent.press(screen.getByText('Done'));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Choose a future time')).toBeTruthy();
  });

  it('accepts a future time at the displayed minute', () => {
    const onConfirm = jest.fn();
    const screen = render(
      <DateTimePicker visible value={new Date(2026, 9, 25, 12, 31, 40)} onConfirm={onConfirm} onCancel={jest.fn()} />,
    );
    fireEvent.press(screen.getByText('Done'));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 9, 25, 12, 31));
  });

  it('should close immediately when Android requests modal back navigation', () => {
    const onCancel = jest.fn();
    const { UNSAFE_getByType } = render(
      <DateTimePicker
        visible
        value={new Date(2026, 9, 25, 12, 30)}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    act(() => {
      UNSAFE_getByType(Modal).props.onRequestClose();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
