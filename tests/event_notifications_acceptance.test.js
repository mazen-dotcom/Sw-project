const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");

const db = require("../database/db");
const eventController = require("../controllers/eventController");
const reminderService = require("../Services/eventReminderService");

const USER_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const DISABLED_EVENT_ID = "33333333-3333-4333-8333-333333333333";
const NOT_DUE_EVENT_ID = "44444444-4444-4444-8444-444444444444";

let store;

function formatMysqlDateTime(date) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function resetStore() {
    const dueDateTime = formatMysqlDateTime(new Date(Date.now() + 5 * 60000));
    const futureDateTime = formatMysqlDateTime(new Date(Date.now() + 2 * 60 * 60000));

    store = {
        events: new Map([
            [EVENT_ID, {
                eventId: EVENT_ID,
                userId: USER_ID,
                title: "Project Team Demo Presentation",
                dateTime: dueDateTime,
                NotificationsEnabled: 0,
                NotifyBeforeMinutes: 0,
                ReminderSent: 0
            }],
            [DISABLED_EVENT_ID, {
                eventId: DISABLED_EVENT_ID,
                userId: USER_ID,
                title: "Disabled reminder event",
                dateTime: dueDateTime,
                NotificationsEnabled: 0,
                NotifyBeforeMinutes: 30,
                ReminderSent: 0
            }],
            [NOT_DUE_EVENT_ID, {
                eventId: NOT_DUE_EVENT_ID,
                userId: USER_ID,
                title: "Future event",
                dateTime: futureDateTime,
                NotificationsEnabled: 1,
                NotifyBeforeMinutes: 30,
                ReminderSent: 0
            }]
        ]),
        notifications: new Map()
    };
}

// Replace only the pool method used by the models; no real database is touched.
db.execute = async (sql, params = []) => {
    const query = sql.replace(/\s+/g, " ").trim();

    if (query.includes("FROM Events") && query.includes("WHERE EventId = ? AND UserId = ?")) {
        const event = store.events.get(params[0]);
        if (!event || event.userId !== params[1]) {
            return [[]];
        }

        return [[{
            eventId: event.eventId,
            title: event.title,
            dateTime: event.dateTime.replace(" ", "T"),
            notificationsEnabled: event.NotificationsEnabled,
            notifyBeforeMinutes: event.NotifyBeforeMinutes
        }]];
    }

    if (query.startsWith("UPDATE Events SET NotificationsEnabled = ?")) {
        const [enabled, minutes, eventId, userId] = params;
        const event = store.events.get(eventId);
        if (!event || event.userId !== userId) {
            return [{ affectedRows: 0 }];
        }

        event.NotificationsEnabled = enabled;
        event.NotifyBeforeMinutes = minutes;
        event.ReminderSent = 0;
        return [{ affectedRows: 1 }];
    }

    if (query.includes("FROM Events") && query.includes("NotificationsEnabled = 1")) {
        const now = Date.now();
        const rows = [...store.events.values()]
            .filter((event) => event.NotificationsEnabled === 1 &&
                event.ReminderSent === 0 &&
                (!params[0] || event.userId === params[0]) &&
                new Date(event.dateTime).getTime() >= now - 10 * 60000 &&
                new Date(event.dateTime).getTime() - event.NotifyBeforeMinutes * 60000 <= now)
            .map((event) => ({
                eventId: event.eventId,
                userId: event.userId,
                title: event.title,
                dateTime: event.dateTime.replace(" ", "T"),
                notifyBeforeMinutes: event.NotifyBeforeMinutes
            }));

        return [rows];
    }

    if (query.startsWith("UPDATE Events SET ReminderSent = 1")) {
        const event = store.events.get(params[0]);
        if (!event || event.ReminderSent === 1) {
            return [{ affectedRows: 0 }];
        }

        event.ReminderSent = 1;
        return [{ affectedRows: 1 }];
    }

    if (query.startsWith("INSERT INTO Notifications")) {
        const [notificationId, userId, message, type] = params;
        store.notifications.set(notificationId, {
            notificationId,
            userId,
            message,
            type,
            createdAt: formatMysqlDateTime(new Date()).replace(" ", "T"),
            isRead: 0
        });
        return [{ affectedRows: 1 }];
    }

    if (query.includes("FROM Notifications") && query.includes("WHERE UserId = ?")) {
        const rows = [...store.notifications.values()]
            .filter((notification) => notification.userId === params[0])
            .map((notification) => ({ ...notification }));
        return [rows];
    }

    throw new Error(`Unexpected SQL in AT-10 test: ${query}`);
};

