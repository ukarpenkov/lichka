package com.lichka

import android.app.NotificationManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val messageId = intent.getStringExtra(AlarmScheduler.EXTRA_MESSAGE_ID) ?: return
        val chatId = intent.getStringExtra(AlarmScheduler.EXTRA_CHAT_ID) ?: return
        val body = intent.getStringExtra(AlarmScheduler.EXTRA_BODY) ?: return
        val chatTitle = intent.getStringExtra(AlarmScheduler.EXTRA_CHAT_TITLE) ?: return
        val intervalMinutes = intent.getIntExtra(AlarmScheduler.EXTRA_INTERVAL_MINUTES, 0)
        val isAlarm = intent.getBooleanExtra(AlarmScheduler.EXTRA_IS_ALARM, false)
        val triggerTime = intent.getLongExtra(AlarmScheduler.EXTRA_TRIGGER_TIME, 0)

        val tag = reminderTag(messageId, intervalMinutes, triggerTime)
        when (intent.action) {
            NotificationHelper.snoozeAction ->
                handleSnooze(context, messageId, chatId, body, chatTitle, intervalMinutes, isAlarm, tag)
            NotificationHelper.markReadAction ->
                handleMarkRead(context, messageId, intervalMinutes, isAlarm, tag)
            else -> synchronized(AlarmScheduler) {
                // A broadcast may already be queued when the chat is deleted.
                if (!AlarmStorage.isScheduled(AlarmStorage.loadAll(context), chatId, messageId)) return
                handleAlarm(context, messageId, chatId, body, chatTitle, intervalMinutes, isAlarm, triggerTime)
            }
        }
        // Refresh upcoming rows at the existing alarm event, even with no React runtime.
        ScheduledWidgetProvider.refreshData(context)
    }

    private fun handleAlarm(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        intervalMinutes: Int,
        isAlarm: Boolean,
        triggerTime: Long,
    ) {
        if (isAlarm) {
            val alarmIntent = Intent(context, AlarmActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(AlarmScheduler.EXTRA_MESSAGE_ID, messageId)
                putExtra(AlarmScheduler.EXTRA_CHAT_ID, chatId)
                putExtra(AlarmScheduler.EXTRA_BODY, body)
                putExtra(AlarmScheduler.EXTRA_CHAT_TITLE, chatTitle)
                putExtra(AlarmScheduler.EXTRA_TRIGGER_TIME, triggerTime)
            }
            context.startActivity(alarmIntent)

            val notification =
                NotificationHelper.buildAlarmNotification(
                    context, body, chatTitle, chatId, messageId, triggerTime,
                )
            val manager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.notify(messageId.hashCode(), notification)
        } else {
            val notification =
                NotificationHelper.buildReminderNotification(
                    context, body, chatTitle, chatId, messageId, intervalMinutes, triggerTime,
                )
            val manager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val tag = reminderTag(messageId, intervalMinutes, triggerTime)
            if (tag != null) {
                val active = manager.activeNotifications.sortedByDescending { it.postTime }
                val obsolete = redundantRepeat(active.map { it.tag }, tag)
                if (obsolete != null) {
                    val entry = active.first { it.tag == obsolete }
                    manager.cancel(entry.tag, entry.id)
                }
            }
            manager.notify(tag, messageId.hashCode(), notification)
        }

        if (intervalMinutes > 0) {
            val nextTrigger = System.currentTimeMillis() + intervalMinutes * 60_000L
            AlarmScheduler.schedulePeriodicFirst(
                context, messageId, chatId, body, chatTitle, intervalMinutes, nextTrigger,
            )
        } else {
            // Одноразовое уведомление — удаляем из хранилища
            AlarmStorage.remove(context, messageId)
        }
    }

    private fun handleSnooze(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        intervalMinutes: Int,
        isAlarm: Boolean,
        tag: String?,
    ) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(tag, messageId.hashCode())

        val snoozeTrigger =
            System.currentTimeMillis() + NotificationHelper.snoozeMinutes() * 60_000L
        // schedule* уже сохраняют в AlarmStorage, старая запись будет заменена
        if (isAlarm) {
            AlarmScheduler.scheduleAlarm(
                context, messageId, chatId, body, chatTitle, snoozeTrigger,
            )
        } else if (intervalMinutes > 0) {
            AlarmScheduler.schedulePeriodicFirst(
                context, messageId, chatId, body, chatTitle, intervalMinutes, snoozeTrigger,
            )
        } else {
            AlarmScheduler.scheduleReminder(
                context, messageId, chatId, body, chatTitle, snoozeTrigger,
            )
        }
    }

    private fun handleMarkRead(
        context: Context,
        messageId: String,
        intervalMinutes: Int,
        isAlarm: Boolean,
        tag: String?,
    ) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.cancel(tag, messageId.hashCode())

        // One-shot / alarm: снять pending. Periodic: следующий fire уже запланирован — не трогаем.
        if (isAlarm || intervalMinutes == 0) {
            AlarmScheduler.cancel(context, messageId)
        }
    }
}
