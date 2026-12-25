package com.lichka

private const val REPEAT_PREFIX = "repeat:"

// Old notification actions have no trigger time and target an untagged card.
internal fun reminderTag(messageId: String, intervalMinutes: Int, triggerTime: Long): String? =
    if (intervalMinutes > 0 && triggerTime > 0) "${REPEAT_PREFIX}$messageId:$triggerTime" else null

internal fun restoredTrigger(triggerTime: Long, intervalMinutes: Int, now: Long): Long? {
    if (triggerTime > now) return triggerTime
    if (intervalMinutes <= 0) return null
    val interval = intervalMinutes * 60_000L
    return now + interval - (now - triggerTime) % interval
}

// Before occurrence tags, a series used a single untagged notification.
internal fun belongsToSeries(messageId: String, tag: String?): Boolean =
    tag == null || tag.substringBeforeLast(':') == "$REPEAT_PREFIX$messageId"
