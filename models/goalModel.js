const db = require("../database/db");

const GOAL_SELECT = `
    SELECT
        GoalId AS goalId,
        Title AS title,
        TargetValue AS targetValue,
        ProgressValue AS progressValue,
        DATE_FORMAT(TargetDate, '%Y-%m-%d') AS targetDate
    FROM Goals
`;

function calculateProgress(goal) {
    if (goal.targetValue <= 0) {
        return 0;
    }

    const percentage = (goal.progressValue / goal.targetValue) * 100;
    return Math.min(100, Math.round(percentage * 100) / 100);
}

function mapGoal(row) {
    const goal = {
        goalId: row.goalId,
        title: row.title,
        targetValue: Number(row.targetValue),
        progressValue: Number(row.progressValue),
        targetDate: row.targetDate
    };

    return {
        ...goal,
        progressPercentage: calculateProgress(goal)
    };
}

async function findByUserId(userId) {
    const [goals] = await db.execute(
        `${GOAL_SELECT}
         WHERE UserId = ?
         ORDER BY TargetDate ASC, Title ASC`,
        [userId]
    );

    return goals.map(mapGoal);
}

async function findActive(userId) {
    const [goals] = await db.execute(
        `${GOAL_SELECT}
         WHERE UserId = ? AND ProgressValue < TargetValue
         ORDER BY TargetDate ASC, Title ASC`,
        [userId]
    );

    return goals.map(mapGoal);
}

async function findById(goalId, userId) {
    const [goals] = await db.execute(
        `${GOAL_SELECT}
         WHERE GoalId = ? AND UserId = ?
         LIMIT 1`,
        [goalId, userId]
    );

    return goals.length > 0 ? mapGoal(goals[0]) : null;
}

async function createGoal(goal) {
    const [result] = await db.execute(
        `INSERT INTO Goals
            (GoalId, UserId, Title, TargetValue, ProgressValue, TargetDate)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            goal.goalId,
            goal.userId,
            goal.title,
            goal.targetValue,
            goal.progressValue,
            goal.targetDate
        ]
    );

    return result.affectedRows > 0;
}

async function updateGoal(goal) {
    const [result] = await db.execute(
        `UPDATE Goals
         SET Title = ?, TargetValue = ?, ProgressValue = ?, TargetDate = ?
         WHERE GoalId = ? AND UserId = ?`,
        [
            goal.title,
            goal.targetValue,
            goal.progressValue,
            goal.targetDate,
            goal.goalId,
            goal.userId
        ]
    );

    return result.affectedRows > 0;
}

async function deleteGoal(goalId, userId) {
    const [result] = await db.execute(
        "DELETE FROM Goals WHERE GoalId = ? AND UserId = ?",
        [goalId, userId]
    );

    return result.affectedRows > 0;
}

module.exports = {
    findByUserId,
    findActive,
    findById,
    createGoal,
    updateGoal,
    deleteGoal
};
