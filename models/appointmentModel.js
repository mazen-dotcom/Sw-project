
const db = require("../database/db");


async function findUpcoming(userId) {

    const [rows] = await db.execute(
        `SELECT * FROM Appointments
         WHERE UserId = ?
         ORDER BY StartTime ASC`,
        [userId]
    );

    return rows;
}


async function findById(id, userId) {

    const [rows] = await db.execute(
        `SELECT * FROM Appointments
         WHERE AppointmentId = ? AND UserId = ?`,
        [id, userId]
    );

    return rows[0] || null;
}


async function save(appointment) {

    const {
        AppointmentId,
        UserId,
        Title,
        StartTime,
        EndTime,
        Location
    } = appointment;

    await db.execute(
        `INSERT INTO Appointments
        (AppointmentId, UserId, Title, StartTime, EndTime, Location)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
            AppointmentId,
            UserId,
            Title,
            StartTime,
            EndTime,
            Location
        ]
    );

    return appointment;
}


async function update(id, userId, details) {

    const [result] = await db.execute(
        `UPDATE Appointments
         SET Title = ?, StartTime = ?, EndTime = ?, Location = ?
         WHERE AppointmentId = ? AND UserId = ?`,
        [
            details.Title,
            details.StartTime,
            details.EndTime,
            details.Location,
            id,
            userId
        ]
    );

    return result.affectedRows > 0;
}


async function deleteById(id, userId) {

    const [result] = await db.execute(
        `DELETE FROM Appointments
         WHERE AppointmentId = ? AND UserId = ?`,
        [id, userId]
    );

    return result.affectedRows > 0;
}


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


module.exports = {
    findUpcoming,
    findById,
    save,
    update,
    deleteById,
    checkAppointmentConflict
};
