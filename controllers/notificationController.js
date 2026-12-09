const { randomUUID } = require("crypto");
const readBody = require("../utils/readBody");
const sendResponse = require("../utils/sendResponse");
const notificationModel = require("../models/notificationModel");

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTIFICATION_TYPES = [
    "BUDGET_THRESHOLD",
    "BUDGET_EXCEEDED",
    "EVENT_REMINDER",
    "CONFLICT_ALERT"
];

function getUserId(req) {
    const cookies = req.headers.cookie || "";

    for (const cookie of cookies.split(";")) {
        const separatorIndex = cookie.indexOf("=");

        if (separatorIndex === -1) {
            continue;
        }

        const name = cookie.slice(0, separatorIndex).trim();

        if (name !== "userId") {
            continue;
        }

        try {
            const value = decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
            return UUID_PATTERN.test(value) ? value : null;
        } catch {
            return null;
        }
    }

    return null;
}

function requireUser(req, res) {
    const userId = getUserId(req);

    if (!userId) {
        sendResponse(res, 401, {
            success: false,
            message: "Authentication required"
        });
        return null;
    }

    return userId;
}

function validateNotification(body) {
    const input = body && typeof body === "object" ? body : {};
    const errors = [];
    const message = typeof input.message === "string" ? input.message.trim() : "";
    const type = typeof input.type === "string" ? input.type : "";

    if (!message || message.length > 1000) {
        errors.push("Message is required and must not exceed 1000 characters");
    }

    if (!NOTIFICATION_TYPES.includes(type)) {
        errors.push(`Type must be one of: ${NOTIFICATION_TYPES.join(", ")}`);
    }

    return {
        errors,
        notification: { message, type }
    };
}

async function getNotifications(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const notifications = await notificationModel.findByUserId(userId);
    const unreadCount = await notificationModel.countUnread(userId);

    return sendResponse(res, 200, {
        success: true,
        notifications,
        unreadCount
    });
}

async function createNotification(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const { errors, notification } = validateNotification(await readBody(req));

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid notification details",
            errors
        });
    }

    const notificationId = randomUUID();
    const created = await notificationModel.createNotification({
        notificationId,
        userId,
        ...notification
    });

    if (!created) {
        return sendResponse(res, 500, {
            success: false,
            message: "Error creating notification"
        });
    }

    return sendResponse(res, 201, {
        success: true,
        message: "Notification created successfully",
        notification: await notificationModel.findById(notificationId, userId)
    });
}

async function markNotificationAsRead(req, res, notificationId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existingNotification = await notificationModel.findById(notificationId, userId);

    if (!existingNotification) {
        return sendResponse(res, 404, {
            success: false,
            message: "Notification not found"
        });
    }

    await notificationModel.markAsRead(notificationId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Notification marked as read",
        notification: await notificationModel.findById(notificationId, userId)
    });
}

async function markAllNotificationsAsRead(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const updatedCount = await notificationModel.markAllAsRead(userId);

    return sendResponse(res, 200, {
        success: true,
        message: "All notifications marked as read",
        updatedCount
    });
}

async function deleteNotification(req, res, notificationId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existingNotification = await notificationModel.findById(notificationId, userId);

    if (!existingNotification) {
        return sendResponse(res, 404, {
            success: false,
            message: "Notification not found"
        });
    }

    await notificationModel.deleteNotification(notificationId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Notification deleted successfully"
    });
}

module.exports = {
    getNotifications,
    createNotification,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
};
