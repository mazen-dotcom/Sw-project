const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");

const { createSummaryController } = require("../controllers/summaryController");

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";

// AT-17 precondition: an authenticated user with existing goals, expenses, and budgets.
const seedExpenses = [
    { userId: USER_ID, amount: 400, category: "Food", date: "2026-12-10" },
    { userId: USER_ID, amount: 140, category: "Food", date: "2026-12-11" },
    { userId: USER_ID, amount: 60, category: "Transport", date: "2026-12-12" },
    { userId: USER_ID, amount: 1000, category: "Food", date: "2026-11-15" },
    { userId: OTHER_USER_ID, amount: 999, category: "Food", date: "2026-12-12" }
];

const seedBudgets = [
    { budgetId: "budget-food", userId: USER_ID, allocatedAmount: 500, period: "MONTHLY", category: "Food", threshold: 80 },
    { budgetId: "budget-transport", userId: USER_ID, allocatedAmount: 200, period: "MONTHLY", category: "Transport", threshold: 50 },
    { budgetId: "budget-other-user", userId: OTHER_USER_ID, allocatedAmount: 1000, period: "MONTHLY", category: "Food", threshold: 80 }
];

const seedGoals = [
    { goalId: "goal-1", userId: USER_ID, title: "Complete project", targetValue: 100, progressValue: 100, targetDate: "2026-12-20" },
    { goalId: "goal-2", userId: USER_ID, title: "Read books", targetValue: 200, progressValue: 50, targetDate: "2026-12-25" },
    { goalId: "goal-other-user", userId: OTHER_USER_ID, title: "Private goal", targetValue: 10, progressValue: 1, targetDate: "2026-12-26" }
];

function matchesPeriod(date, period) {
    if (period === "ALL") {
        return true;
    }

    // The seeded December expenses represent the current monthly period.
    return String(date).startsWith("2026-12");
}

function createMockSummaryModel(calls = []) {
    return {
        async getFinancialSummary(userId, period, category) {
            calls.push({ method: "getFinancialSummary", userId, period, category });

            const totalExpenses = seedExpenses
                .filter((expense) => expense.userId === userId &&
                    (!category || expense.category === category) &&
                    matchesPeriod(expense.date, period))
                .reduce((sum, expense) => sum + expense.amount, 0);

            const budgets = seedBudgets
                .filter((budget) => budget.userId === userId &&
                    (period === "ALL" || budget.period === period) &&
                    (!category || budget.category === category))
                .map((budget) => {
                    const spent = seedExpenses
                        .filter((expense) => expense.userId === userId &&
                            expense.category === budget.category &&
                            matchesPeriod(expense.date, budget.period))
                        .reduce((sum, expense) => sum + expense.amount, 0);
                    const remaining = budget.allocatedAmount - spent;

                    return {
                        budgetId: budget.budgetId,
                        category: budget.category,
                        period: budget.period,
                        allocatedAmount: budget.allocatedAmount,
                        threshold: budget.threshold,
                        spent,
                        applicableExpenses: spent,
                        remaining,
                        remainingBudget: remaining,
                        percentUsed: Math.round((spent / budget.allocatedAmount) * 10000) / 100,
                        status: spent > budget.allocatedAmount
                            ? "EXCEEDED"
                            : spent >= (budget.allocatedAmount * budget.threshold) / 100
                                ? "THRESHOLD_REACHED"
                                : "BELOW_THRESHOLD"
                    };
                });

            const hasBudget = budgets.length > 0;
            const allocatedBudget = hasBudget
                ? budgets.reduce((sum, budget) => sum + budget.allocatedAmount, 0)
                : null;
            const applicableExpenses = hasBudget
                ? budgets.reduce((sum, budget) => sum + budget.applicableExpenses, 0)
                : totalExpenses;

            return {
                totalExpenses,
                allocatedBudget,
                applicableExpenses,
                remainingBudget: hasBudget ? allocatedBudget - applicableExpenses : null,
                hasBudget,
                budgets
            };
        },

        async getGoalProgressSummary(userId) {
            calls.push({ method: "getGoalProgressSummary", userId });

            const goals = seedGoals
                .filter((goal) => goal.userId === userId)
                .map((goal) => ({
                    goalId: goal.goalId,
                    title: goal.title,
                    targetValue: goal.targetValue,
                    progressValue: goal.progressValue,
                    targetDate: goal.targetDate,
                    progressPercentage: Math.min(100, (goal.progressValue / goal.targetValue) * 100)
                }));

            return {
                totalGoals: goals.length,
                completedGoals: goals.filter((goal) => goal.progressValue >= goal.targetValue).length,
                averageProgress: goals.length > 0
                    ? goals.reduce((sum, goal) => sum + goal.progressPercentage, 0) / goals.length
                    : 0,
                goals
            };
        },

        async listCategories(userId) {
            calls.push({ method: "listCategories", userId });

            return [...new Set([
                ...seedExpenses.filter((expense) => expense.userId === userId).map((expense) => expense.category),
                ...seedBudgets.filter((budget) => budget.userId === userId).map((budget) => budget.category)
            ])].sort();
        }
    };
}

