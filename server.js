const http = require("http");
const userRoutes = require("./routes/userRoutes");
const dashboardRoutes = require("./routes/dashboardRoute");
const profileRoutes = require("./routes/profileRoute");
const goalRoutes = require("./routes/goalRoute");
const appointmentRoutes = require("./routes/appointmentRoutes");
const taskRoutes = require("./routes/taskRoutes");
const eventRoutes = require("./routes/eventRoute");
const financeRoutes = require("./routes/financeRoute");
const summaryRoutes = require("./routes/summaryRoute");
const notificationRoutes = require("./routes/notificationRoute");
const sendResponse = require("./utils/sendResponse");
const { startReminderScheduler } = require("./Services/eventReminderService");

const server = http.createServer(async (req, res) => {
    try {
        await userRoutes(req, res);

        if (!res.writableEnded) {
            await dashboardRoutes(req, res);
        }

        if (!res.writableEnded) {
            await profileRoutes(req, res);
        }

        if (!res.writableEnded) {
            await goalRoutes(req, res);
        }

        if (!res.writableEnded) {
            await appointmentRoutes(req, res);
        }

        if (!res.writableEnded) {
            await taskRoutes(req, res);
        }

        if (!res.writableEnded) {
            await eventRoutes(req, res);
        }

        if (!res.writableEnded) {
            await financeRoutes(req, res);
        }

        if (!res.writableEnded) {
            await summaryRoutes(req, res);
        }

        if (!res.writableEnded) {
            const handled = await notificationRoutes(req, res);

            if (!handled && !res.writableEnded) {
                sendResponse(res, 404, {
                    success: false,
                    message: "Route not found"
                });
            }
        }
    } catch (error) {
        console.error(error);

        if (!res.writableEnded) {
            res.writeHead(500, {
                "Content-Type": "application/json"
            });

            res.end(JSON.stringify({
                success: false,
                message: "Internal Server Error"
            }));
        }
    }
});

server.listen(3001, () => {
    console.log("Server running at http://localhost:3001");
    startReminderScheduler();
});
