const sendResponse = require("../utils/sendResponse");
const { requireUser } = require("../utils/auth");
const appointmentModel = require("../models/appointmentModel");
const taskModel = require("../models/taskModel");
const goalModel = require("../models/goalModel");
const eventModel = require("../models/eventModel");
const budgetModel = require("../models/budgetModel");
const expenseModel = require("../models/expenseModel");

const DEFAULT_THRESHOLD_RATIO = 0.8;

function determineBudgetStatus(allocatedAmount, spentAmount, thresholdRatio = DEFAULT_THRESHOLD_RATIO) {
    if (spentAmount > allocatedAmount) {
        return "EXCEEDED";
    }

    if (spentAmount >= allocatedAmount * thresholdRatio) {
        return "THRESHOLD_REACHED";
    }

    return "BELOW_THRESHOLD";
}

function normalizeAppointment(appointment) {
    return {
        appointmentId: appointment.appointmentId ?? appointment.AppointmentId,
        title: appointment.title ?? appointment.Title,
        startTime: appointment.startTime ?? appointment.StartTime,
        endTime: appointment.endTime ?? appointment.EndTime,
        location: appointment.location ?? appointment.Location
    };
}

function normalizeTask(task) {
    return {
        taskId: task.taskId ?? task.TaskId,
        title: task.title ?? task.Title,
        dueDate: task.dueDate ?? task.DueDate,
        priority: task.priority ?? task.Priority,
        status: task.status ?? task.Status
    };
}

function buildDashboardSummary(allSections) {
    const unavailableSections = Array.isArray(allSections.unavailableSections)
        ? [...allSections.unavailableSections]
        : [];

    const upcomingAppointments = Array.isArray(allSections.upcomingAppointments)
        ? allSections.upcomingAppointments.map(normalizeAppointment)
        : [];
    const pendingTasks = Array.isArray(allSections.pendingTasks)
        ? allSections.pendingTasks.map(normalizeTask)
        : [];
    const activeGoals = Array.isArray(allSections.activeGoals)
        ? allSections.activeGoals
        : [];
    const upcomingEvents = Array.isArray(allSections.upcomingEvents)
        ? allSections.upcomingEvents
        : [];
    const rawBudgets = Array.isArray(allSections.currentBudgets)
        ? allSections.currentBudgets
        : [];
    const expenseTotals = allSections.expenseTotals && typeof allSections.expenseTotals === "object"
        ? allSections.expenseTotals
        : { period: "MONTHLY", totalSpent: 0, byCategory: {} };
    const totalsByPeriod = allSections.totalsByPeriod || {};

    const budgetsUnavailable =
        unavailableSections.includes("currentBudgets") ||
        unavailableSections.includes("expenseTotals");

    const currentBudgets = budgetsUnavailable
        ? []
        : rawBudgets.map((budget) => {
            const allocatedAmount = Number(budget.allocatedAmount) || 0;
            const periodKey = String(budget.period || "MONTHLY").trim().toUpperCase();
            const categoryKey = String(budget.category || "").trim().toLowerCase();
            const periodTotals = totalsByPeriod[periodKey] || expenseTotals;
            const spentAmount = categoryKey === "all" || categoryKey === "total"
                ? Number(periodTotals.totalSpent) || 0
                : Number((periodTotals.byCategory && periodTotals.byCategory[categoryKey]) || 0);
            const roundedSpent = Math.round(spentAmount * 100) / 100;
            const remainingBudget = Math.round((allocatedAmount - roundedSpent) * 100) / 100;

            return {
                budgetId: budget.budgetId,
                category: budget.category,
                period: budget.period,
                allocatedAmount,
                expenseTotals: roundedSpent,
                remainingBudget,
                status: determineBudgetStatus(allocatedAmount, roundedSpent)
            };
        });

    return {
        upcomingAppointments,
        pendingTasks,
        activeGoals,
        upcomingEvents,
        currentBudgets,
        expenseTotals,
        unavailableSections
    };
}

