const db = require("../database/db");

function mapBudget(row) {
    return {
        budgetId: row.budgetId,
        allocatedAmount: Number(row.allocatedAmount),
        period: row.period,
        category: row.category
    };
}

async function findCurrentBudgets(userId) {
    const [rows] = await db.execute(
        `SELECT
            BudgetId AS budgetId,
            AllocatedAmount AS allocatedAmount,
            Period AS period,
            Category AS category
         FROM Budgets
         WHERE UserId = ?
         ORDER BY Period ASC, Category ASC`,
        [userId]
    );

    return rows.map(mapBudget);
}

module.exports = {
    findCurrentBudgets
};
