package com.lichka

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.assertFalse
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
    fun eachRepeatReplacesAllEarlierCardsInItsSeries() {
        val active = mutableListOf<String?>(null, "repeat:a:10", "repeat:a:20", "repeat:b:10")
        for (time in listOf(30L, 40L, 50L)) {
            active.removeAll { belongsToSeries("a", it) }
            active.add(reminderTag("a", 5, time))
            assertEquals(listOf("repeat:b:10", "repeat:a:$time"), active)
        }
    }

    @Test
    fun seriesWithSharedPrefixesStayIndependent() {
        assertTrue(belongsToSeries("a", "repeat:a:10"))
        assertFalse(belongsToSeries("a", "repeat:a:b:10"))
        assertFalse(belongsToSeries("a", "widget"))
    }
}