function createMockReq({ cookie = "", body = null, url = "/api/events" } = {}) {
    const payload = body === null ? "" : JSON.stringify(body);
    const req = Readable.from(payload ? [payload] : []);
    req.url = url;
    req.headers = {
        host: "localhost",
        cookie
    };
    return req;
}

function createMockRes() {
    let statusCode = null;
    let bodyText = "";

    return {
        writableEnded: false,
        writeHead(code) {
            statusCode = code;
        },
        end(chunk = "") {
            bodyText += chunk;
            this.writableEnded = true;
        },
        get statusCode() {
            return statusCode;
        },
        json() {
            return JSON.parse(bodyText);
        }
    };
}

test("AT-10: user configures event notifications and receives a notification when due", async () => {
    resetStore();

    // Precondition: notifications are disabled and no reminder time settings are saved yet.
    let issued = await reminderService.issueDueReminders(USER_ID);
    assert.equal(issued.length, 0);
    assert.equal(store.notifications.size, 0);

    // Configure notifications: enable reminders 30 minutes before the event.
    const configureReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: `/api/events/${EVENT_ID}/notifications`,
        body: {
            notificationsEnabled: true,
            notifyBeforeMinutes: 30
        }
    });
    const configureRes = createMockRes();

    await eventController.configureNotifications(configureReq, configureRes, EVENT_ID);

    assert.equal(configureRes.statusCode, 200);
    assert.equal(configureRes.json().success, true);
    assert.equal(configureRes.json().event.notificationsEnabled, true);
    assert.equal(configureRes.json().event.notifyBeforeMinutes, 30);
    assert.equal(store.events.get(EVENT_ID).NotificationsEnabled, 1);
    assert.equal(store.events.get(EVENT_ID).NotifyBeforeMinutes, 30);
    assert.equal(store.events.get(EVENT_ID).ReminderSent, 0);

    // At the configured reminder time, exactly one EVENT_REMINDER is issued.
    issued = await reminderService.issueDueReminders(USER_ID);
    assert.equal(issued.length, 1);
    assert.equal(issued[0].type, "EVENT_REMINDER");
    assert.equal(issued[0].userId, USER_ID);
    assert.match(issued[0].message, /Project Team Demo Presentation/);
    assert.equal(store.notifications.size, 1);

    // The due-reminder endpoint returns the issued unread reminder.
    const remindersReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: "/api/events/reminders"
    });
    const remindersRes = createMockRes();
    await eventController.getReminders(remindersReq, remindersRes);

    assert.equal(remindersRes.statusCode, 200);
    assert.equal(remindersRes.json().reminders.length, 1);
    assert.equal(remindersRes.json().reminders[0].type, "EVENT_REMINDER");

    // Claiming prevents a duplicate reminder on the next scheduler run.
    issued = await reminderService.issueDueReminders(USER_ID);
    assert.equal(issued.length, 0);
    assert.equal(store.notifications.size, 1);
});

test("AT-10: no notification is issued for disabled or not-yet-due events", async () => {
    resetStore();

    const issued = await reminderService.issueDueReminders(USER_ID);

    assert.equal(issued.length, 0);
    assert.equal(store.notifications.size, 0);
    assert.equal(store.events.get(DISABLED_EVENT_ID).ReminderSent, 0);
    assert.equal(store.events.get(NOT_DUE_EVENT_ID).ReminderSent, 0);
});

test("AT-10: invalid notification settings are rejected and existing settings are preserved", async () => {
    resetStore();

    const req = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: `/api/events/${EVENT_ID}/notifications`,
        body: {
            notificationsEnabled: "yes",
            notifyBeforeMinutes: -1
        }
    });
    const res = createMockRes();

    await eventController.configureNotifications(req, res, EVENT_ID);

    assert.equal(res.statusCode, 400);
    assert.equal(res.json().success, false);
    assert.equal(store.events.get(EVENT_ID).NotificationsEnabled, 0);
    assert.equal(store.events.get(EVENT_ID).NotifyBeforeMinutes, 0);
});

test("AT-10: configuring notifications requires authentication", async () => {
    resetStore();

    const req = createMockReq({
        url: `/api/events/${EVENT_ID}/notifications`,
        body: {
            notificationsEnabled: true,
            notifyBeforeMinutes: 30
        }
    });
    const res = createMockRes();

    await eventController.configureNotifications(req, res, EVENT_ID);

    assert.equal(res.statusCode, 401);
    assert.equal(store.events.get(EVENT_ID).NotificationsEnabled, 0);
});
