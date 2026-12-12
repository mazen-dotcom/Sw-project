const db = require("../database/db");

const BUDGET_SELECT = `
    SELECT
        BudgetId AS budgetId,
        AllocatedAmount AS allocatedAmount,
        Period AS period,
        Category AS category,
        Threshold AS threshold,
        LastAlertStatus AS lastAlertStatus
    FROM Budgets
`;

function mapBudget(row) {
    return {
        budgetId: row.budgetId,
        allocatedAmount: Number(row.allocatedAmount),
        period: row.period,
        category: row.category,
        threshold: Number(row.threshold),
        lastAlertStatus: row.lastAlertStatus
    };
}

async function findCurrentBudgets(userId) {
    const [rows] = await db.execute(
        `${BUDGET_SELECT}
         WHERE UserId = ?
         ORDER BY Period ASC, Category ASC`,
        [userId]
    );

    return rows.map(mapBudget);
}

// الاسم اللي الـ PDF بيستخدمه في BudgetAlertService
const findApplicableBudgets = findCurrentBudgets;
const findByUserId = findCurrentBudgets;

async function findById(budgetId, userId) {
    const [rows] = await db.execute(
        `${BUDGET_SELECT}
         WHERE BudgetId = ? AND UserId = ?
         LIMIT 1`,
        [budgetId, userId]
    );

    return rows.length > 0 ? mapBudget(rows[0]) : null;
}

async function createBudget(budget) {
    const [result] = await db.execute(
        `INSERT INTO Budgets
            (BudgetId, UserId, AllocatedAmount, Period, Category, Threshold, LastAlertStatus)
         VALUES (?, ?, ?, ?, ?, ?, 'BELOW_THRESHOLD')`,
        [
            budget.budgetId,
            budget.userId,
            budget.allocatedAmount,
            budget.period,
            budget.category,
            budget.threshold
        ]
    );

    return result.affectedRows > 0;
}

async function updateBudget(budget) {
    const [result] = await db.execute(
        `UPDATE Budgets
         SET AllocatedAmount = ?, Period = ?, Category = ?, Threshold = ?,
             LastAlertStatus = 'BELOW_THRESHOLD'
         WHERE BudgetId = ? AND UserId = ?`,
        [
            budget.allocatedAmount,
            budget.period,
            budget.category,
            budget.threshold,
            budget.budgetId,
            budget.userId
        ]
    );

    return result.affectedRows > 0;
}

async function updateLastAlertStatus(budgetId, userId, status) {
    const [result] = await db.execute(
        "UPDATE Budgets SET LastAlertStatus = ? WHERE BudgetId = ? AND UserId = ?",
        [status, budgetId, userId]
    );

    return result.affectedRows > 0;
}

async function deleteBudget(budgetId, userId) {
    const [result] = await db.execute(
        "DELETE FROM Budgets WHERE BudgetId = ? AND UserId = ?",
        [budgetId, userId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    findCurrentBudgets,
    findApplicableBudgets,
    findByUserId,
    findById,
    createBudget,
    updateBudget,
    updateLastAlertStatus,
    deleteBudget
};
