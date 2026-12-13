
const { randomUUID } = require("crypto");

const Task = require("../models/taskModel");
const notificationModel = require("../models/notificationModel");

const { sendJSON, readBody } = require("../helpers");


const validPriorities = ["Low", "Medium", "High"];

const validStatuses = ["TODO", "IN_PROGRESS", "DONE"];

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

function formatConflictDateTime(value) {

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

async function notifyTaskAppointmentConflicts(userId, taskTitle, conflicts) {

    const appointmentConflicts = conflicts.filter((conflict) => conflict.type === "Appointment");

    for (const conflict of appointmentConflicts) {
        await notificationModel.createNotification({
            notificationId: randomUUID(),
            userId,
            type: "CONFLICT_ALERT",
            message: `Task "${taskTitle}" overlaps with Appointment "${conflict.title}" (${formatConflictDateTime(conflict.startTime)} – ${formatConflictDateTime(conflict.endTime)}).`
        });
    }
}


function validateTask(details) {

    details = details && typeof details === "object" ? details : {};

    if (
        !details.Title ||
        !details.DueDate ||
        !details.Priority
    ) {
        return "Title, Due Date and Priority are required";
    }

    if (
        typeof details.Title !== "string" ||
        details.Title.trim().length > 200
    ) {
        return "Title must be between 1 and 200 characters";
    }

    if (
        !validPriorities.includes(details.Priority)
    ) {
        return "Invalid priority";
    }

    const dueDate = new Date(details.DueDate);

    if (Number.isNaN(dueDate.getTime())) {
        return "Invalid due date";
    }

    if (
        details.Status !== undefined &&
        !validStatuses.includes(details.Status)
    ) {
        return "Invalid status";
    }

    return null;
}


// Get all tasks
async function getTasks(req, res) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const tasks = await Task.findAll(userId);

    sendJSON(res, 200, {
        success: true,
        tasks
    });

}


// Create task
async function createTask(req, res) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const details = await readBody(req);

    const error = validateTask(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const conflicts = await Task.checkTaskConflict(
        userId,
        new Date(details.DueDate)
    );

    if (conflicts.length > 0 && details.allowConflict !== true) {

        try {
            await notifyTaskAppointmentConflicts(userId, details.Title.trim(), conflicts);
        } catch (error) {
            console.error("Conflict notification failed:", error.message);
        }

        return sendJSON(res, 409, {
            success: false,
            hasConflict: true,
            message: "This task conflicts with another commitment.",
            conflicts
        });

    }

    const task = {
        TaskId: randomUUID(),
        UserId: userId,
        Title: details.Title.trim(),
        DueDate: details.DueDate,
        Priority: details.Priority,
        Status: details.Status || "TODO"
    };

    await Task.save(task);

    sendJSON(res, 201, {
        success: true,
        message: "Task created successfully",
        task
    });

}


// Update task
async function updateTask(req, res, id) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existing = await Task.findById(id, userId);

    if (!existing) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    const details = await readBody(req);

    const error = validateTask(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const conflicts = await Task.checkTaskConflict(
        userId,
        new Date(details.DueDate),
        id
    );

    if (conflicts.length > 0 && details.allowConflict !== true) {

        try {
            await notifyTaskAppointmentConflicts(userId, details.Title.trim(), conflicts);
        } catch (error) {
            console.error("Conflict notification failed:", error.message);
        }

        return sendJSON(res, 409, {
            success: false,
            hasConflict: true,
            message: "This task conflicts with another commitment.",
            conflicts
        });

    }

    const updated = await Task.update(id, userId, {
        Title: details.Title.trim(),
        DueDate: details.DueDate,
        Priority: details.Priority,
        Status: details.Status || existing.Status
    });

    if (!updated) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    sendJSON(res, 200, {
        success: true,
        message: "Task updated successfully"
    });

}


// Change task status
async function changeTaskStatus(req, res, id) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const task = await Task.findById(id, userId);

    if (!task) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    const details = await readBody(req);

    if (!details || !validStatuses.includes(details.Status)) {

        return sendJSON(res, 400, {
            success: false,
            message: "Invalid task status"
        });

    }

    await Task.updateStatus(id, userId, details.Status);

    sendJSON(res, 200, {
        success: true,
        message: "Task status updated successfully"
    });

}


// Delete task
async function deleteTask(req, res, id) {

    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const deleted = await Task.deleteById(id, userId);

    if (!deleted) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    sendJSON(res, 200, {
        success: true,
        message: "Task deleted successfully"
    });

}


module.exports = {
    getTasks,
    createTask,
    updateTask,
    changeTaskStatus,
    deleteTask
};
