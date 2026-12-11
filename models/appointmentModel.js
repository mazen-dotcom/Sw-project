const db = require("../database/db");

const APPOINTMENT_SELECT = `
    SELECT
        AppointmentId AS appointmentId,
        Title AS title,
        DATE_FORMAT(StartTime, '%Y-%m-%dT%H:%i:%s') AS startTime,
        DATE_FORMAT(EndTime, '%Y-%m-%dT%H:%i:%s') AS endTime,
        Location AS location
    FROM Appointments
`;

async function findUpcoming(userId, limit = 10) {
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
    const [rows] = await db.execute(
        `${APPOINTMENT_SELECT}
         WHERE UserId = ? AND EndTime >= NOW()
         ORDER BY StartTime ASC, Title ASC
         LIMIT ${safeLimit}`,
        [userId]
    );

    return rows;
}

module.exports = {
    findUpcoming
};
