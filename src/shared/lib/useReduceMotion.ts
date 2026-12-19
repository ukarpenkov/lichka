import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

type Listener = (enabled: boolean) => void;

let reduceMotionEnabled = false;
let nativeSubscription: { remove(): void } | null = null;
const listeners = new Set<Listener>();

function updateReduceMotion(enabled: boolean): void {
  reduceMotionEnabled = enabled;
  listeners.forEach((listener) => listener(enabled));
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);

  if (!nativeSubscription) {
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      updateReduceMotion,
    );
    nativeSubscription = subscription;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (nativeSubscription === subscription) {
          updateReduceMotion(enabled);
        }
      })
      .catch(() => {});
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && nativeSubscription) {
      nativeSubscription.remove();
      nativeSubscription = null;
      reduceMotionEnabled = false;
    }
  };
}

/**
 * Shared Reduce Motion preference: one native subscription for the whole app
 * instead of one per mounted component (e.g. every chat message row).
 */
export function useReduceMotion(): boolean {
  const [enabled, setEnabled] = useState(reduceMotionEnabled);

  useEffect(() => {
    setEnabled(reduceMotionEnabled);
    return subscribe(setEnabled);
  }, []);

  return enabled;
}
