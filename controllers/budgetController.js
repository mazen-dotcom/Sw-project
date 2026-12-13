const { randomUUID } = require("crypto");
const sendResponse = require("../utils/sendResponse");
const { requireUser, parseBody } = require("../utils/controllerHelpers");
const { isValidUuid, toNumber } = require("../utils/validation");
const budgetModel = require("../models/budgetModel");
const alertService = require("../Services/budgetAlertService");

const PERIODS = ["WEEKLY", "MONTHLY", "SEMESTER", "YEARLY"];
const MAX_AMOUNT = 1e12;

function round2(value) {
    return Math.round(value * 100) / 100;
}

function validateBudget(body) {
    const input = body && typeof body === "object" ? body : {};
    const errors = [];
    const category = typeof input.category === "string" ? input.category.trim() : "";
    const period = typeof input.period === "string" ? input.period.trim().toUpperCase() : "";
    const allocatedAmount = toNumber(input.allocatedAmount);
    const threshold = input.threshold === undefined || input.threshold === ""
        ? 80
        : toNumber(input.threshold);

    if (!category || category.length > 100) {
        errors.push("Category is required and must not exceed 100 characters");
    }

    if (!PERIODS.includes(period)) {
        errors.push("Period must be weekly, monthly, semester, or yearly");
    }

    if (!Number.isFinite(allocatedAmount) || allocatedAmount <= 0 || allocatedAmount > MAX_AMOUNT) {
        errors.push("Allocated amount must be greater than 0");
    }

    if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 100) {
        errors.push("Alert threshold must be between 1 and 100 percent");
    }

    return {
        errors,
        budget: {
            category,
            period,
            allocatedAmount: Number.isFinite(allocatedAmount) ? round2(allocatedAmount) : allocatedAmount,
            threshold: Number.isFinite(threshold) ? round2(threshold) : threshold
        }
    };
}

async function findOwnedBudget(res, budgetId, userId) {
    const budget = isValidUuid(budgetId) ? await budgetModel.findById(budgetId, userId) : null;

    if (!budget) {
        sendResponse(res, 404, { success: false, message: "Budget not found" });
        return null;
    }

    return budget;
}

function handleSaveError(res, error) {
    if (error && error.code === "ER_DUP_ENTRY") {
        return sendResponse(res, 409, {
            success: false,
            message: "A budget for this category and period already exists"
        });
    }

    throw error;
}

async function getBudgets(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    return sendResponse(res, 200, {
        success: true,
        budgets: await alertService.getBudgetStatuses(userId)
    });
}

async function createBudget(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, budget } = validateBudget(body);

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid budget details",
            errors
        });
    }

    const budgetId = randomUUID();

    try {
        await budgetModel.createBudget({ budgetId, userId, ...budget });
    } catch (error) {
        return handleSaveError(res, error);
    }

    const alerts = await alertService.evaluateBudgetSafely(userId);
    const saved = await budgetModel.findById(budgetId, userId);

    return sendResponse(res, 201, {
        success: true,
        message: "Budget created successfully",
        budget: await alertService.describeBudget(userId, saved),
        alerts
    });
}

async function updateBudget(req, res, budgetId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedBudget(res, budgetId, userId))) {
        return;
    }

    const body = await parseBody(req, res);

    if (body === null) {
        return;
    }

    const { errors, budget } = validateBudget(body);

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid budget details",
            errors
        });
    }

    try {
        await budgetModel.updateBudget({ budgetId, userId, ...budget });
    } catch (error) {
        return handleSaveError(res, error);
    }

    const alerts = await alertService.evaluateBudgetSafely(userId);
    const saved = await budgetModel.findById(budgetId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Budget updated successfully",
        budget: await alertService.describeBudget(userId, saved),
        alerts
    });
}

async function deleteBudget(req, res, budgetId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    if (!(await findOwnedBudget(res, budgetId, userId))) {
        return;
    }

    await budgetModel.deleteBudget(budgetId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Budget deleted successfully"
    });
}

async function calculateRemainingBudget(req, res, budgetId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const budget = await findOwnedBudget(res, budgetId, userId);

    if (!budget) {
        return;
    }

    return sendResponse(res, 200, {
        success: true,
        budget: await alertService.describeBudget(userId, budget)
    });
}

module.exports = {
    getBudgets,
    createBudget,
    updateBudget,
    deleteBudget,
    calculateRemainingBudget
};
