const fs = require("fs");
const path = require("path");
const profileController = require("../controllers/profileController");

async function ProfileRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    if (req.method === "GET" && routePath === "/profile") {
        const filePath = path.join(__dirname, "../View/HTML/profile.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    if (req.method === "GET" && routePath === "/api/profile") {
        await profileController.viewProfile(req, res);
        return true;
    }

    if (req.method === "PUT" && routePath === "/api/profile") {
        await profileController.updateProfile(req, res);
        return true;
    }

    if (req.method === "PUT" && routePath === "/api/profile/password") {
        await profileController.changePassword(req, res);
        return true;
    }

    return false;
}

module.exports = ProfileRoutes;
