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
       return  res.end(html);

    }

    // Budgets API
    if (routePath === "/api/budgets") {
        if (req.method === "GET") {
          return   await budgetController.getBudgets(req, res);

        }

        if (req.method === "POST") {
           return  await budgetController.createBudget(req, res);

        }
    }

    const remainingRoute = routePath.match(/^\/api\/budgets\/([^/]+)\/remaining$/);

    if (remainingRoute && req.method === "GET") {
       return  await budgetController.calculateRemainingBudget(req, res, remainingRoute[1]);

    }

    const budgetRoute = routePath.match(/^\/api\/budgets\/([^/]+)$/);

    if (budgetRoute && req.method === "PUT") {
       return  await budgetController.updateBudget(req, res, budgetRoute[1]);

    }

    if (budgetRoute && req.method === "DELETE") {
       return  await budgetController.deleteBudget(req, res, budgetRoute[1]);

    }

    // Expenses API
    if (routePath === "/api/expenses") {
        if (req.method === "GET") {
          return   await expenseController.getExpenses(req, res);

        }

        if (req.method === "POST") {
           return  await expenseController.submitExpense(req, res);

        }
    }

    if (req.method === "GET" && routePath === "/api/expenses/totals") {
       return  await expenseController.getTotals(req, res);

    }

    const expenseRoute = routePath.match(/^\/api\/expenses\/([^/]+)$/);

    if (expenseRoute && req.method === "PUT") {
      return   await expenseController.modifyExpense(req, res, expenseRoute[1]);

    }

    if (expenseRoute && req.method === "DELETE") {
       return  await expenseController.deleteExpense(req, res, expenseRoute[1]);

    }

    return false;
}

module.exports = FinanceRoutes;
