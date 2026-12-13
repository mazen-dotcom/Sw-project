const db = require("../database/db");
const { getPeriodConditionSql } = require("./expenseModel");

function round2(value) {
    return Math.round(Number(value) * 100) / 100;
}

function normalizeCategory(category) {
    const value = typeof category === "string" ? category.trim() : "";
    return value && value.toUpperCase() !== "ALL" ? value : null;
}

function calculateProgress(goal) {
    if (goal.targetValue <= 0) {
        return 0;
    }

    const percentage = (goal.progressValue / goal.targetValue) * 100;
    return Math.min(100, Math.round(percentage * 100) / 100);
}

function determineBudgetStatus(allocatedAmount, spentAmount, threshold) {
    if (spentAmount > allocatedAmount) {
        return "EXCEEDED";
    }

    if (spentAmount >= (allocatedAmount * threshold) / 100) {
        return "THRESHOLD_REACHED";
    }

    return "BELOW_THRESHOLD";
}

async function calculateSpending(userId, period, category) {
    const params = [userId];
    const normalizedCategory = normalizeCategory(category);
    let categoryCondition = "";

    if (normalizedCategory) {
        categoryCondition = " AND Category = ?";
        params.push(normalizedCategory);
    }

    const [rows] = await db.execute(
        `SELECT COALESCE(SUM(Amount), 0) AS totalAmount
         FROM Expenses
         WHERE UserId = ? AND ${getPeriodConditionSql(period)}${categoryCondition}`,
        params
    );

    return round2(rows[0].totalAmount);
}

async function calculateExpenseTotal(userId, period, category) {
    return calculateSpending(userId, period, category);
}

async function findApplicableBudgets(userId, period, category) {
    const params = [userId];
    let periodCondition = "";
    let categoryCondition = "";
    const normalizedPeriod = String(period || "ALL").trim().toUpperCase();
    const normalizedCategory = normalizeCategory(category);

    if (normalizedPeriod !== "ALL") {
        periodCondition = " AND Period = ?";
        params.push(normalizedPeriod);
    }

    if (normalizedCategory) {
        categoryCondition = " AND Category = ?";
        params.push(normalizedCategory);
    }

    const [rows] = await db.execute(
        `SELECT
            BudgetId AS budgetId,
            AllocatedAmount AS allocatedAmount,
            Period AS period,
            Category AS category,
            Threshold AS threshold
         FROM Budgets
         WHERE UserId = ?${periodCondition}${categoryCondition}
         ORDER BY Period ASC, Category ASC`,
        params
    );

    return rows.map((row) => ({
        budgetId: row.budgetId,
        allocatedAmount: round2(row.allocatedAmount),
        period: row.period,
        category: row.category,
        threshold: Number(row.threshold) || 80
    }));
}

async function getFinancialSummary(userId, period, category) {
    const totalExpenses = await calculateExpenseTotal(userId, period, category);
    const applicableBudgets = await findApplicableBudgets(userId, period, category);

    const budgets = [];

    for (const budget of applicableBudgets) {
        const spent = await calculateSpending(userId, budget.period, budget.category);
        const allocatedAmount = round2(budget.allocatedAmount);
        const applicableExpenses = round2(spent);
        const percentUsed = allocatedAmount > 0
            ? round2((applicableExpenses / allocatedAmount) * 100)
            : 0;

        budgets.push({
            budgetId: budget.budgetId,
            category: budget.category,
            period: budget.period,
            allocatedAmount,
            threshold: budget.threshold,
            spent: applicableExpenses,
            applicableExpenses,
            remaining: round2(allocatedAmount - applicableExpenses),
            remainingBudget: round2(allocatedAmount - applicableExpenses),
            percentUsed,
            status: determineBudgetStatus(allocatedAmount, applicableExpenses, budget.threshold)
        });
    }

    const hasBudget = budgets.length > 0;
    const allocatedBudget = hasBudget
        ? round2(budgets.reduce((sum, budget) => sum + budget.allocatedAmount, 0))
        : null;
    const applicableExpenses = hasBudget
        ? round2(budgets.reduce((sum, budget) => sum + budget.applicableExpenses, 0))
        : totalExpenses;

    return {
        totalExpenses,
        allocatedBudget,
        applicableExpenses,
        remainingBudget: hasBudget ? round2(allocatedBudget - applicableExpenses) : null,
        hasBudget,
        budgets
    };
}

async function listCategories(userId) {
    const [rows] = await db.execute(
        `SELECT Category AS category FROM Expenses WHERE UserId = ?
         UNION
         SELECT Category AS category FROM Budgets WHERE UserId = ?
         ORDER BY category ASC`,
        [userId, userId]
    );

    return rows.map((row) => row.category).filter(Boolean);
}

async function getGoalProgressSummary(userId) {
    const [rows] = await db.execute(
        `SELECT
            GoalId AS goalId,
            Title AS title,
            TargetValue AS targetValue,
            ProgressValue AS progressValue,
            DATE_FORMAT(TargetDate, '%Y-%m-%d') AS targetDate
         FROM Goals
         WHERE UserId = ?
         ORDER BY TargetDate ASC, Title ASC`,
        [userId]
    );

    const goals = rows.map((row) => {
        const goal = {
            goalId: row.goalId,
            title: row.title,
            targetValue: round2(row.targetValue),
            progressValue: round2(row.progressValue),
            targetDate: row.targetDate
        };

        return {
            ...goal,
            progressPercentage: calculateProgress(goal)
        };
    });

    const completedGoals = goals.filter((goal) => goal.progressValue >= goal.targetValue).length;
    const averageProgress = goals.length > 0
        ? round2(goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length)
        : 0;

    return {
        totalGoals: goals.length,
        completedGoals,
        averageProgress,
        goals
    };
}

module.exports = {
    calculateExpenseTotal,
    findApplicableBudgets,
    getFinancialSummary,
    listCategories,
    getGoalProgressSummary
};
