const fs = require("fs");
const path = require("path");
const budgetController = require("../controllers/budgetController");
const expenseController = require("../controllers/expenseController");

async function FinanceRoutes(req, res, pathname) {
    const url = new URL(
        req.url,
        `http://${req.headers.host || "localhost"}`
    );
    const routePath = pathname || url.pathname;

    // Finance page
    if (req.method === "GET" && (routePath === "/finance" || routePath === "/budgets")) {
        const filePath = path.join(__dirname, "../View/HTML/finance.html");
        const html = fs.readFileSync(filePath);

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return true;
    }

    // Budgets API
    if (routePath === "/api/budgets") {
        if (req.method === "GET") {
            await budgetController.getBudgets(req, res);
            return true;
        }

        if (req.method === "POST") {
            await budgetController.createBudget(req, res);
            return true;
        }
    }

    const remainingRoute = routePath.match(/^\/api\/budgets\/([^/]+)\/remaining$/);

    if (remainingRoute && req.method === "GET") {
        await budgetController.calculateRemainingBudget(req, res, remainingRoute[1]);
        return true;
    }

    const budgetRoute = routePath.match(/^\/api\/budgets\/([^/]+)$/);

    if (budgetRoute && req.method === "PUT") {
        await budgetController.updateBudget(req, res, budgetRoute[1]);
        return true;
    }

    if (budgetRoute && req.method === "DELETE") {
        await budgetController.deleteBudget(req, res, budgetRoute[1]);
        return true;
    }

    // Expenses API
    if (routePath === "/api/expenses") {
        if (req.method === "GET") {
            await expenseController.getExpenses(req, res);
            return true;
        }

        if (req.method === "POST") {
            await expenseController.submitExpense(req, res);
            return true;
        }
    }

    if (req.method === "GET" && routePath === "/api/expenses/totals") {
        await expenseController.getTotals(req, res);
        return true;
    }

    const expenseRoute = routePath.match(/^\/api\/expenses\/([^/]+)$/);

    if (expenseRoute && req.method === "PUT") {
        await expenseController.modifyExpense(req, res, expenseRoute[1]);
        return true;
    }

    if (expenseRoute && req.method === "DELETE") {
        await expenseController.deleteExpense(req, res, expenseRoute[1]);
        return true;
    }

    return false;
}

module.exports = FinanceRoutes;
