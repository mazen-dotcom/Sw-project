const { randomUUID } = require("crypto");
const budgetModel = require("../models/budgetModel");
const expenseModel = require("../models/expenseModel");
const notificationModel = require("../models/notificationModel");

const DEFAULT_THRESHOLD = 80;

function round2(value) {
    return Math.round(Number(value) * 100) / 100;
}

// BudgetStatus: BELOW_THRESHOLD | THRESHOLD_REACHED | EXCEEDED
function determineStatus(allocatedAmount, spent, threshold = DEFAULT_THRESHOLD) {
    if (spent > allocatedAmount) {
        return "EXCEEDED";
    }

    if (spent >= (allocatedAmount * threshold) / 100) {
        return "THRESHOLD_REACHED";
    }

    return "BELOW_THRESHOLD";
}

// بيحسب spent / remaining / status لميزانية واحدة (UC-33 calculateRemainingBudget)
async function describeBudget(userId, budget) {
    const spent = await expenseModel.calculateSpending(userId, budget.period, budget.category);
    const percentUsed = budget.allocatedAmount > 0
        ? round2((spent / budget.allocatedAmount) * 100)
        : 0;

    return {
        budgetId: budget.budgetId,
        category: budget.category,
        period: budget.period,
        allocatedAmount: budget.allocatedAmount,
        threshold: budget.threshold,
        spent,
        remaining: round2(budget.allocatedAmount - spent),
        percentUsed,
        status: determineStatus(budget.allocatedAmount, spent, budget.threshold)
    };
}

async function getBudgetStatuses(userId) {
    const budgets = await budgetModel.findApplicableBudgets(userId);
    return Promise.all(budgets.map((budget) => describeBudget(userId, budget)));
}

function createBudgetAlert(userId, described) {
    const exceeded = described.status === "EXCEEDED";
    const money = (value) => Number(value).toFixed(2);
    const message = exceeded
        ? `${described.category} budget (${described.period}) exceeded: spent ${money(described.spent)} of ${money(described.allocatedAmount)}.`
        : `${described.category} budget (${described.period}) reached ${described.threshold}% alert threshold: spent ${money(described.spent)} of ${money(described.allocatedAmount)}.`;

    return {
        notificationId: randomUUID(),
        userId,
        type: exceeded ? "BUDGET_EXCEEDED" : "BUDGET_THRESHOLD",
        message,
        budgetId: described.budgetId
    };
}

// UC-34: بتتنادى بعد أي تعديل في الـ expenses أو الـ budgets
async function deliverNotification(notification) {
    return notificationModel.createNotification(notification);
}

async function evaluateBudget(userId) {
    const statuses = await getBudgetStatuses(userId);
    const budgets = await budgetModel.findApplicableBudgets(userId);
    const lastStatusById = new Map(budgets.map((b) => [b.budgetId, b.lastAlertStatus]));
    const alerts = [];

    for (const described of statuses) {
        if (described.status === lastStatusById.get(described.budgetId)) {
            continue;
        }

        await budgetModel.updateLastAlertStatus(described.budgetId, userId, described.status);

        if (described.status === "BELOW_THRESHOLD") {
            continue;
        }

        const notification = createBudgetAlert(userId, described);
        await deliverNotification(notification);
        alerts.push(notification);
    }

    return alerts;
}

// الـ Alert ما يكسرش الـ request الأساسي لو حصل خطأ
async function evaluateBudgetSafely(userId) {
    try {
        return await evaluateBudget(userId);
    } catch (error) {
        console.error("Budget evaluation failed:", error.message);
        return [];
    }
}

module.exports = {
    determineStatus,
    describeBudget,
    getBudgetStatuses,
    evaluateBudget,
    evaluateBudgetSafely,
    deliverNotification
};
