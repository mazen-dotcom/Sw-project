
const db = require("../database/db");


async function findAll(userId) {

    const [rows] = await db.execute(
        `SELECT * FROM Tasks
         WHERE UserId = ?
         ORDER BY DueDate ASC`,
        [userId]
    );

    return rows;
}


async function findById(id, userId) {

    const [rows] = await db.execute(
        `SELECT * FROM Tasks
         WHERE TaskId = ? AND UserId = ?`,
        [id, userId]
    );

    return rows[0] || null;
}


async function save(task) {

    const {
        TaskId,
        UserId,
        Title,
        DueDate,
        Priority,
        Status
    } = task;

    await db.execute(
        `INSERT INTO Tasks
        (TaskId, UserId, Title, DueDate, Priority, Status)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [TaskId, UserId, Title, DueDate, Priority, Status]
    );

    return task;
}


async function update(id, userId, details) {

    const [result] = await db.execute(
        `UPDATE Tasks
         SET Title = ?, DueDate = ?, Priority = ?, Status = ?
         WHERE TaskId = ? AND UserId = ?`,
        [
            details.Title,
            details.DueDate,
            details.Priority,
            details.Status,
            id,
            userId
        ]
    );

    return result.affectedRows > 0;
}


async function updateStatus(id, userId, status) {

    const [result] = await db.execute(
        `UPDATE Tasks
         SET Status = ?
         WHERE TaskId = ? AND UserId = ?`,
        [status, id, userId]
    );

    return result.affectedRows > 0;
}


async function deleteById(id, userId) {

    const [result] = await db.execute(
        `DELETE FROM Tasks
         WHERE TaskId = ? AND UserId = ?`,
        [id, userId]
    );

    return result.affectedRows > 0;
}


module.exports = {
    findAll,
    findById,
    save,
    update,
    updateStatus,
    deleteById
};
