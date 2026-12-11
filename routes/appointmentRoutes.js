
const fs = require("fs");
const path = require("path");
const appointmentController = require("../controllers/appointmentController");

async function AppointmentRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    // Appointments page
    if (
        req.method === "GET" &&
        routePath === "/appointments"
    ) {
        const filePath = path.join(__dirname, "../View/HTML/appointments.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    // Appointments API
    if (req.method === "GET" && routePath === "/api/appointments") {
        await appointmentController.getAppointments(req, res);
        return true;
    }

    if (req.method === "POST" && routePath === "/api/appointments") {
        await appointmentController.createAppointment(req, res);
        return true;
    }

    const appointmentRoute = routePath.match(
        /^\/api\/appointments\/([^/]+)$/
    );

    if (appointmentRoute && req.method === "PUT") {
        await appointmentController.updateAppointment(
            req,
            res,
            appointmentRoute[1]
        );
        return true;
    }

    if (appointmentRoute && req.method === "DELETE") {
        await appointmentController.deleteAppointment(
            req,
            res,
            appointmentRoute[1]
        );
        return true;
    }

    return false;
}

module.exports = AppointmentRoutes;
