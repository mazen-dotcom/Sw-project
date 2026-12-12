const { randomUUID } = require("crypto");
const sendResponse = require("../utils/sendResponse");
const { requireUser, parseBody } = require("../utils/controllerHelpers");
const { isValidUuid, isValidDate, toNumber } = require("../utils/validation");
const expenseModel = require("../models/expenseModel");
const alertService = require("../services/budgetAlertService");

const FILTER_PERIODS = ["ALL", "WEEKLY", "MONTHLY", "SEMESTER", "YEARLY"];
const MAX_AMOUNT = 1e12;

function round2(value) {
    return Math.round(value * 100) / 100;
}

function validateExpense(body) {
    const input = body && typeof body === "object" ? body : {};
    const errors = [];
    const amount = toNumber(input.amount);
    const date = typeof input.date === "string" ? input.date : "";
    const category = typeof input.category === "string" ? input.category.trim() : "";
    const description = typeof input.description === "string" ? input.description.trim() : "";

    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
        errors.push("Amount must be greater than 0");
    }

    if (!isValidDate(date)) {
        errors.push("A valid date is required");
    }

    if (!category || category.length > 100) {
        errors.push("Category is required and must not exceed 100 characters");
    }

    if (description.length > 500) {
        errors.push("Description must not exceed 500 characters");
    }

    return {
        errors,
        expense: {
            amount: Number.isFinite(amount) ? round2(amount) : amount,
            date,
            category,
            description
        }
    };
}

function readFilters(req) {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const period = String(url.searchParams.get("period") || "ALL").trim().toUpperCase();
    const category = String(url.searchParams.get("category") || "").trim();

    return {
        valid: FILTER_PERIODS.includes(period),
        period,
        category: category && category.toUpperCase() !== "ALL" ? category : null
    };
}

async function findOwnedExpense(res, expenseId, userId) {
    const expense = isValidUuid(expenseId) ? await expenseModel.findById(expenseId, userId) : null;

    if (!expense) {
        sendResponse(res, 404, { success: false, message: "Expense not found" });
        return null;
    }

    return expense;
}

// UC-32: مجموع المصروفات حسب (period, category)، بيرجّع 0.00 لو مفيش
async function getTotals(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const filters = readFilters(req);

    if (!filters.valid) {
        return sendResponse(res, 400, { success: false, message: "Invalid period filter" });
    }

    return sendResponse(res, 200, {
        success: true,
        period: filters.period,
        category: filters.category,
        total: await expenseModel.calculateSpending(userId, filters.period, filters.category)
    });
}

async function getExpenses(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const filters = readFilters(req);

    if (!filters.valid) {
        return sendResponse(res, 400, { success: false, message: "Invalid period filter" });
    }

    const expenses = await expenseModel.findByUserId(userId, filters);
    const total = round2(expenses.reduce((sum, expense) => sum + expense.amount, 0));

    return sendResponse(res, 200, {
        success: true,
        expenses,
        total,
        categories: await expenseModel.listCategories(userId)
    });
}

async function submitExpense(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, expense } = validateExpense(body);

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid expense details",
            errors
        });
    }

    const expenseId = randomUUID();
    const created = await expenseModel.createExpense({ expenseId, userId, ...expense });

    if (!created) {
        return sendResponse(res, 500, { success: false, message: "Error recording expense" });
    }

    // UC-34: تقييم الميزانيات فوراً بعد تسجيل المصروف
    const alerts = await alertService.evaluateBudgetSafely(userId);

    return sendResponse(res, 201, {
        success: true,
        message: "Expense recorded successfully",
        expense: await expenseModel.findById(expenseId, userId),
        alerts
    });
}

async function modifyExpense(req, res, expenseId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedExpense(res, expenseId, userId))) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, expense } = validateExpense(body);

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid expense details",
            errors
        });
    }

    await expenseModel.updateExpense({ expenseId, userId, ...expense });
    const alerts = await alertService.evaluateBudgetSafely(userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Expense updated successfully",
        expense: await expenseModel.findById(expenseId, userId),
        alerts
    });
}

async function deleteExpense(req, res, expenseId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedExpense(res, expenseId, userId))) {
        return;
    }

    await expenseModel.deleteExpense(expenseId, userId);
    const alerts = await alertService.evaluateBudgetSafely(userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Expense deleted successfully",
        alerts
    });
}

module.exports = {
    getTotals,
    getExpenses,
    submitExpense,
    modifyExpense,
    deleteExpense
};
