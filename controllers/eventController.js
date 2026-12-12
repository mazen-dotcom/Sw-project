const { randomUUID } = require("crypto");
const sendResponse = require("../utils/sendResponse");
const { requireUser, parseBody } = require("../utils/controllerHelpers");
const { isValidUuid, toNumber } = require("../utils/validation");
const eventModel = require("../models/eventModel");
const notificationModel = require("../models/notificationModel");
const reminderService = require("../services/eventReminderService");

const MAX_NOTIFY_MINUTES = 10080; // أسبوع
const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

// "2026-12-14T14:30" -> "2026-12-14 14:30:00" (أو null لو غلط)
function normalizeDateTime(value) {
    if (typeof value !== "string") {
        return null;
    }

    const match = value.trim().match(DATE_TIME_PATTERN);

    if (!match) {
        return null;
    }

    const [, year, month, day, hour, minute, second = "00"] = match;
    const date = new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +second));

    if (
        date.getUTCFullYear() !== +year ||
        date.getUTCMonth() !== +month - 1 ||
        date.getUTCDate() !== +day ||
        date.getUTCHours() !== +hour ||
        date.getUTCMinutes() !== +minute
    ) {
        return null;
    }

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

function validateNotificationSettings(input) {
    const errors = [];
    const enabled = input.notificationsEnabled;
    const minutes = input.notifyBeforeMinutes === undefined
        ? 0
        : toNumber(input.notifyBeforeMinutes);

    if (typeof enabled !== "boolean") {
        errors.push("Notifications setting must be on or off");
    }

    if (!Number.isInteger(minutes) || minutes < 0 || minutes > MAX_NOTIFY_MINUTES) {
        errors.push(`Lead time must be a whole number of minutes between 0 and ${MAX_NOTIFY_MINUTES}`);
    }

    return {
        errors,
        settings: {
            notificationsEnabled: enabled === true,
            notifyBeforeMinutes: Number.isInteger(minutes) ? minutes : 0
        }
    };
}

function validateEvent(body, { withSettings = false } = {}) {
    const input = body && typeof body === "object" ? body : {};
    const errors = [];
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const dateTime = normalizeDateTime(input.dateTime);

    if (!title || title.length > 200) {
        errors.push("Title is required and must not exceed 200 characters");
    }

    if (!dateTime) {
        errors.push("A valid date and time is required");
    }

    let settings = { notificationsEnabled: false, notifyBeforeMinutes: 0 };

    if (withSettings && input.notificationsEnabled !== undefined) {
        const result = validateNotificationSettings(input);
        errors.push(...result.errors);
        settings = result.settings;
    }

    return { errors, event: { title, dateTime, ...settings } };
}

async function findOwnedEvent(res, eventId, userId) {
    const event = isValidUuid(eventId) ? await eventModel.findById(eventId, userId) : null;

    if (!event) {
        sendResponse(res, 404, { success: false, message: "Event not found" });
        return null;
    }

    return event;
}

async function getEvents(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    return sendResponse(res, 200, {
        success: true,
        events: await eventModel.findByUserId(userId)
    });
}

async function createEvent(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, event } = validateEvent(body, { withSettings: true });

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid event details",
            errors
        });
    }

    const eventId = randomUUID();
    const created = await eventModel.createEvent({ eventId, userId, ...event });

    if (!created) {
        return sendResponse(res, 500, { success: false, message: "Error creating event" });
    }

    return sendResponse(res, 201, {
        success: true,
        message: "Event created successfully",
        event: await eventModel.findById(eventId, userId)
    });
}

async function modifyEvent(req, res, eventId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedEvent(res, eventId, userId))) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, event } = validateEvent(body);

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid event details",
            errors
        });
    }

    await eventModel.updateEvent({ eventId, userId, title: event.title, dateTime: event.dateTime });

    return sendResponse(res, 200, {
        success: true,
        message: "Event updated successfully",
        event: await eventModel.findById(eventId, userId)
    });
}

async function deleteEvent(req, res, eventId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedEvent(res, eventId, userId))) {
        return;
    }

    await eventModel.deleteEvent(eventId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Event deleted successfully"
    });
}

async function configureNotifications(req, res, eventId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedEvent(res, eventId, userId))) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, settings } = validateNotificationSettings(body && typeof body === "object" ? body : {});

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid notification settings",
            errors
        });
    }

    await eventModel.updateNotificationSettings({ eventId, userId, ...settings });

    return sendResponse(res, 200, {
        success: true,
        message: "Notification settings saved",
        event: await eventModel.findById(eventId, userId)
    });
}

// الصفحة بتعمل polling على الـ endpoint ده عشان تعرض Toast لما reminder يجي (UC-25)
async function getReminders(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const issued = await reminderService.issueDueReminders(userId);
    const notifications = await notificationModel.findByUserId(userId);

    return sendResponse(res, 200, {
        success: true,
        issuedCount: issued.length,
        reminders: notifications.filter(
            (notification) => notification.type === "EVENT_REMINDER" && !notification.isRead
        )
    });
}

module.exports = {
    getEvents,
    createEvent,
    modifyEvent,
    deleteEvent,
    configureNotifications,
    getReminders
};
