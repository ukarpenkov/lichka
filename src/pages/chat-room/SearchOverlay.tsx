import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { FlatList, Platform, StyleSheet, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, HighlightedBody } from '../../shared/ui';
import { useLocale, formatTime } from '../../shared/config';
import { useMessageSearch } from '../../shared/lib';
import { type SearchResult } from '../../entities/message';
import {
  SearchEmptyResult,
  SearchOverlayLayout,
  SearchResultPressable,
} from '../../widgets/message-search';
import { DateSeparator } from './DateSeparator';

type Props = {
  chatId: string;
  onClose: () => void;
  onSelect: (messageId: string) => void;
};

export type SearchListItem =
  | { kind: 'date'; date: string; key: string }
  | { kind: 'result'; result: SearchResult; key: string };

/** Group search hits by local calendar day with descending created_at order. */
export function buildSearchListItems(results: SearchResult[]): SearchListItem[] {
  const sorted = [...results].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  const items: SearchListItem[] = [];
  let lastDayKey = '';

  for (const result of sorted) {
    const dayKey = toLocalDayKey(result.created_at);
    if (dayKey !== lastDayKey) {
      lastDayKey = dayKey;
      items.push({
        kind: 'date',
        date: result.created_at,
        key: `date-${dayKey}`,
      });
    }
    items.push({ kind: 'result', result, key: result.id });
  }

  return items;
}

function toLocalDayKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function SearchOverlay({ chatId, onClose, onSelect }: Props) {
  const { t } = useLocale();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const results = useMessageSearch(query, { chatId });
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const listItems = useMemo(() => buildSearchListItems(results), [results]);

  const handleSelect = useCallback(
    (item: SearchResult) => {
      onSelect(item.id);
      onClose();
    },
    [onSelect, onClose],
  );

  return (
    <SearchOverlayLayout
      value={query}
      onChangeText={setQuery}
      placeholder={t.searchInChat}
      onClose={onClose}
      inputRef={inputRef}
      inputStyle={styles.inputFont}
      paddingTop={insets.top}
      zIndex={40}
      elevation={40}>
      <FlatList
        data={listItems}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => {
          if (item.kind === 'date') {
            return <DateSeparator date={item.date} />;
          }
          const result = item.result;
          return (
            <SearchResultPressable onPress={() => handleSelect(result)}>
              <HighlightedBody text={result.highlighted} />
              <Text variant="body-sm" tone="mutedSoft" style={styles.resultTime}>
                {formatTime(result.created_at)}
              </Text>
            </SearchResultPressable>
          );
        }}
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
    fontFamily: Platform.OS === 'android' ? 'sans-serif' : undefined,
  },
  resultTime: {
    marginTop: 2,
  },
});
