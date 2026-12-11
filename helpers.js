
function sendJSON(res, statusCode, data) {

    res.writeHead(statusCode, {
        "Content-Type": "application/json"
    });

    res.end(JSON.stringify(data));

}

async function readBody(req) {

    let body = "";

    for await (const chunk of req) {
        body += chunk;
    }

    if (!body) {
        return {};
    }

    return JSON.parse(body);

}

module.exports = {
    sendJSON,
    readBody
};
