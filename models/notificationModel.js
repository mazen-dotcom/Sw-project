const db = require("../database/db");

const NOTIFICATION_SELECT = `
    SELECT
        NotificationId AS notificationId,
        Message AS message,
        Type AS type,
        DATE_FORMAT(CreatedAt, '%Y-%m-%dT%H:%i:%s') AS createdAt,
        IsRead AS isRead
    FROM Notifications
`;

function mapNotification(row) {
    return {
        notificationId: row.notificationId,
        message: row.message,
        type: row.type,
        createdAt: row.createdAt,
        isRead: Number(row.isRead) > 0
    };
}

async function findByUserId(userId) {
    const [notifications] = await db.execute(
        `${NOTIFICATION_SELECT}
         WHERE UserId = ?
         ORDER BY CreatedAt DESC, NotificationId DESC
         LIMIT 20`,
        [userId]
    );

    return notifications.map(mapNotification);
}

async function findById(notificationId, userId) {
    const [notifications] = await db.execute(
        `${NOTIFICATION_SELECT}
         WHERE NotificationId = ? AND UserId = ?
         LIMIT 1`,
        [notificationId, userId]
    );

    return notifications.length > 0 ? mapNotification(notifications[0]) : null;
}

async function countUnread(userId) {
    const [rows] = await db.execute(
        "SELECT COUNT(*) AS unreadCount FROM Notifications WHERE UserId = ? AND IsRead = 0",
        [userId]
    );

    return Number(rows[0].unreadCount);
}

async function createNotification(notification) {
    const [result] = await db.execute(
        `INSERT INTO Notifications
            (NotificationId, UserId, Message, Type, IsRead)
         VALUES (?, ?, ?, ?, 0)`,
        [
            notification.notificationId,
            notification.userId,
            notification.message,
            notification.type
        ]
    );

    return result.affectedRows > 0;
}

async function markAsRead(notificationId, userId) {
    const [result] = await db.execute(
        `UPDATE Notifications
         SET IsRead = 1
         WHERE NotificationId = ? AND UserId = ?`,
        [notificationId, userId]
    );

    return result.affectedRows > 0;
}

async function markAllAsRead(userId) {
    const [result] = await db.execute(
        "UPDATE Notifications SET IsRead = 1 WHERE UserId = ? AND IsRead = 0",
        [userId]
    );

    return result.affectedRows;
}

async function deleteNotification(notificationId, userId) {
    const [result] = await db.execute(
        "DELETE FROM Notifications WHERE NotificationId = ? AND UserId = ?",
        [notificationId, userId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    findByUserId,
    findById,
    countUnread,
    createNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification
};
