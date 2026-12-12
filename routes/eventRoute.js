const fs = require("fs");
const path = require("path");
const eventController = require("../controllers/eventController");

async function EventRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    // Events page
    if (req.method === "GET" && (routePath === "/events" || routePath === "/event")) {
        const filePath = path.join(__dirname, "../View/HTML/events.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    // Events API
    if (req.method === "GET" && routePath === "/api/events") {
        await eventController.getEvents(req, res);
        return true;
    }

    if (req.method === "POST" && routePath === "/api/events") {
        await eventController.createEvent(req, res);
        return true;
    }

    if (req.method === "GET" && routePath === "/api/events/reminders") {
        await eventController.getReminders(req, res);
        return true;
    }

    const settingsRoute = routePath.match(/^\/api\/events\/([^/]+)\/notifications$/);

    if (settingsRoute && req.method === "PUT") {
        await eventController.configureNotifications(req, res, settingsRoute[1]);
        return true;
    }

    const eventRoute = routePath.match(/^\/api\/events\/([^/]+)$/);

    if (eventRoute && req.method === "PUT") {
        await eventController.modifyEvent(req, res, eventRoute[1]);
        return true;
    }

    if (eventRoute && req.method === "DELETE") {
        await eventController.deleteEvent(req, res, eventRoute[1]);
        return true;
    }

    return false;
}

module.exports = EventRoutes;
