import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Linking, Image, type TextInput } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withSequence,
  runOnJS,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, useLocale, formatVoiceDuration, getDefaultScheduleDate, fonts, radii } from '../../shared/config';
import { IconButton, Text, AlertDialog, AlarmClockIcon, MicIcon } from '../../shared/ui';
import { createMessage, checklistFromText, type MessageType } from '../../entities/message';
import { getSettings } from '../../entities/settings';
import {
  scheduleNotification,
  ensureExactAlarmPermission,
  requestBatteryOptimizationExemption,
} from '../../features/notifications';
import { useVoiceRecorder, requestMicrophonePermission } from '../../features/voice-record';
import { RetroTextInput } from '../../features/retro-text-caret';
import { Send, Bell, Repeat, X, Square, Paperclip, CheckboxEmpty, CheckboxChecked } from '../../shared/ui/pixel';
import {
  hapticLongPress,
  hapticSuccess,
  playSendSound,
  generateId,
  pickAndCompressImage,
  resolveMediaPath,
  saveImage,
  useReduceMotion,
} from '../../shared/lib';
import { DateTimePicker } from '../datetime-picker';
import { PeriodPicker } from '../period-picker';
import { DocumentDirectoryPath, unlink } from 'react-native-fs';

type Props = {
  chatId: string;
  onSent?: () => void;
  onInitialDraftApplied?: () => void;
  onComposerFocusApplied?: () => void;
  initialText?: string;
  initialImageUri?: string;
  initialImageWidth?: number;
  initialImageHeight?: number;
  draftNonce?: number;
  composerFocusNonce?: number;
};

