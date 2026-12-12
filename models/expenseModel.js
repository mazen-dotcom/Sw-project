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

function normalizeCategory(category) {
    const value = typeof category === "string" ? category.trim() : "";
    return value && value.toUpperCase() !== "ALL" ? value : null;
}

function round2(value) {
    return Math.round(Number(value) * 100) / 100;
}

const EXPENSE_SELECT = `
    SELECT
        ExpenseId AS expenseId,
        Amount AS amount,
        DATE_FORMAT(ExpenseDate, '%Y-%m-%d') AS date,
        Category AS category,
        Description AS description
    FROM Expenses
`;

function mapExpense(row) {
    return {
        expenseId: row.expenseId,
        amount: Number(row.amount),
        date: row.date,
        category: row.category,
        description: row.description || ""
    };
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
        const amount = round2(row.totalAmount);
        const key = String(row.category || "").trim().toLowerCase();
        byCategory[key] = amount;
        totalSpent += amount;
    }

    return {
        period: String(currentPeriod || "MONTHLY"),
        totalSpent: round2(totalSpent),
        byCategory
    };
}

// مجموع المصروفات لفترة (وكاتيجوري اختياري). المقارنة case-insensitive بسبب utf8mb4_unicode_ci
async function calculateSpending(userId, period = "MONTHLY", category = null) {
    const params = [userId];
    let categoryCondition = "";
    const normalizedCategory = normalizeCategory(category);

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

async function findByUserId(userId, { period = "ALL", category = null } = {}) {
    const params = [userId];
    let categoryCondition = "";
    const normalizedCategory = normalizeCategory(category);

    if (normalizedCategory) {
        categoryCondition = " AND Category = ?";
        params.push(normalizedCategory);
    }

    const [rows] = await db.execute(
        `${EXPENSE_SELECT}
         WHERE UserId = ? AND ${getPeriodConditionSql(period)}${categoryCondition}
         ORDER BY ExpenseDate DESC, ExpenseId DESC`,
        params
    );

    return rows.map(mapExpense);
}

async function findById(expenseId, userId) {
    const [rows] = await db.execute(
        `${EXPENSE_SELECT}
         WHERE ExpenseId = ? AND UserId = ?
         LIMIT 1`,
        [expenseId, userId]
    );

    return rows.length > 0 ? mapExpense(rows[0]) : null;
}

async function listCategories(userId) {
    const [rows] = await db.execute(
        `SELECT Category AS category FROM Expenses WHERE UserId = ?
         UNION
         SELECT Category AS category FROM Budgets WHERE UserId = ?
         ORDER BY category ASC`,
        [userId, userId]
    );

    return rows.map((row) => row.category);
}

async function createExpense(expense) {
    const [result] = await db.execute(
        `INSERT INTO Expenses
            (ExpenseId, UserId, Amount, ExpenseDate, Category, Description)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            expense.expenseId,
            expense.userId,
            expense.amount,
            expense.date,
            expense.category,
            expense.description || null
        ]
    );

    return result.affectedRows > 0;
}

async function updateExpense(expense) {
    const [result] = await db.execute(
        `UPDATE Expenses
         SET Amount = ?, ExpenseDate = ?, Category = ?, Description = ?
         WHERE ExpenseId = ? AND UserId = ?`,
        [
            expense.amount,
            expense.date,
            expense.category,
            expense.description || null,
            expense.expenseId,
            expense.userId
        ]
    );

    return result.affectedRows > 0;
}

async function deleteExpense(expenseId, userId) {
    const [result] = await db.execute(
        "DELETE FROM Expenses WHERE ExpenseId = ? AND UserId = ?",
        [expenseId, userId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    calculateTotals,
    calculateSpending,
    getPeriodConditionSql,
    findByUserId,
    findById,
    listCategories,
    createExpense,
    updateExpense,
    deleteExpense
};
