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

// Leave room for one-shots and alarms below Android's per-app notification limit.
internal fun redundantRepeat(activeTags: List<String?>, incomingTag: String): String? {
    if (activeTags.size < 40) return null
    val seen = mutableSetOf(incomingTag.substringBeforeLast(':'))
    // Callers supply newest first. Keep the latest card of each series.
    var oldest: String? = null
    for (tag in activeTags.filterNotNull()) {
        if (tag.startsWith(REPEAT_PREFIX) && !seen.add(tag.substringBeforeLast(':'))) {
            oldest = tag
        }
    }
    return oldest
}
