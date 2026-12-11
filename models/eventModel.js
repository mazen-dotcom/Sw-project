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

module.exports = {
    findUpcoming
};
