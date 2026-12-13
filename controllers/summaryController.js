const sendResponse = require("../utils/sendResponse");
const { requireUser } = require("../utils/auth");
const summaryModel = require("../models/summaryModel");

const VALID_PERIODS = ["ALL", "WEEKLY", "MONTHLY", "SEMESTER", "YEARLY"];

function parseFilters(req) {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const period = String(url.searchParams.get("period") || "ALL").trim().toUpperCase();
    const rawCategory = url.searchParams.get("category");
    const categoryText = typeof rawCategory === "string" ? rawCategory.trim() : "";
    const category = !categoryText || categoryText.toUpperCase() === "ALL"
        ? null
        : categoryText;

    const errors = [];

    if (!VALID_PERIODS.includes(period)) {
        errors.push("Period must be ALL, WEEKLY, MONTHLY, SEMESTER, or YEARLY");
    }

    if (category && category.length > 100) {
        errors.push("Category must not exceed 100 characters");
    }

    return {
        errors,
        period,
        category
    };
}

function createSummaryController(deps = {}) {
    const model = deps.summaryModel || summaryModel;

    async function getSummaries(req, res) {
        const userId = requireUser(req, res, sendResponse);

        if (!userId) {
            return;
        }

        const { errors, period, category } = parseFilters(req);

        if (errors.length > 0) {
            return sendResponse(res, 400, {
                success: false,
                message: "Invalid summary filters",
                errors
            });
        }

        const [financialSummary, goalProgressSummary, categories] = await Promise.all([
            model.getFinancialSummary(userId, period, category),
            model.getGoalProgressSummary(userId),
            model.listCategories(userId)
        ]);

        return sendResponse(res, 200, {
            success: true,
            filters: {
                period,
                category: category || "ALL"
            },
            categories,
            financialSummary,
            goalProgressSummary
        });
    }

    return {
        getSummaries,
        viewProgressSummary: getSummaries
    };
}

const defaultController = createSummaryController();

module.exports = {
    ...defaultController,
    createSummaryController
};