function createMockReq({ cookie = "", url = "/api/summaries" } = {}) {
    const req = Readable.from([]);
    req.url = url;
    req.headers = {
        host: "localhost",
        cookie
    };
    return req;
}

function createMockRes() {
    let statusCode = null;
    let headers = {};
    let bodyText = "";

    return {
        writableEnded: false,
        writeHead(code, hdrs = {}) {
            statusCode = code;
            headers = hdrs;
        },
        end(chunk = "") {
            bodyText += chunk;
            this.writableEnded = true;
        },
        get statusCode() {
            return statusCode;
        },
        get headers() {
            return headers;
        },
        json() {
            return JSON.parse(bodyText);
        }
    };
}

test("AT-17: authenticated user views filtered financial and goal summaries, then refreshes to match a new filter", async () => {
    const calls = [];
    const controller = createSummaryController({
        summaryModel: createMockSummaryModel(calls)
    });

    // Initial unfiltered view (ALL periods, ALL categories).
    let req = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: "/api/summaries?period=ALL&category=ALL"
    });
    let res = createMockRes();
    await controller.getSummaries(req, res);

    assert.equal(res.statusCode, 200);
    let payload = res.json();
    assert.equal(payload.success, true);
    assert.deepEqual(payload.filters, { period: "ALL", category: "ALL" });
    assert.deepEqual([...payload.categories].sort(), ["Food", "Transport"]);

    // Financial summary: all expenses, allocated budgets, applicable spending, remaining.
    assert.equal(payload.financialSummary.totalExpenses, 1600);
    assert.equal(payload.financialSummary.allocatedBudget, 700);
    assert.equal(payload.financialSummary.applicableExpenses, 600);
    assert.equal(payload.financialSummary.remainingBudget, 100);
    assert.equal(payload.financialSummary.hasBudget, true);
    assert.equal(payload.financialSummary.budgets.length, 2);

    // Goal progress summary is returned alongside the financial summary.
    assert.equal(payload.goalProgressSummary.totalGoals, 2);
    assert.equal(payload.goalProgressSummary.completedGoals, 1);
    assert.equal(payload.goalProgressSummary.averageProgress, 62.5);
    assert.equal(payload.goalProgressSummary.goals[0].progressPercentage, 100);
    assert.equal(payload.goalProgressSummary.goals[1].progressPercentage, 25);

    // Refresh with a specific period + category filter.
    req = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: "/api/summaries?period=MONTHLY&category=Food"
    });
    res = createMockRes();
    await controller.getSummaries(req, res);

    assert.equal(res.statusCode, 200);
    payload = res.json();
    assert.deepEqual(payload.filters, { period: "MONTHLY", category: "Food" });
    assert.equal(payload.financialSummary.totalExpenses, 540);
    assert.equal(payload.financialSummary.allocatedBudget, 500);
    assert.equal(payload.financialSummary.applicableExpenses, 540);
    assert.equal(payload.financialSummary.remainingBudget, -40);
    assert.equal(payload.financialSummary.budgets.length, 1);
    assert.equal(payload.financialSummary.budgets[0].category, "Food");
    assert.equal(payload.financialSummary.budgets[0].status, "EXCEEDED");

    // Every repository call is scoped to the authenticated user only.
    assert.ok(calls.length > 0);
    assert.ok(calls.every((call) => call.userId === USER_ID));
    assert.ok(calls.some((call) =>
        call.method === "getFinancialSummary" &&
        call.period === "MONTHLY" &&
        call.category === "Food"
    ));
});

test("AT-17: empty matched result shows a zero total and no budget for the selected filter", async () => {
    const controller = createSummaryController({
        summaryModel: createMockSummaryModel()
    });

    const req = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: "/api/summaries?period=WEEKLY&category=Books"
    });
    const res = createMockRes();

    await controller.getSummaries(req, res);

    assert.equal(res.statusCode, 200);
    const payload = res.json();
    assert.equal(payload.financialSummary.totalExpenses, 0);
    assert.equal(payload.financialSummary.hasBudget, false);
    assert.equal(payload.financialSummary.allocatedBudget, null);
    assert.equal(payload.financialSummary.remainingBudget, null);
    assert.deepEqual(payload.financialSummary.budgets, []);
});

test("AT-17: invalid period filter is rejected (UC-38 A1)", async () => {
    const controller = createSummaryController({
        summaryModel: createMockSummaryModel()
    });

    const req = createMockReq({
        cookie: `userId=${USER_ID}`,
        url: "/api/summaries?period=DAILY&category=ALL"
    });
    const res = createMockRes();

    await controller.getSummaries(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.json().success, false);
    assert.match(res.json().errors[0], /Period must be/);
});

test("AT-17: summaries require authentication", async () => {
    const controller = createSummaryController({
        summaryModel: createMockSummaryModel()
    });

    const req = createMockReq({
        url: "/api/summaries?period=ALL&category=ALL"
    });
    const res = createMockRes();

    await controller.getSummaries(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.json().success, false);
});
