package com.lichka

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatAlarmsTest {
    @Test
    fun deletionIncludesAllKindsAndPreservesOtherChatsWithTheSameTitle() {
        val reminder = AlarmStorage.SavedAlarm("a", "1", "body", "title", 0, 100L)
        val periodic = reminder.copy(messageId = "b", intervalMinutes = 5)
        val alarm = reminder.copy(messageId = "c", isAlarm = true)
        val other = reminder.copy(messageId = "d", chatId = "10")

        val (removed, kept) = AlarmStorage.partitionByChat(listOf(reminder, other, periodic, alarm), "1")

        assertEquals(listOf(reminder, periodic, alarm), removed)
        assertEquals(listOf(other), kept)
    }

    @Test
    fun queuedPeriodicBroadcastIsIgnoredAfterChatDeletion() {
        val periodic = AlarmStorage.SavedAlarm("a", "1", "body", "title", 5, 100L)
        val other = periodic.copy(chatId = "2", messageId = "b")
        val (_, kept) = AlarmStorage.partitionByChat(listOf(periodic, other), "1")

        assertFalse(AlarmStorage.isScheduled(kept, "1", "a"))
        assertTrue(AlarmStorage.isScheduled(kept, "2", "b"))
    }
}
