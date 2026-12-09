const fs = require("fs");
const path = require("path");
const goalController = require("../controllers/goalController");

async function GoalRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    // Goals page
    if (req.method === "GET" && (routePath === "/goal" || routePath === "/goals")) {
        const filePath = path.join(__dirname, "../View/HTML/goal.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    // Goals API
    if (req.method === "GET" && routePath === "/api/goals") {
        await goalController.getGoals(req, res);
        return true;
    }

    if (req.method === "POST" && routePath === "/api/goals") {
        await goalController.createGoal(req, res);
        return true;
    }

    const goalRoute = routePath.match(/^\/api\/goals\/([^/]+)$/);

    if (goalRoute && req.method === "PUT") {
        await goalController.updateGoal(req, res, goalRoute[1]);
        return true;
    }

    if (goalRoute && req.method === "DELETE") {
        await goalController.deleteGoal(req, res, goalRoute[1]);
        return true;
    }

    return false;
}

module.exports = GoalRoutes;
