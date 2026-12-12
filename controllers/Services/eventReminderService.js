const { randomUUID } = require("crypto");
const eventModel = require("../models/eventModel");
const notificationModel = require("../models/notificationModel");

function buildReminderMessage(event) {
    const start = new Date(event.dateTime);
    const minutes = Math.max(0, Math.round((start.getTime() - Date.now()) / 60000));
    const when = minutes > 0
        ? `starts in ${minutes} minute${minutes === 1 ? "" : "s"}`
        : "is starting now";

    return `Reminder: "${event.title}" ${when} (${event.dateTime.replace("T", " ").slice(0, 16)}).`;
}

// UC-25: بيعمل Notification من نوع EVENT_REMINDER لكل event وقت الـ reminder بتاعه جه
async function issueDueReminders(userId = null) {
    const dueEvents = await eventModel.findDueReminders(userId);
    const issued = [];

    for (const event of dueEvents) {
        // لو scheduler تاني (أو request تاني) سبقنا، نتخطى
        if (!(await eventModel.claimReminder(event.eventId))) {
            continue;
        }

        const notification = {
            notificationId: randomUUID(),
            userId: event.userId,
            type: "EVENT_REMINDER",
            message: buildReminderMessage(event)
        };

        await notificationModel.createNotification(notification);
        issued.push(notification);
    }

    return issued;
}

function startReminderScheduler(intervalMs = 30000) {
    const run = () => {
        issueDueReminders().catch((error) => {
            console.error("Event reminder scheduler failed:", error.message);
        });
    };

    run();
    const timer = setInterval(run, intervalMs);

    if (typeof timer.unref === "function") {
        timer.unref();
    }

    return timer;
}

module.exports = {
    issueDueReminders,
    startReminderScheduler,
    buildReminderMessage
};
