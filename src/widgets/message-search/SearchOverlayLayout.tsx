import React, { useCallback, type RefObject } from 'react';
import {
  BackHandler,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, { FadeOut, SlideInDown } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';

import { IconButton, KeyboardAwareView } from '../../shared/ui';
import { CHAT_TAB_INDEX, useMainTabs } from '../../shared/navigation';
import { X } from '../../shared/ui/pixel';
import { radii, spacing, useTheme } from '../../shared/config';

export type SearchOverlayLayoutProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onClose: () => void;
  inputRef?: RefObject<TextInput | null>;
  autoFocus?: boolean;
  inputStyle?: StyleProp<TextStyle>;
  /** Overlay stacking above page content. */
  zIndex?: number;
  elevation?: number;
  /** Extra top padding, e.g. safe-area inset. */
  paddingTop?: number;
  children: React.ReactNode;
};

export function SearchOverlayLayout({
  value,
  onChangeText,
  placeholder,
  onClose,
  inputRef,
  autoFocus,
  inputStyle,
  zIndex,
  elevation,
  paddingTop,
  children,
}: SearchOverlayLayoutProps) {
  const { colors } = useTheme();
  const { activeIndex } = useMainTabs();

  useFocusEffect(
    useCallback(() => {
      if (activeIndex !== CHAT_TAB_INDEX) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => subscription.remove();
    }, [activeIndex, onClose]),
  );

  return (
    <Animated.View
      entering={SlideInDown.duration(200).springify().damping(20).stiffness(200)}
      exiting={FadeOut.duration(150)}
      style={[
        styles.container,
        { backgroundColor: colors.canvas },
        paddingTop !== undefined ? { paddingTop } : null,
        zIndex !== undefined ? { zIndex } : null,
        elevation !== undefined ? { elevation } : null,
      ]}>
      <KeyboardAwareView style={styles.keyboardArea}>
        <View style={styles.inputRow}>
          <TextInput
            ref={inputRef}
            autoFocus={autoFocus}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.mutedSoft}
            style={[
              styles.input,
              { color: colors.ink, backgroundColor: colors.surfaceSoft },
              inputStyle,
            ]}
            textAlignVertical="center"
            returnKeyType="search"
            autoCorrect={false}
          />
          <IconButton icon={X} size={24} onPress={onClose} />
        </View>
        {children}
      </KeyboardAwareView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  keyboardArea: { flex: 1 },
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: spacing.gutter,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 16,
    ...(Platform.OS === 'android' ? { includeFontPadding: false } : {}),
  },
});
