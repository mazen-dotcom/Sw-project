const db = require("../database/db");

const TASK_SELECT = `
    SELECT
        TaskId AS taskId,
        Title AS title,
        DATE_FORMAT(DueDate, '%Y-%m-%dT%H:%i:%s') AS dueDate,
        Priority AS priority,
        Status AS status
    FROM Tasks
`;

async function findPending(userId, limit = 10) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
    const [rows] = await db.execute(
        `${TASK_SELECT}
         WHERE UserId = ? AND Status IN ('TODO', 'IN_PROGRESS')
         ORDER BY DueDate ASC, Title ASC
         LIMIT ${safeLimit}`,
        [userId]
    );

    return rows;
}

module.exports = {
    findPending
};
