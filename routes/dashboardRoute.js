const fs = require("fs");
const path = require("path");
const dashboardController = require("../controllers/dashboardController");

async function DashboardRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    if (req.method === "GET" && routePath === "/dashboard") {
        const filePath = path.join(__dirname, "../View/HTML/dashboard.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    if (req.method === "GET" && routePath === "/api/dashboard") {
        await dashboardController.openDashboard(req, res);
        return true;
    }

    return false;
}

module.exports = DashboardRoutes;
