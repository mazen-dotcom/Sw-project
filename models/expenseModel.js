const db = require("../database/db");

function getPeriodConditionSql(period) {
    const normalized = String(period || "MONTHLY").trim().toUpperCase();

    if (normalized === "WEEKLY" || normalized === "WEEK") {
        return "YEARWEEK(ExpenseDate, 1) = YEARWEEK(CURDATE(), 1)";
    }

    if (normalized === "YEARLY" || normalized === "YEAR") {
        return "YEAR(ExpenseDate) = YEAR(CURDATE())";
    }

    if (normalized === "SEMESTER") {
        return "ExpenseDate >= DATE_SUB(CURDATE(), INTERVAL 4 MONTH) AND ExpenseDate <= LAST_DAY(CURDATE())";
    }

    if (normalized === "ALL") {
        return "1 = 1";
    }

    // Default: current calendar month (covers MONTHLY and any generic period label)
    return "YEAR(ExpenseDate) = YEAR(CURDATE()) AND MONTH(ExpenseDate) = MONTH(CURDATE())";
}

async function calculateTotals(userId, currentPeriod = "MONTHLY") {
    const condition = getPeriodConditionSql(currentPeriod);
    const [rows] = await db.execute(
        `SELECT
            Category AS category,
            COALESCE(SUM(Amount), 0) AS totalAmount
         FROM Expenses
         WHERE UserId = ? AND ${condition}
         GROUP BY Category`,
        [userId]
    );

    const byCategory = {};
    let totalSpent = 0;

    for (const row of rows) {
        const amount = Math.round(Number(row.totalAmount) * 100) / 100;
        const key = String(row.category || "").trim().toLowerCase();
        byCategory[key] = amount;
        totalSpent += amount;
    }

    return {
        period: String(currentPeriod || "MONTHLY"),
        totalSpent: Math.round(totalSpent * 100) / 100,
        byCategory
    };
}

module.exports = {
    calculateTotals,
    getPeriodConditionSql
};
