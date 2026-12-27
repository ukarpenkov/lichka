import React, { useState, useCallback, useEffect } from 'react';
import { Modal, View, Pressable, TextInput, StyleSheet, ScrollView } from 'react-native';
import { useTheme, useLocale, formatScheduledAt, formatInterval, getDefaultScheduleDate, radii, fonts } from '../../shared/config';
import { Text, KeyboardAwareView } from '../../shared/ui';
import { hapticTap } from '../../shared/lib';
import { DateTimePicker } from '../../widgets/datetime-picker';
import { PeriodPicker } from '../../widgets/period-picker';
import type { Message } from '../../entities/message';
import type { EditFields } from '../../features/edit-message';
import { CalendarClock, Repeat } from '../../shared/ui/pixel';

type Props = {
  visible: boolean;
  message: Message | null;
  onSave: (fields: EditFields) => void;
  onClose: () => void;
};

export function MessageEditor({ visible, message, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const { t, locale } = useLocale();

  const [body, setBody] = useState('');
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [intervalMinutes, setIntervalMinutes] = useState<number | null>(null);
  const [pickerDate, setPickerDate] = useState<Date | null>(null);
  const [timeError, setTimeError] = useState(false);
  const [periodPickerVisible, setPeriodPickerVisible] = useState(false);
  const canSave = Boolean(body.trim() || message?.payload);

  useEffect(() => {
    if (visible && message) {
      setBody(message.body);
      setScheduledAt(message.scheduledAt);
      setIntervalMinutes(message.intervalMinutes);
      setTimeError(false);
      setPickerDate(null);
    }
  }, [visible, message]);

  const handleSave = useCallback(() => {
    if (!message || !canSave) return;

    const fields: EditFields = {};
    if (body !== message.body) fields.body = body;
    if (scheduledAt !== message.scheduledAt) {
      if (scheduledAt && Date.parse(scheduledAt) <= Date.now()) {
        setTimeError(true);
        return;
      }
      fields.scheduledAt = scheduledAt;
    }
    if (intervalMinutes !== message.intervalMinutes) fields.intervalMinutes = intervalMinutes;

    if (Object.keys(fields).length > 0) {
      onSave(fields);
    } else {
      onClose();
    }
  }, [message, canSave, body, scheduledAt, intervalMinutes, onSave, onClose]);

  const handleDateConfirm = useCallback((date: Date) => {
    setScheduledAt(date.toISOString());
    setTimeError(false);
    setPickerDate(null);
  }, []);

  const handlePeriodConfirm = useCallback((minutes: number) => {
    setIntervalMinutes(minutes);
    setPeriodPickerVisible(false);
  }, []);

  if (!message) return null;

  const isScheduled = message.type === 'reminder' || message.type === 'alarm';
  const isPeriodic = message.type === 'periodic';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAwareView style={styles.flex}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.scrim }]} onPress={onClose}>
          <Pressable
            style={[styles.card, { backgroundColor: colors.canvas }]}
            onPress={() => {}}>
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.formScroll}>
              <Text variant="title" style={styles.title}>
                {t.editMessage}
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    color: colors.ink,
                    backgroundColor: colors.surfaceSoft,
                  },
                ]}
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={4000}
                placeholder={t.messagePlaceholder}
                placeholderTextColor={colors.mutedSoft}
                autoFocus
              />

              {isScheduled && (
                <View style={styles.timeRow}>
                  <View style={styles.timeInfo}>
                    <CalendarClock size={16} color={colors.muted} />
                    <Text variant="body-sm" tone="muted">
                      {scheduledAt ? formatScheduledAt(scheduledAt, locale) : t.notSet}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      setPickerDate(scheduledAt && Date.parse(scheduledAt) > Date.now()
                        ? new Date(scheduledAt)
                        : getDefaultScheduleDate());
                    }}
                    style={styles.changeBtn}>
                    <Text variant="button" tone="ink">
                      {t.change}
                    </Text>
                  </Pressable>
                </View>
              )}

              {timeError && (
                <Text variant="body-sm" accessibilityRole="alert" style={{ color: colors.destructive }}>
                  {t.chooseFutureTime}
                </Text>
              )}

              {isPeriodic && (
                <View style={styles.timeRow}>
                  <View style={styles.timeInfo}>
                    <Repeat size={16} color={colors.muted} />
                    <Text variant="body-sm" tone="muted">
                      {intervalMinutes ? formatInterval(intervalMinutes, t) : t.notSet}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      setPeriodPickerVisible(true);
                    }}
                    style={styles.changeBtn}>
                    <Text variant="button" tone="ink">
                      {t.change}
                    </Text>
                  </Pressable>
                </View>
              )}

            </ScrollView>
            <View style={styles.buttons}>
              <Pressable onPress={onClose} style={styles.btn}>
                <Text variant="button" tone="muted">
                  {t.cancel}
                </Text>
              </Pressable>
              <Pressable onPress={handleSave} style={styles.btn} disabled={!canSave} accessibilityRole="button">
                <Text variant="button" tone={canSave ? 'ink' : 'mutedSoft'}>
                  {t.save}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAwareView>

      {pickerDate && (
        <DateTimePicker
          visible
          value={pickerDate}
          onConfirm={handleDateConfirm}
          onCancel={() => setPickerDate(null)}
        />
      )}

      <PeriodPicker
        visible={periodPickerVisible}
        value={intervalMinutes ?? undefined}
        onConfirm={handlePeriodConfirm}
        onCancel={() => setPeriodPickerVisible(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formScroll: { flexGrow: 0, flexShrink: 1 },
  card: {
    maxHeight: '95%',
    width: '85%',
    borderRadius: radii.lg,
    padding: 20,
  },
  title: {
    marginBottom: 16,
  },
  input: {
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    fontFamily: fonts.regular,
    minHeight: 80,
    maxHeight: 160,
    textAlignVertical: 'top',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  timeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  changeBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 24,
  },
  btn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
});
