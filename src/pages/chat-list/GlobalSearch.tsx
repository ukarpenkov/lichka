import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FlatList, StyleSheet, View, type TextInput } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Text, HighlightedBody } from '../../shared/ui';
import {
  useLocale,
  formatShortMonth,
  formatTime,
  isToday,
  fonts,
} from '../../shared/config';
import { type SearchResult } from '../../entities/message';
import { hapticTap, useMessageSearch } from '../../shared/lib';
import {
  SearchEmptyResult,
  SearchOverlayLayout,
  SearchResultPressable,
} from '../../widgets/message-search';
import type { ChatStackParamList } from '../../shared/navigation';

type Nav = NativeStackNavigationProp<ChatStackParamList, 'ChatList'>;

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function GlobalSearch({ visible, onClose }: Props) {
  const navigation = useNavigation<Nav>();
  const { t, locale } = useLocale();
  const [query, setQuery] = useState('');
  const results = useMessageSearch(query, { resetWhen: !visible });
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
    }
  }, [visible]);

  const handleSelect = useCallback(
    (item: SearchResult) => {
      hapticTap();
      onClose();
      navigation.navigate('ChatRoom', {
        chatId: item.chat_id,
        messageId: item.id,
      });
    },
    [navigation, onClose],
  );

  const formatStamp = useCallback((iso: string) => {
    const d = new Date(iso);
    const time = formatTime(iso);
    if (isToday(d)) return time;
    const month = formatShortMonth(d, locale);
    return `${d.getDate()} ${month}, ${time}`;
  }, [locale]);

  if (!visible) return null;

  return (
    <SearchOverlayLayout
      value={query}
      onChangeText={setQuery}
      placeholder={t.searchMessages}
      onClose={onClose}
      inputRef={inputRef}
      autoFocus
      inputStyle={styles.inputFont}
      zIndex={10}>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SearchResultPressable
            style={styles.resultGap}
            onPress={() => handleSelect(item)}>
            <HighlightedBody text={item.highlighted} />
            <View style={styles.resultMeta}>
              <Text variant="body-sm" tone="muted" numberOfLines={1} style={styles.metaChat}>
                {item.chat_title}
              </Text>
              <Text variant="body-sm" tone="mutedSoft">
                {formatStamp(item.created_at)}
              </Text>
            </View>
          </SearchResultPressable>
        )}
        ListEmptyComponent={
          query.trim() ? <SearchEmptyResult label={t.nothingFound} /> : null
        }
        keyboardShouldPersistTaps="handled"
      />
    </SearchOverlayLayout>
  );
}

const styles = StyleSheet.create({
  inputFont: {
    fontFamily: fonts.regular,
  },
  resultGap: {
    gap: 4,
  },
  resultMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  metaChat: {
    flex: 1,
  },
});
