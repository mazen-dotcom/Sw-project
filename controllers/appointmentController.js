
const { randomUUID } = require("crypto");

const Appointment = require("../models/appointmentModel");

const { sendJSON, readBody } = require("../helpers");

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getUserId(req) {

    const cookies = req.headers.cookie || "";

    for (const cookie of cookies.split(";")) {
        const separatorIndex = cookie.indexOf("=");

        if (separatorIndex === -1) {
            continue;
        }

        const name = cookie.slice(0, separatorIndex).trim();

        if (name !== "userId") {
            continue;
        }

        try {
            const value = decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
            return UUID_PATTERN.test(value) ? value : null;
        } catch {
            return null;
        }
    }

    return null;
}

function requireUser(req, res) {

    const userId = getUserId(req);

    if (!userId) {
        sendJSON(res, 401, {
            success: false,
            message: "Authentication required"
        });
        return null;
    }

    return userId;
}


function validDetails(details) {

    details = details && typeof details === "object" ? details : {};

    if (
        !details.Title ||
        !details.StartTime ||
        !details.EndTime
    ) {
        return "Title, Start Time and End Time are required";
    }

    const start = new Date(details.StartTime);
    const end = new Date(details.EndTime);

    if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
    ) {
        return "Invalid date format";
    }

    if (end <= start) {
        return "End Time must be after Start Time";
    }

    if (
        typeof details.Title !== "string" ||
        details.Title.trim().length > 200
    ) {
        return "Title must be between 1 and 200 characters";
    }

    if (
        details.Location !== undefined &&
        details.Location !== null &&
        typeof details.Location !== "string"
    ) {
        return "Invalid location";
    }

    if (
        !details.Location ||
        !details.Location.trim()
    ) {
        return "Location is required";
    }

    if (details.Location.length > 300) {
        return "Location is too long";
    }

    return null;
}


// Get all appointments
async function getAppointments(req, res) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const appointments = await Appointment.findUpcoming(userId);

    sendJSON(res, 200, {
        success: true,
        appointments
    });
}


// Add new appointment
async function createAppointment(req, res) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const details = await readBody(req);

    const error = validDetails(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const startTime = new Date(details.StartTime);
    const endTime = new Date(details.EndTime);

    // Check for scheduling conflicts
    const conflicts = await Appointment.checkAppointmentConflict(
        userId,
        startTime,
        endTime
    );

    // Ask the user before saving if conflicts exist
    if (conflicts.length > 0 && details.allowConflict !== true) {

        return sendJSON(res, 409, {
            success: false,
            hasConflict: true,
            message: "This appointment conflicts with other commitments.",
            conflicts
        });

    }

    const appointment = {
        AppointmentId: randomUUID(),
        UserId: userId,
        Title: details.Title.trim(),
        StartTime: details.StartTime,
        EndTime: details.EndTime,
        Location: details.Location.trim()
    };

    await Appointment.save(appointment);

    sendJSON(res, 201, {
        success: true,
        message: "Appointment created successfully",
        appointment
    });
}


// Update existing appointment
async function updateAppointment(req, res, id) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existing = await Appointment.findById(id, userId);

    if (!existing) {
        return sendJSON(res, 404, {
            success: false,
            message: "Appointment not found"
        });
    }

    const details = await readBody(req);

    const error = validDetails(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const conflicts = await Appointment.checkAppointmentConflict(
        userId,
        new Date(details.StartTime),
        new Date(details.EndTime),
        id
    );

    if (conflicts.length > 0 && details.allowConflict !== true) {

        return sendJSON(res, 409, {
            success: false,
            hasConflict: true,
            message: "This appointment conflicts with other commitments.",
            conflicts
        });

    }

    await Appointment.update(id, userId, {
        Title: details.Title.trim(),
        StartTime: details.StartTime,
        EndTime: details.EndTime,
        Location: details.Location.trim()
    });

    sendJSON(res, 200, {
        success: true,
        message: "Appointment updated successfully"
    });
}


// Delete appointment
async function deleteAppointment(req, res, id) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const deleted = await Appointment.deleteById(id, userId);

    if (!deleted) {
        return sendJSON(res, 404, {
            success: false,
            message: "Appointment not found"
        });
    }

    sendJSON(res, 200, {
        success: true,
        message: "Appointment deleted successfully"
    });
}


module.exports = {
    getAppointments,
    createAppointment,
    addAppointment: createAppointment,
    updateAppointment,
    deleteAppointment
};