type PickerMode = 'reminder' | 'alarm' | null;
type VoiceError = 'permission' | 'start' | null;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MessageComposer({
  chatId,
  onSent,
  onInitialDraftApplied,
  onComposerFocusApplied,
  initialText,
  initialImageUri,
  initialImageWidth,
  initialImageHeight,
  draftNonce,
  composerFocusNonce,
}: Props) {
  const { colors } = useTheme();
  const { t } = useLocale();
  const [body, setBody] = useState('');
  const [checklistMode, setChecklistMode] = useState(false);
  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [pickerDate, setPickerDate] = useState(getDefaultScheduleDate);
  const [intervalVisible, setIntervalVisible] = useState(false);
  const [permissionDialog, setPermissionDialog] = useState(false);
  const [alarmGuideVisible, setAlarmGuideVisible] = useState(false);
  const [imagePreview, setImagePreview] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [sendError, setSendError] = useState<'imagePickError' | 'imageSaveError' | 'chooseFutureTime' | null>(null);
  const [voiceError, setVoiceError] = useState<VoiceError>(null);

  const { isRecording, durationMs, startRecording, stopRecording, cancelRecording } =
    useVoiceRecorder();

  const reduceMotion = useReduceMotion();
  const appliedDraftNonceRef = useRef<number | undefined>(undefined);
  const appliedFocusNonceRef = useRef<number | undefined>(undefined);
  const inputRef = useRef<TextInput>(null);

  // Recording indicator animations
  const dotScale = useSharedValue(1);
  const recOpacity = useSharedValue(0);

  const dotAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotScale.value }],
  }));

  const recRowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: recOpacity.value,
  }));

  const triggerHapticSuccess = useCallback(() => {
    if (reduceMotion) return;
    hapticSuccess();
  }, [reduceMotion]);

  const triggerHapticLongPress = useCallback(() => {
    if (reduceMotion) return;
    hapticLongPress();
  }, [reduceMotion]);

  const triggerSendSound = useCallback(() => {
    if (!getSettings().soundEnabled) return;
    playSendSound();
  }, []);

  useEffect(() => {
    if (draftNonce == null) return;
    if (appliedDraftNonceRef.current === draftNonce) return;
    appliedDraftNonceRef.current = draftNonce;

    if (initialText) {
      setBody(initialText);
      setChecklistMode(false);
    }

    if (!initialImageUri) {
      onInitialDraftApplied?.();
      return;
    }

    const applyPreview = (width: number, height: number) => {
      setImagePreview({ uri: initialImageUri, width, height });
    };

    if (initialImageWidth && initialImageHeight) {
      applyPreview(initialImageWidth, initialImageHeight);
      onInitialDraftApplied?.();
      return;
    }

    Image.getSize(
      initialImageUri,
      (width, height) => applyPreview(width, height),
      () => applyPreview(0, 0),
    );
    onInitialDraftApplied?.();
  }, [
    draftNonce,
    initialText,
    initialImageUri,
    initialImageWidth,
    initialImageHeight,
    onInitialDraftApplied,
  ]);

  useEffect(() => {
    if (composerFocusNonce == null) return;
    if (appliedFocusNonceRef.current === composerFocusNonce) return;
    appliedFocusNonceRef.current = composerFocusNonce;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
      onComposerFocusApplied?.();
    }, 50);
    return () => clearTimeout(timer);
  }, [composerFocusNonce, onComposerFocusApplied]);

  const sendMessage = useCallback(
    async (type: 'simple' | 'reminder' | 'alarm' | 'periodic', opts?: { scheduledAt?: string; intervalMinutes?: number }) => {
      const checklist = checklistMode ? checklistFromText(body) : null;
      const textBody = checklist ? checklist.map(item => item.text).join('\n') : body.trim();
      if (!textBody && !imagePreview) return;

      let savedPath: string | undefined;
      let msgId: string | undefined;

      if (imagePreview) {
        msgId = generateId();
        try {
          savedPath = await saveImage(imagePreview.uri, msgId);
        } catch {
          setSendError('imageSaveError');
          return;
        }
      }

      // Permission prompts and attachment copying can outlast the chosen minute.
      if (opts?.scheduledAt && Date.parse(opts.scheduledAt) <= Date.now()) {
        if (savedPath) await unlink(resolveMediaPath(savedPath)).catch(() => {});
        setSendError('chooseFutureTime');
        return;
      }

      const payload = imagePreview && savedPath
        ? JSON.stringify({ uri: savedPath, width: imagePreview.width, height: imagePreview.height })
        : null;
      const finalBody = textBody || (imagePreview ? t.imageMessage(imagePreview.width, imagePreview.height) : '');
      if (!finalBody) return;

      const finalType: MessageType = (type === 'simple' && payload) ? 'image' : type;

      const msg = createMessage(
        chatId,
        finalType,
        finalBody,
        opts?.scheduledAt ?? null,
        opts?.intervalMinutes ?? null,
        payload,
        msgId,
        checklist?.length ? checklist : null,
      );

      if (finalType !== 'simple' && finalType !== 'image') {
        scheduleNotification(msg);
      }

      triggerHapticSuccess();
      triggerSendSound();
      setBody('');
      setChecklistMode(false);
      setImagePreview(null);
      onSent?.();
    },
    [body, checklistMode, imagePreview, chatId, onSent, t, triggerHapticSuccess, triggerSendSound],
  );

  const handleAttachImage = useCallback(async () => {
    try {
      const result = await pickAndCompressImage();
      if (result) {
        setImagePreview({ uri: result.uri, width: result.width, height: result.height });
      }
    } catch {
      setSendError('imagePickError');
    }
  }, []);

  const handleBodyChange = useCallback((text: string) => {
    setBody(text);
    if (!text) setChecklistMode(false);
  }, []);

  const handleRemoveImage = useCallback(() => {
    setImagePreview(null);
  }, []);

  const handleSend = useCallback(() => {
    sendMessage('simple');
  }, [sendMessage]);

  const handleReminder = useCallback(() => {
    setPickerDate(getDefaultScheduleDate());
    setPickerMode('reminder');
  }, []);

  const handleAlarm = useCallback(() => {
    setPickerDate(getDefaultScheduleDate());
    setPickerMode('alarm');
  }, []);

  const handlePeriodic = useCallback(() => {
    setIntervalVisible(true);
  }, []);

  const handlePickerConfirm = useCallback(
    async (date: Date) => {
      if (pickerMode === 'alarm') {
        const hasSeen = await AsyncStorage.getItem('alarm_guide_shown');
        if (hasSeen === '1') {
          setPickerMode(null);
          const canSchedule = await ensureExactAlarmPermission();
          if (!canSchedule) {
            setPermissionDialog(true);
            return;
          }
          await requestBatteryOptimizationExemption();
          sendMessage('alarm', { scheduledAt: date.toISOString() });
        } else {
          await AsyncStorage.setItem('alarm_guide_shown', '1');
          setAlarmGuideVisible(true);
          setPickerDate(date);
        }
        return;
      }
      if (pickerMode === 'reminder') {
        sendMessage('reminder', { scheduledAt: date.toISOString() });
      }
      setPickerMode(null);
    },
    [pickerMode, sendMessage],
  );

  const handleAlarmGuideConfirm = useCallback(async () => {
    setAlarmGuideVisible(false);
    setPickerMode(null);
    const canSchedule = await ensureExactAlarmPermission();
    if (!canSchedule) {
      setPermissionDialog(true);
      return;
    }
    await requestBatteryOptimizationExemption();
    sendMessage('alarm', { scheduledAt: pickerDate.toISOString() });
  }, [sendMessage, pickerDate]);

  const handlePickerCancel = useCallback(() => {
    setPickerMode(null);
  }, []);

  const handleIntervalConfirm = useCallback(
    (minutes: number) => {
      setIntervalVisible(false);
      sendMessage('periodic', { intervalMinutes: minutes });
    },
    [sendMessage],
  );

  const handleIntervalCancel = useCallback(() => {
    setIntervalVisible(false);
  }, []);

  const handleMicLongPress = useCallback(async () => {
    const granted = await requestMicrophonePermission();
    if (!granted) {
      setVoiceError('permission');
      return;
    }

    const uri = await startRecording();
    if (uri) {
      triggerHapticLongPress();
      dotScale.value = withRepeat(
        withSequence(
          withSpring(1.3, { damping: 2, stiffness: 200 }),
          withSpring(1.0, { damping: 2, stiffness: 200 }),
        ),
        -1,
        true,
      );
      recOpacity.value = withSpring(1, { damping: 15, stiffness: 150 });
    } else {
      setVoiceError('start');
    }
  }, [startRecording, dotScale, recOpacity, triggerHapticLongPress]);

  const handleMicPressOut = useCallback(async () => {
    if (!isRecording) return;

    dotScale.value = withSpring(1, { damping: 15, stiffness: 150 });
    recOpacity.value = withSpring(0, { damping: 15, stiffness: 150 });

    const result = await stopRecording();
    if (result && result.uri) {
      const relativeUri = result.uri.replace('file://', '').replace(`${DocumentDirectoryPath}/`, '');
      const payload = JSON.stringify({ uri: relativeUri });
      const durationSec = Math.round(result.durationMs / 1000);
      createMessage(chatId, 'simple', t.voiceMessage(durationSec), null, null, payload);
      triggerSendSound();
      onSent?.();
    }
  }, [isRecording, stopRecording, chatId, onSent, dotScale, recOpacity, t, triggerSendSound]);

  const handleCancelRecord = useCallback(async () => {
    dotScale.value = withSpring(1, { damping: 15, stiffness: 150 });
    recOpacity.value = withSpring(0, { damping: 15, stiffness: 150 });
    await cancelRecording();
  }, [cancelRecording, dotScale, recOpacity]);

  // Pan gesture for swipe-to-cancel during recording
  const panTranslateX = useSharedValue(0);
  const stopScale = useSharedValue(1);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .onUpdate((e) => {
      panTranslateX.value = e.translationX;
      const progress = Math.min(Math.abs(e.translationX) / 100, 1);
      stopScale.value = 1 - progress * 0.3;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) > 100) {
        panTranslateX.value = withSpring(-300, { damping: 20, stiffness: 200 });
        runOnJS(handleCancelRecord)();
      } else {
        panTranslateX.value = withSpring(0, { damping: 15, stiffness: 200 });
      }
      stopScale.value = withSpring(1, { damping: 15, stiffness: 200 });
    });

  const panStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: panTranslateX.value }],
  }));

  const stopBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: stopScale.value }],
  }));

  if (isRecording) {
    return (
    <Animated.View
      style={[styles.container, { backgroundColor: colors.canvas }]}>
      <Animated.View style={[styles.recordingRow, recRowAnimatedStyle]}>
          <GestureDetector gesture={panGesture}>
            <Animated.View style={[styles.recordingIndicator, panStyle]}>
              <Animated.View style={[styles.recDot, { backgroundColor: colors.destructive }, dotAnimatedStyle]} />
              <Text variant="body">{t.recording(formatVoiceDuration(Math.floor(durationMs / 1000)))}</Text>
              <Text variant="caption" tone="mutedSoft" style={styles.cancelHint}>
                ← {t.cancel}
              </Text>
            </Animated.View>
          </GestureDetector>
          <View style={styles.recordingActions}>
            <IconButton icon={X} size={22} color={colors.muted} onPress={handleCancelRecord} />
            <Animated.View style={stopBtnStyle}>
              <Pressable style={[styles.stopBtn, { backgroundColor: colors.ink }]} onPress={handleMicPressOut}>
                <Square size={16} color={colors.onInk} />
              </Pressable>
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    );
  }

  return (
    <>
    <Animated.View
      style={[styles.container, { backgroundColor: colors.canvas }]}>
      {imagePreview ? (
        <View style={styles.imagePreviewContainer}>
          <Image
            testID="composer-image-preview"
            source={{ uri: imagePreview.uri }}
            style={styles.imagePreview}
          />
          <Pressable style={styles.removeImageBtn} onPress={handleRemoveImage}>
            <X size={18} color={colors.ink} />
          </Pressable>
        </View>
      ) : null}
      <View testID="composer-input-wrapper" style={styles.inputWrapper}>
          <Text variant="body" tone="ink" style={styles.prompt} accessible={false}>
            {'>'}
          </Text>
          <RetroTextInput
            ref={inputRef}
            autoFocus={composerFocusNonce != null}
            containerStyle={styles.inputHost}
            cursorColor={colors.ink}
            cursorTestID="message-composer-caret"
            style={[styles.input, { color: colors.ink, fontFamily: fonts.regular }]}
            placeholder={imagePreview ? t.messagePlaceholder : t.messageInput}
            placeholderTextColor={colors.mutedSoft}
            multiline
            textAlignVertical={checklistMode ? 'top' : 'center'}
            value={body}
            onChangeText={handleBodyChange}
            lineStartAdornment={checklistMode ? <CheckboxEmpty size={20} color={colors.muted} /> : undefined}
            maxLength={4000}
          />
          {(checklistMode || body.includes('\n')) && (
            <Pressable
              testID="composer-checklist-toggle"
              accessibilityRole="checkbox"
              accessibilityLabel={t.checklistMode}
              accessibilityState={{ checked: checklistMode }}
              onPress={() => setChecklistMode(active => !active)}
              style={styles.checklistButton}>
              {checklistMode
                ? <CheckboxChecked size={22} color={colors.ink} />
                : <CheckboxEmpty size={22} color={colors.muted} />}
            </Pressable>
          )}
          <IconButton icon={Paperclip} size={22} color={colors.muted} haptic onPress={handleAttachImage} />
        </View>
        <View style={styles.actions}>
          {!imagePreview && (
            <AnimatedPressable
              testID="composer-mic"
              onLongPress={handleMicLongPress}
              delayLongPress={300}
              style={styles.micBtn}>
              <MicIcon size={22} color={colors.muted} />
            </AnimatedPressable>
          )}
          <IconButton icon={Repeat} size={22} color={colors.muted} haptic onPress={handlePeriodic} disabled={!imagePreview && !body.trim()} />
          <IconButton testID="composer-alarm" icon={AlarmClockIcon} size={22} color={colors.muted} haptic onPress={handleAlarm} disabled={!imagePreview && !body.trim()} />
          <IconButton icon={Bell} size={22} color={colors.muted} haptic onPress={handleReminder} disabled={!imagePreview && !body.trim()} />
          <IconButton testID="composer-send" icon={Send} size={22} color={colors.ink} haptic onPress={handleSend} disabled={!imagePreview && !body.trim()} />
        </View>
      </Animated.View>

      <DateTimePicker
        visible={pickerMode !== null}
        value={pickerDate}
        onConfirm={handlePickerConfirm}
        onCancel={handlePickerCancel}
      />

      <PeriodPicker
        visible={intervalVisible}
        onConfirm={handleIntervalConfirm}
        onCancel={handleIntervalCancel}
      />

      <AlertDialog
        visible={permissionDialog}
        title={t.exactAlarms}
        message={t.exactAlarmsMessage}
        buttons={[
          { text: t.cancel, style: 'cancel' },
          { text: t.openSettings, onPress: () => Linking.openSettings() },
        ]}
        onClose={() => setPermissionDialog(false)}
      />

      <AlertDialog
        visible={alarmGuideVisible}
        title={t.exactAlarms}
        message={t.alarmPermissionsGuide}
        buttons={[
          { text: t.cancel, style: 'cancel', onPress: () => {
            setAlarmGuideVisible(false);
            setPickerMode(null);
          }},
          { text: t.done, onPress: handleAlarmGuideConfirm },
        ]}
        onClose={() => {
          setAlarmGuideVisible(false);
          setPickerMode(null);
        }}
      />

      <AlertDialog
        visible={sendError !== null}
        title={t.error}
        message={sendError ? t[sendError] : undefined}
        buttons={[{ text: t.done }]}
        onClose={() => setSendError(null)}
      />

      <AlertDialog
        visible={voiceError !== null}
        title={voiceError === 'permission' ? t.microphonePermissionTitle : t.error}
        message={
          voiceError === 'permission'
            ? t.microphonePermissionMessage
            : t.voiceRecordingFailed
        }
        buttons={
          voiceError === 'permission'
            ? [
                { text: t.cancel, style: 'cancel' },
                { text: t.openSettings, onPress: () => Linking.openSettings() },
              ]
            : [{ text: t.done }]
        }
        onClose={() => setVoiceError(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 4,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: 4,
    paddingRight: 4,
    paddingVertical: 2,
    gap: 8,
  },
  prompt: {
    paddingBottom: 8,
    lineHeight: 24,
  },
  inputHost: {
    flex: 1,
  },
  checklistButton: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  input: {
    fontSize: 16,
    lineHeight: 24,
    maxHeight: 120,
    paddingHorizontal: 0,
    paddingVertical: 6,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 6,
  },
  micBtn: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cancelHint: {
    marginLeft: 8,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  recordingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stopBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePreviewContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  imagePreview: {
    width: '100%',
    height: 120,
    borderRadius: radii.sm,
    resizeMode: 'cover',
  },
  removeImageBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
