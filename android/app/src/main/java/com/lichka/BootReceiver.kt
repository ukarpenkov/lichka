package com.lichka

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Восстанавливает запланированные уведомления после перезагрузки устройства.
 * Все AlarmManager-будильники сбрасываются при reboot — этот ресивер их восстанавливает.
 */
class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return

        // Каналы уведомлений персистентны, но на всякий случай пересоздаём
        ensureNotificationChannels(context)

        // Восстанавливаем все запланированные уведомления
        AlarmScheduler.rescheduleAll(context)
    }
}
