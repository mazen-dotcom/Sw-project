const fs = require("fs");
const path = require("path");
const summaryController = require("../controllers/summaryController");

async function SummaryRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    if (req.method === "GET" && routePath === "/summaries") {
        const filePath = path.join(__dirname, "../View/HTML/summaries.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    if (req.method === "GET" && routePath === "/api/summaries") {
        await summaryController.getSummaries(req, res);
        return true;
    }

    return false;
}

module.exports = SummaryRoutes;
