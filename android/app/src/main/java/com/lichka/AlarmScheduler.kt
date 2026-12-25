package com.lichka

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object AlarmScheduler {

    const val EXTRA_MESSAGE_ID = "messageId"
    const val EXTRA_CHAT_ID = "chatId"
    const val EXTRA_BODY = "body"
    const val EXTRA_CHAT_TITLE = "chatTitle"
    const val EXTRA_INTERVAL_MINUTES = "intervalMinutes"
    const val EXTRA_IS_ALARM = "isAlarm"
    const val EXTRA_TRIGGER_TIME = "triggerTime"

    @Synchronized
    fun scheduleReminder(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        triggerAtMillis: Long,
    ) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pendingIntent = buildPendingIntent(context, messageId, chatId, body, chatTitle, 0, triggerAtMillis, false)
        val showIntent = Intent(context, MainActivity::class.java).let { intent ->
            PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
        }
        val alarmClockInfo = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
        alarmManager.setAlarmClock(alarmClockInfo, pendingIntent)
        AlarmStorage.save(context, messageId, chatId, body, chatTitle, 0, triggerAtMillis)
    }

    @Synchronized
    fun schedulePeriodicFirst(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        intervalMinutes: Int,
        triggerAtMillis: Long,
    ) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pendingIntent =
            buildPendingIntent(context, messageId, chatId, body, chatTitle, intervalMinutes, triggerAtMillis, false)
        val showIntent = Intent(context, MainActivity::class.java).let { intent ->
            PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE)
        }
        val alarmClockInfo = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
        alarmManager.setAlarmClock(alarmClockInfo, pendingIntent)
        AlarmStorage.save(
            context, messageId, chatId, body, chatTitle, intervalMinutes, triggerAtMillis,
        )
    }

    @Synchronized
    fun scheduleAlarm(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        triggerAtMillis: Long,
    ) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pendingIntent = buildPendingIntent(context, messageId, chatId, body, chatTitle, 0, triggerAtMillis, true)

        val showIntent = Intent(context, MainActivity::class.java).let { intent ->
            PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_IMMUTABLE,
            )
        }
        val alarmClockInfo = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
        alarmManager.setAlarmClock(alarmClockInfo, pendingIntent)
        AlarmStorage.save(context, messageId, chatId, body, chatTitle, 0, triggerAtMillis, isAlarm = true)
    }

    @Synchronized
    fun cancel(context: Context, messageId: String) {
        cancelPending(context, messageId)
        AlarmStorage.remove(context, messageId)
        cancelVisibleReminders(context, messageId)
    }

    internal fun cancelVisibleReminders(context: Context, messageId: String) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        for (entry in manager.activeNotifications) {
            if (entry.id == messageId.hashCode() && belongsToSeries(messageId, entry.tag)) {
                manager.cancel(entry.tag, entry.id)
            }
        }
    }

    @Synchronized
    fun cancelChat(context: Context, chatId: String) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        for (alarm in AlarmStorage.removeChat(context, chatId)) {
            cancelPending(context, alarm.messageId)
        }
        // Fired one-shot reminders have already left AlarmStorage but can still be snoozed.
        for (entry in manager.activeNotifications) {
            if (entry.notification.extras?.getString(EXTRA_CHAT_ID) == chatId) {
                manager.cancel(entry.tag, entry.id)
            }
        }
    }

    private fun cancelPending(context: Context, messageId: String) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, AlarmReceiver::class.java)
        val pendingIntent =
            PendingIntent.getBroadcast(
                context,
                messageId.hashCode(),
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
            )
        pendingIntent?.let { alarmManager.cancel(it) }
    }

    @Synchronized
    fun rescheduleAll(context: Context) {
        val alarms = AlarmStorage.loadAll(context)
        val now = System.currentTimeMillis()
        for (saved in alarms) {
            val trigger = restoredTrigger(saved.triggerAtMillis, saved.intervalMinutes, now)
            if (trigger == null) {
                // Просрочен — удаляем
                AlarmStorage.remove(context, saved.messageId)
                continue
            }
            val alarm = saved.copy(triggerAtMillis = trigger)
            if (alarm.isAlarm) {
                scheduleAlarm(
                    context, alarm.messageId, alarm.chatId, alarm.body, alarm.chatTitle,
                    alarm.triggerAtMillis,
                )
            } else if (alarm.intervalMinutes > 0) {
                schedulePeriodicFirst(
                    context, alarm.messageId, alarm.chatId, alarm.body, alarm.chatTitle,
                    alarm.intervalMinutes, alarm.triggerAtMillis,
                )
            } else {
                scheduleReminder(
                    context, alarm.messageId, alarm.chatId, alarm.body, alarm.chatTitle,
                    alarm.triggerAtMillis,
                )
            }
        }
    }

    private fun buildPendingIntent(
        context: Context,
        messageId: String,
        chatId: String,
        body: String,
        chatTitle: String,
        intervalMinutes: Int,
        triggerAtMillis: Long,
        isAlarm: Boolean = false,
    ): PendingIntent {
        val intent =
            Intent(context, AlarmReceiver::class.java).apply {
                putExtra(EXTRA_MESSAGE_ID, messageId)
                putExtra(EXTRA_CHAT_ID, chatId)
                putExtra(EXTRA_BODY, body)
                putExtra(EXTRA_CHAT_TITLE, chatTitle)
                putExtra(EXTRA_INTERVAL_MINUTES, intervalMinutes)
                putExtra(EXTRA_IS_ALARM, isAlarm)
                putExtra(EXTRA_TRIGGER_TIME, triggerAtMillis)
            }
        return PendingIntent.getBroadcast(
            context,
            messageId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
