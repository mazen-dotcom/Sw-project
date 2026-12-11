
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

        return res.end(html);
    }

    // Tasks API
    if (req.method === "GET" && routePath === "/api/tasks") {
        return  taskController.getTasks(req, res);

    }

    if (req.method === "POST" && routePath === "/api/tasks") {
        return taskController.createTask(req, res);
    }

    const statusRoute = routePath.match(
        /^\/api\/tasks\/([^/]+)\/status$/
    );

    if (statusRoute && req.method === "PATCH") {
        return taskController.changeTaskStatus(
            req,
            res,
            statusRoute[1]
        );

    }

    const taskRoute = routePath.match(
        /^\/api\/tasks\/([^/]+)$/
    );

    if (taskRoute && req.method === "PUT") {
        return  taskController.updateTask(
            req,
            res,
            taskRoute[1]
        );

    }

    if (taskRoute && req.method === "DELETE") {
        return  taskController.deleteTask(
            req,
            res,
            taskRoute[1]
        );

    }

    return false;
}

module.exports = TaskRoutes;
