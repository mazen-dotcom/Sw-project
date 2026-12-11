const userController = require("../controllers/userController");
const { getUserId } = require("../utils/auth");
const fs = require("fs");
const path = require("path");

async function UserRoutes(req,res){
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );

    const pathname = url.pathname;
    if (req.method === "GET" && pathname === "/") {
        const destination = getUserId(req) ? "/dashboard" : "/login";
        res.writeHead(302, { Location: destination });
        return res.end();
    }
    // /login
    if(req.method == "POST" && pathname==='/api/login'){
        return userController.loginlogic(req,res);
    } if (req.method === "GET" && pathname === "/login"){
        const filePath = path.join(__dirname, "../View/HTML/login.html");

        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        return res.end(html);
    }
    // Serve CSS files
    if (req.method === "GET" && pathname.startsWith("/CSS/")) {
        const cssPath = path.join(__dirname, "../View", pathname);
        if (fs.existsSync(cssPath)) {
            const css = fs.readFileSync(cssPath);
            res.writeHead(200, { "Content-Type": "text/css" });
            return res.end(css);
        }
    }

// Serve JS files
    if (req.method === "GET" && pathname.startsWith("/Js/")) {
        const jsPath = path.join(__dirname, "../View", pathname);
        if (fs.existsSync(jsPath)) {
            const js = fs.readFileSync(jsPath);
            res.writeHead(200, { "Content-Type": "application/javascript" });
            return res.end(js);
        }
    }
    // /register
    if(req.method == "POST" && pathname==='/api/register'){
        return userController.register(req,res);
    }if(req.method === "GET" && pathname === "/register"){
        const filePath = path.join(__dirname, "../View/HTML/register.html");
        const html = fs.readFileSync(filePath);
        res.writeHead(200, { "Content-Type": "text/html" });
        return res.end(html);
    }




    if(req.method === "GET" && pathname === "/HTML/header.html"){
        const filePath = path.join(__dirname, "../View/HTML/header.html");
        const html = fs.readFileSync(filePath);
        res.writeHead(200, { "Content-Type": "text/html" });
        return res.end(html);
    }


    return false;
}
module.exports = UserRoutes;