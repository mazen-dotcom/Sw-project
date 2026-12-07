const userController = require("../controllers/userController");
const sendResponse = require("../utils/sendResponse");

async function UserRoutes(req,res){
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    const pathname = url.pathname;
    // /login
    if(req.method == "POST",pathname==='/login'){
        return userController.login(req,res);
    }
    // /register
    if(req.method == "POST",pathname==='/register'){
        return userController.register(req,res);
    }
    // undefined
    sendResponse(res, 404, {
        success: false,
        message: "Route not found"
    });
}