const db = require("../database/db");

const EVENT_SELECT = `
    SELECT
        EventId AS eventId,
        Title AS title,
        DATE_FORMAT(EventDateTime, '%Y-%m-%dT%H:%i:%s') AS dateTime,
        NotificationsEnabled AS notificationsEnabled,
        NotifyBeforeMinutes AS notifyBeforeMinutes
    FROM Events
`;

function mapEvent(row) {
    return {
        eventId: row.eventId,
        title: row.title,
        dateTime: row.dateTime,
        notificationsEnabled: Boolean(Number(row.notificationsEnabled)),
        notifyBeforeMinutes: Number(row.notifyBeforeMinutes) || 0
    };
}

async function findUpcoming(userId, limit = 10) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
    const [rows] = await db.execute(
        `${EVENT_SELECT}
         WHERE UserId = ? AND EventDateTime >= NOW()
         ORDER BY EventDateTime ASC, Title ASC
         LIMIT ${safeLimit}`,
        [userId]
    );

    return rows.map(mapEvent);
}

async function findByUserId(userId) {
    const [rows] = await db.execute(
        `${EVENT_SELECT}
         WHERE UserId = ?
         ORDER BY EventDateTime ASC, Title ASC`,
        [userId]
    );

    return rows.map(mapEvent);
}

async function findById(eventId, userId) {
    const [rows] = await db.execute(
        `${EVENT_SELECT}
         WHERE EventId = ? AND UserId = ?
         LIMIT 1`,
        [eventId, userId]
    );

    return rows.length > 0 ? mapEvent(rows[0]) : null;
}

async function createEvent(event) {
    const [result] = await db.execute(
        `INSERT INTO Events
            (EventId, UserId, Title, EventDateTime, NotificationsEnabled, NotifyBeforeMinutes, ReminderSent)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
        [
            event.eventId,
            event.userId,
            event.title,
            event.dateTime,
            event.notificationsEnabled ? 1 : 0,
            event.notifyBeforeMinutes
        ]
    );

    return result.affectedRows > 0;
}

// ReminderSent بيتصفّر بس لو الميعاد اتغيّر (الـ assignments بتتنفذ من الشمال لليمين)
async function updateEvent(event) {
    const [result] = await db.execute(
        `UPDATE Events
         SET Title = ?,
             ReminderSent = IF(EventDateTime = ?, ReminderSent, 0),
             EventDateTime = ?
         WHERE EventId = ? AND UserId = ?`,
        [event.title, event.dateTime, event.dateTime, event.eventId, event.userId]
    );

    return result.affectedRows > 0;
}

async function updateNotificationSettings(event) {
    const [result] = await db.execute(
        `UPDATE Events
         SET NotificationsEnabled = ?, NotifyBeforeMinutes = ?, ReminderSent = 0
         WHERE EventId = ? AND UserId = ?`,
        [
            event.notificationsEnabled ? 1 : 0,
            event.notifyBeforeMinutes,
            event.eventId,
            event.userId
        ]
    );

    return result.affectedRows > 0;
}

async function deleteEvent(eventId, userId) {
    const [result] = await db.execute(
        "DELETE FROM Events WHERE EventId = ? AND UserId = ?",
        [eventId, userId]
    );

    return result.affectedRows > 0;
}

// Reminders اللي وقتها جه (currentTime >= dateTime - notifyBefore) ولسه ما اتبعتتش.
// بنسمح بـ 10 دقايق grace بعد الميعاد عشان reminder "وقت الحدث" (notifyBefore = 0).
async function findDueReminders(userId = null) {
    const params = [];
    let userCondition = "";

    if (userId) {
        userCondition = "AND UserId = ?";
        params.push(userId);
    }

    const [rows] = await db.execute(
        `SELECT
            EventId AS eventId,
            UserId AS userId,
            Title AS title,
            DATE_FORMAT(EventDateTime, '%Y-%m-%dT%H:%i:%s') AS dateTime,
            NotifyBeforeMinutes AS notifyBeforeMinutes
         FROM Events
         WHERE NotificationsEnabled = 1
           AND ReminderSent = 0
           AND EventDateTime >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)
           AND DATE_SUB(EventDateTime, INTERVAL NotifyBeforeMinutes MINUTE) <= NOW()
           ${userCondition}`,
        params
    );

    return rows.map((row) => ({
        eventId: row.eventId,
        userId: row.userId,
        title: row.title,
        dateTime: row.dateTime,
        notifyBeforeMinutes: Number(row.notifyBeforeMinutes) || 0
    }));
}

// Atomic claim: بيرجّع true لعملية واحدة بس، فمفيش reminder بيتكرر
async function claimReminder(eventId) {
    const [result] = await db.execute(
        "UPDATE Events SET ReminderSent = 1 WHERE EventId = ? AND ReminderSent = 0",
        [eventId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    findUpcoming,
    findByUserId,
    findById,
    createEvent,
    updateEvent,
    updateNotificationSettings,
    deleteEvent,
    findDueReminders,
    claimReminder
};
