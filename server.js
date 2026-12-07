
const http = require("http");
const userRoutes = require("./routes/userRoutes");

const server = http.createServer(async (req, res) => {
    try {
        await userRoutes(req, res);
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
});
