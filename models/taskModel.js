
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


async function findPending(userId) {

    const [rows] = await db.execute(
        `SELECT
            TaskId AS taskId,
            Title AS title,
            DATE_FORMAT(DueDate, '%Y-%m-%dT%H:%i:%s') AS dueDate,
            Priority AS priority,
            Status AS status
         FROM Tasks
         WHERE UserId = ? AND Status IN ('TODO', 'IN_PROGRESS')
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


// Check conflicts for a Task
async function checkTaskConflict(userId, dueDate, excludeId = null) {

    // Check whether the due date falls inside an appointment
    const appointmentQuery = `
        SELECT
            AppointmentId AS id,
            Title AS title,
            StartTime AS startTime,
            EndTime AS endTime,
            'Appointment' AS type
        FROM Appointments
        WHERE UserId = ?
        AND StartTime <= ?
        AND EndTime > ?
    `;

    const [appointments] = await db.execute(
        appointmentQuery,
        [userId, dueDate, dueDate]
    );

    // Check tasks with exactly the same due date
    let taskQuery = `
        SELECT
            TaskId AS id,
            Title AS title,
            DueDate AS startTime,
            DueDate AS endTime,
            'Task' AS type
        FROM Tasks
        WHERE UserId = ?
        AND DueDate = ?
    `;

    const taskParams = [userId, dueDate];

    if (excludeId) {
        taskQuery += ` AND TaskId != ?`;
        taskParams.push(excludeId);
    }

    const [tasks] = await db.execute(
        taskQuery,
        taskParams
    );

    return [...appointments, ...tasks];
}


module.exports = {
    findAll,
    findPending,
    findById,
    save,
    update,
    updateStatus,
    deleteById,
    checkTaskConflict
};
