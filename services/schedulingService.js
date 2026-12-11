
const db = require("../database/db");

// Check conflicts for an Appointment
async function checkAppointmentConflict(
    userId,
    startTime,
    endTime,
    excludeId = null
) {

    // Find overlapping appointments
    let appointmentQuery = `
        SELECT
            AppointmentId AS id,
            Title AS title,
            StartTime AS startTime,
            EndTime AS endTime,
            'Appointment' AS type
        FROM Appointments
        WHERE UserId = ?
        AND StartTime < ?
        AND EndTime > ?
    `;

    const appointmentParams = [
        userId,
        endTime,
        startTime
    ];

    // Exclude the appointment being edited
    if (excludeId) {
        appointmentQuery += ` AND AppointmentId != ?`;
        appointmentParams.push(excludeId);
    }

    const [appointments] = await db.execute(
        appointmentQuery,
        appointmentParams
    );

    // Find tasks whose due dates fall inside this appointment
    const taskQuery = `
        SELECT
            TaskId AS id,
            Title AS title,
            DueDate AS startTime,
            DueDate AS endTime,
            'Task' AS type
        FROM Tasks
        WHERE UserId = ?
        AND DueDate >= ?
        AND DueDate < ?
    `;

    const [tasks] = await db.execute(
        taskQuery,
        [userId, startTime, endTime]
    );

    return [...appointments, ...tasks];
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
    checkAppointmentConflict,
    checkTaskConflict
};
