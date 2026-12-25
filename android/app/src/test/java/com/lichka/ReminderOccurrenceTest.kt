package com.lichka

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReminderOccurrenceTest {
    @Test
    fun unreadRepeatAndNextOccurrenceHaveIndependentActions() {
        val first = reminderTag("a", 5, 100L)
        val second = reminderTag("a", 5, 300100L)
        assertNotEquals(first, second)
        assertEquals(first, reminderTag("a", 5, 100L))
    }

    @Test
    fun legacyActionsAndOneShotsDismissUntaggedCards() {
        assertNull(reminderTag("a", 5, 0L))
        assertNull(reminderTag("a", 0, 100L))
    }

    @Test
    fun rebootAfterMissedIntervalsPreservesTheOriginalCadence() {
        assertEquals(900100L, restoredTrigger(100L, 5, 650000L))
    }

    @Test
    fun rebootAtDueTimeSchedulesTheNextInterval() {
        assertEquals(300100L, restoredTrigger(100L, 5, 100L))
    }

    @Test
    fun expiredOneShotStaysExpired() {
        assertNull(restoredTrigger(100L, 0, 101L))
    }

    @Test
    fun futureReminderKeepsItsTime() {
        assertEquals(100L, restoredTrigger(100L, 5, 50L))
    }

    @Test
    fun fullTrayReleasesOldestRepeatAndKeepsOtherSeriesAndAlarms() {
        val tags = listOf("repeat:a:3", "repeat:b:2", "repeat:a:1", "repeat:c:1") + List(36) { null }
        assertEquals("repeat:a:1", redundantRepeat(tags, "repeat:b:4"))
    }

    @Test
    fun smallTrayKeepsUnacknowledgedRepeats() {
        assertNull(redundantRepeat(listOf("repeat:a:1"), "repeat:a:2"))
    }
}
