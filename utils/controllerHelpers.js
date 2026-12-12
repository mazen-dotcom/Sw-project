const readBody = require("./readBody");
const sendResponse = require("./sendResponse");
const { getUserId } = require("./auth");

function requireUser(req, res) {
    const userId = getUserId(req);

    if (!userId) {
        sendResponse(res, 401, {
            success: false,
            message: "Authentication required"
        });
        return null;
    }

    return userId;
}

async function parseBody(req, res) {
    try {
        return await readBody(req);
    } catch (error) {
        sendResponse(res, 400, {
            success: false,
            message: error.message || "Invalid request body"
        });
        return null;
    }
}

module.exports = { requireUser, parseBody };
