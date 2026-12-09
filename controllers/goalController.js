const { randomUUID } = require("crypto");
const readBody = require("../utils/readBody");
const sendResponse = require("../utils/sendResponse");
const goalModel = require("../models/goalModel");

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
        sendResponse(res, 401, {
            success: false,
            message: "Authentication required"
        });
        return null;
    }

    return userId;
}

function toNumber(value) {
    if (typeof value !== "number" && typeof value !== "string") {
        return Number.NaN;
    }

    if (typeof value === "string" && value.trim() === "") {
        return Number.NaN;
    }

    return Number(value);
}

function isValidDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateGoal(body) {
    const input = body && typeof body === "object" ? body : {};
    const errors = [];
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const targetValue = toNumber(input.targetValue);
    const progressValue = input.progressValue === undefined
        ? 0
        : toNumber(input.progressValue);
    const targetDate = typeof input.targetDate === "string" ? input.targetDate : "";

    if (!title || title.length > 200) {
        errors.push("Title is required and must not exceed 200 characters");
    }

    if (!Number.isFinite(targetValue) || targetValue <= 0) {
        errors.push("Target value must be greater than 0");
    }

    if (!Number.isFinite(progressValue) || progressValue < 0) {
        errors.push("Progress value must be 0 or greater");
    }

    if (
        Number.isFinite(targetValue) &&
        targetValue > 0 &&
        Number.isFinite(progressValue) &&
        progressValue >= 0 &&
        progressValue > targetValue
    ) {
        errors.push("Progress value must be less than or equal to target value");
    }

    if (!isValidDate(targetDate)) {
        errors.push("A valid target date is required");
    }

    return {
        errors,
        goal: { title, targetValue, progressValue, targetDate }
    };
}

function buildSummary(goals) {
    const completed = goals.filter((goal) => goal.progressValue >= goal.targetValue).length;
    const averageProgress = goals.length > 0
        ? goals.reduce((total, goal) => total + goal.progressPercentage, 0) / goals.length
        : 0;

    return {
        total: goals.length,
        completed,
        averageProgress: Math.round(averageProgress * 100) / 100
    };
}

async function getGoals(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const goals = await goalModel.findByUserId(userId);

    return sendResponse(res, 200, {
        success: true,
        goals,
        summary: buildSummary(goals)
    });
}

async function createGoal(req, res) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const { errors, goal } = validateGoal(await readBody(req));

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid goal details",
            errors
        });
    }

    const goalId = randomUUID();
    const created = await goalModel.createGoal({
        goalId,
        userId,
        ...goal
    });

    if (!created) {
        return sendResponse(res, 500, {
            success: false,
            message: "Error creating goal"
        });
    }

    return sendResponse(res, 201, {
        success: true,
        message: "Goal created successfully",
        goal: await goalModel.findById(goalId, userId)
    });
}

async function updateGoal(req, res, goalId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existingGoal = await goalModel.findById(goalId, userId);

    if (!existingGoal) {
        return sendResponse(res, 404, {
            success: false,
            message: "Goal not found"
        });
    }

    const { errors, goal } = validateGoal(await readBody(req));

    if (errors.length > 0) {
        return sendResponse(res, 400, {
            success: false,
            message: "Invalid goal details",
            errors
        });
    }

    await goalModel.updateGoal({
        goalId,
        userId,
        ...goal
    });

    return sendResponse(res, 200, {
        success: true,
        message: "Goal updated successfully",
        goal: await goalModel.findById(goalId, userId)
    });
}

async function deleteGoal(req, res, goalId) {
    const userId = requireUser(req, res);

    if (!userId) {
        return;
    }

    const existingGoal = await goalModel.findById(goalId, userId);

    if (!existingGoal) {
        return sendResponse(res, 404, {
            success: false,
            message: "Goal not found"
        });
    }

    await goalModel.deleteGoal(goalId, userId);

    return sendResponse(res, 200, {
        success: true,
        message: "Goal deleted successfully"
    });
}

module.exports = {
    getGoals,
    createGoal,
    updateGoal,
    deleteGoal
};
