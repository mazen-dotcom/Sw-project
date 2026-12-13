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

        return res.end(html) ;
    }

    // Events API
    if (req.method === "GET" && routePath === "/api/events") {
       return  await eventController.getEvents(req, res);

    }

    if (req.method === "POST" && routePath === "/api/events") {
       return  await eventController.createEvent(req, res);

    }

    if (req.method === "GET" && routePath === "/api/events/reminders") {
      return   await eventController.getReminders(req, res);

    }

    const settingsRoute = routePath.match(/^\/api\/events\/([^/]+)\/notifications$/);

    if (settingsRoute && req.method === "PUT") {
       return  await eventController.configureNotifications(req, res, settingsRoute[1]);

    }

    const eventRoute = routePath.match(/^\/api\/events\/([^/]+)$/);

    if (eventRoute && req.method === "PUT") {
      return   await eventController.modifyEvent(req, res, eventRoute[1]);

    }

    if (eventRoute && req.method === "DELETE") {
      return   await eventController.deleteEvent(req, res, eventRoute[1]);

    }

    return false;
}

module.exports = EventRoutes;
