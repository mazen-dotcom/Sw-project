const notificationController = require("../controllers/notificationController");

async function NotificationRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    if (req.method === "GET" && routePath === "/api/notifications") {
        await notificationController.getNotifications(req, res);
        return true;
    }

    if (req.method === "POST" && routePath === "/api/notifications") {
        await notificationController.createNotification(req, res);
        return true;
    }

    if (req.method === "PUT" && routePath === "/api/notifications/read-all") {
        await notificationController.markAllNotificationsAsRead(req, res);
        return true;
    }

    const readRoute = routePath.match(/^\/api\/notifications\/([^/]+)\/read$/);

    if (readRoute && req.method === "PUT") {
        await notificationController.markNotificationAsRead(req, res, readRoute[1]);
        return true;
    }

    const notificationRoute = routePath.match(/^\/api\/notifications\/([^/]+)$/);

    if (notificationRoute && req.method === "DELETE") {
        await notificationController.deleteNotification(req, res, notificationRoute[1]);
        return true;
    }

    return false;
}

module.exports = NotificationRoutes;
