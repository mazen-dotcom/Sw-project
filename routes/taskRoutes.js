
const fs = require("fs");
const path = require("path");
const taskController = require("../controllers/taskController");

async function TaskRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    // Tasks page
    if (
        req.method === "GET" &&
        routePath === "/tasks"
    ) {
        const filePath = path.join(__dirname, "../View/HTML/tasks.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    // Tasks API
    if (req.method === "GET" && routePath === "/api/tasks") {
        await taskController.getTasks(req, res);
        return true;
    }

    if (req.method === "POST" && routePath === "/api/tasks") {
        await taskController.createTask(req, res);
        return true;
    }

    const taskRoute = routePath.match(
        /^\/api\/tasks\/([^/]+)$/
    );

    if (taskRoute && req.method === "PUT") {
        await taskController.updateTask(
            req,
            res,
            taskRoute[1]
        );
        return true;
    }

    if (taskRoute && req.method === "DELETE") {
        await taskController.deleteTask(
            req,
            res,
            taskRoute[1]
        );
        return true;
    }

    return false;
}

module.exports = TaskRoutes;
