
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


module.exports = {
    findUpcoming,
    findById,
    save,
    update,
    deleteById
};
