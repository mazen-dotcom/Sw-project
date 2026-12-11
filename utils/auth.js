const { isValidUuid } = require("./validation");

function getUserId(req) {
    const cookies = (req && req.headers && req.headers.cookie) || "";

    for (const cookie of cookies.split(";")) {
        const separatorIndex = cookie.indexOf("=");

        if (separatorIndex === -1) {
            continue;
        }

        const name = cookie.slice(0, separatorIndex).trim();

        if (name !== "userId") {
            continue;
        }

        try {
            const value = decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
            return isValidUuid(value) ? value : null;
        } catch {
            return null;
        }
    }

    return null;
}

function requireUser(req, res, sendResponse) {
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

module.exports = {
    getUserId,
    requireUser
};
