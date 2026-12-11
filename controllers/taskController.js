
const { randomUUID } = require("crypto");

const Task = require("../models/taskModel");

const {
    checkTaskConflict
} = require("../services/schedulingService");

const { sendJSON } = require("../helpers");


const validPriorities = ["Low", "Medium", "High"];

const validStatuses = ["TODO", "IN_PROGRESS", "DONE"];


function validateTask(details) {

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
async function getTasks(req, res, userId) {

    const tasks = await Task.findAll(userId);

    sendJSON(res, 200, {
        success: true,
        tasks
    });

}


// Create task
async function createTask(req, res, userId, details) {

    const error = validateTask(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const conflicts = await checkTaskConflict(
        userId,
        new Date(details.DueDate)
    );

    if (conflicts.length > 0 && details.allowConflict !== true) {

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
async function updateTask(req, res, userId, id, details) {

    const existing = await Task.findById(id, userId);

    if (!existing) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    const error = validateTask(details);

    if (error) {
        return sendJSON(res, 400, {
            success: false,
            message: error
        });
    }

    const conflicts = await checkTaskConflict(
        userId,
        new Date(details.DueDate),
        id
    );

    if (conflicts.length > 0 && details.allowConflict !== true) {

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
async function changeTaskStatus(req, res, userId, id, details) {

    const task = await Task.findById(id, userId);

    if (!task) {
        return sendJSON(res, 404, {
            success: false,
            message: "Task not found"
        });
    }

    if (!validStatuses.includes(details.Status)) {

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
async function deleteTask(req, res, userId, id) {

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
