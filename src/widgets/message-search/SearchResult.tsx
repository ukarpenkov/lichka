import React from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AnimatedPressable, Text } from '../../shared/ui';
import { listRow, useTheme } from '../../shared/config';

export type SearchResultPressableProps = {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

export function SearchResultPressable({
  onPress,
  style,
  children,
}: SearchResultPressableProps) {
  const { colors } = useTheme();

  return (
    <AnimatedPressable
      scaleTo={1}
      pressStyle={{ backgroundColor: colors.surfaceSoft }}
      style={[styles.resultItem, style]}
      onPress={onPress}
      {...(Platform.OS === 'android'
        ? { android_ripple: { color: colors.surfaceSoft } }
        : {})}>
      {children}
    </AnimatedPressable>
  );
}

export function SearchEmptyResult({ label }: { label: string }) {
  return (
    <View style={styles.emptyResult}>
      <Text variant="body-sm" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  resultItem: {
    paddingHorizontal: listRow.chat.paddingHorizontal,
    paddingVertical: listRow.chat.paddingVertical,
  },
  emptyResult: {
    paddingTop: 40,
    alignItems: 'center',
  },
});
