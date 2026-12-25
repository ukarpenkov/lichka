package com.lichka

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

internal fun ensureNotificationChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val reminders =
        NotificationChannel(
            NotificationModule.CHANNEL_REMINDERS,
            "Reminders",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Scheduled reminders"
            enableVibration(true)
            setSound(
                android.provider.Settings.System.DEFAULT_NOTIFICATION_URI,
                android.app.Notification.AUDIO_ATTRIBUTES_DEFAULT,
            )
        }

    val alarms =
        NotificationChannel(
            NotificationModule.CHANNEL_ALARMS,
            "Alarms",
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = "Full-screen alarms"
            enableVibration(true)
        }

    manager.createNotificationChannel(reminders)
    manager.createNotificationChannel(alarms)
}