function displayDashboard(res, summary, unavailableSections = summary.unavailableSections) {
    return sendResponse(res, 200, {
        success: true,
        summary: {
            upcomingAppointments: summary.upcomingAppointments,
            pendingTasks: summary.pendingTasks,
            activeGoals: summary.activeGoals,
            upcomingEvents: summary.upcomingEvents,
            currentBudgets: summary.currentBudgets,
            expenseTotals: summary.expenseTotals
        },
        unavailableSections: unavailableSections || []
    });
}

function createDashboardController(deps = {}) {
    const repos = {
        appointmentModel: deps.appointmentModel || appointmentModel,
        taskModel: deps.taskModel || taskModel,
        goalModel: deps.goalModel || goalModel,
        eventModel: deps.eventModel || eventModel,
        budgetModel: deps.budgetModel || budgetModel,
        expenseModel: deps.expenseModel || expenseModel
    };

    async function querySection(sectionName, fn, fallbackValue, unavailableSections) {
        try {
            return await fn();
        } catch (error) {
            console.error(`Dashboard section failed (${sectionName}):`, error);
            unavailableSections.push(sectionName);
            return fallbackValue;
        }
    }

    async function openDashboard(req, res) {
        const userId = requireUser(req, res, sendResponse);

        if (!userId) {
            return;
        }

        const currentPeriod = "MONTHLY";
        const unavailableSections = [];

        const [
            upcomingAppointments,
            pendingTasks,
            activeGoals,
            upcomingEvents,
            currentBudgets,
            expenseTotals
        ] = await Promise.all([
            querySection(
                "upcomingAppointments",
                () => repos.appointmentModel.findUpcoming(userId),
                [],
                unavailableSections
            ),
            querySection(
                "pendingTasks",
                () => repos.taskModel.findPending(userId),
                [],
                unavailableSections
            ),
            querySection(
                "activeGoals",
                () => repos.goalModel.findActive(userId),
                [],
                unavailableSections
            ),
            querySection(
                "upcomingEvents",
                () => repos.eventModel.findUpcoming(userId),
                [],
                unavailableSections
            ),
            querySection(
                "currentBudgets",
                () => repos.budgetModel.findCurrentBudgets(userId),
                [],
                unavailableSections
            ),
            querySection(
                "expenseTotals",
                () => repos.expenseModel.calculateTotals(userId, currentPeriod),
                { period: currentPeriod, totalSpent: 0, byCategory: {} },
                unavailableSections
            )
        ]);

        const totalsByPeriod = {
            [currentPeriod]: expenseTotals
        };

        if (
            !unavailableSections.includes("currentBudgets") &&
            !unavailableSections.includes("expenseTotals") &&
            currentBudgets.length > 0
        ) {
            const extraPeriods = [...new Set(
                currentBudgets
                    .map((budget) => String(budget.period || "").trim().toUpperCase())
                    .filter((period) => period && period !== currentPeriod)
            )];

            if (extraPeriods.length > 0) {
                await Promise.all(
                    extraPeriods.map(async (period) => {
                        try {
                            totalsByPeriod[period] = await repos.expenseModel.calculateTotals(userId, period);
                        } catch (error) {
                            console.error(`Dashboard period expense totals failed (${period}):`, error);
                            if (!unavailableSections.includes("expenseTotals")) {
                                unavailableSections.push("expenseTotals");
                            }
                        }
                    })
                );
            }
        }

        const summary = buildDashboardSummary({
            upcomingAppointments,
            pendingTasks,
            activeGoals,
            upcomingEvents,
            currentBudgets,
            expenseTotals,
            totalsByPeriod,
            unavailableSections
        });

        return displayDashboard(res, summary, summary.unavailableSections);
    }

    return {
        openDashboard,
        buildDashboardSummary,
        displayDashboard
    };
}

const defaultController = createDashboardController();

module.exports = {
    ...defaultController,
    createDashboardController,
    determineBudgetStatus
};
