const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable } = require("node:stream");

const {
    createDashboardController,
    determineBudgetStatus
} = require("../controllers/dashboardController");
const {
    createProfileController
} = require("../controllers/profileController");
const { getUserId } = require("../utils/auth");

const USER_ID = "11111111-1111-4111-8111-111111111111";

function createMockReq({ cookie = "", body = null } = {}) {
    const payload = body === null ? "" : JSON.stringify(body);
    const req = Readable.from(payload ? [payload] : []);
    req.headers = {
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

test("getUserId parses valid UUID cookie and rejects invalid values", () => {
    assert.equal(getUserId({ headers: { cookie: `foo=bar; userId=${USER_ID}` } }), USER_ID);
    assert.equal(getUserId({ headers: { cookie: "userId=not-a-uuid" } }), null);
    assert.equal(getUserId({ headers: {} }), null);
});

test("determineBudgetStatus classifies BELOW_THRESHOLD, THRESHOLD_REACHED, and EXCEEDED", () => {
    assert.equal(determineBudgetStatus(1000, 500), "BELOW_THRESHOLD");
    assert.equal(determineBudgetStatus(1000, 800), "THRESHOLD_REACHED");
    assert.equal(determineBudgetStatus(1000, 1000), "THRESHOLD_REACHED");
    assert.equal(determineBudgetStatus(1000, 1100), "EXCEEDED");
});

test("DashboardController.openDashboard rejects unauthenticated requests with 401", async () => {
    const controller = createDashboardController();
    const req = createMockReq();
    const res = createMockRes();

    await controller.openDashboard(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.json().success, false);
});

test("DashboardController.openDashboard queries all 6 repositories by userId and calculates budget status", async () => {
    const seenUserIds = [];
    const controller = createDashboardController({
        appointmentModel: {
            async findUpcoming(userId) {
                seenUserIds.push(userId);
                return [{ appointmentId: "a1", title: "Advisor Meeting", startTime: "2026-12-12T10:00:00", endTime: "2026-12-12T11:00:00", location: "Room 204" }];
            }
        },
        taskModel: {
            async findPending(userId) {
                seenUserIds.push(userId);
                return [{ taskId: "t1", title: "Submit Lab", dueDate: "2026-12-13T18:00:00", priority: "HIGH", status: "IN_PROGRESS" }];
            }
        },
        goalModel: {
            async findActive(userId) {
                seenUserIds.push(userId);
                return [{ goalId: "g1", title: "Finish Project", targetValue: 100, progressValue: 60, progressPercentage: 60, targetDate: "2026-12-30" }];
            }
        },
        eventModel: {
            async findUpcoming(userId) {
                seenUserIds.push(userId);
                return [{ eventId: "e1", title: "Demo Day", dateTime: "2026-12-14T14:00:00", notificationsEnabled: true, notifyBeforeMinutes: 30 }];
            }
        },
        budgetModel: {
            async findCurrentBudgets(userId) {
                seenUserIds.push(userId);
                return [
                    { budgetId: "b1", category: "Food", period: "MONTHLY", allocatedAmount: 1000 },
                    { budgetId: "b2", category: "Books", period: "MONTHLY", allocatedAmount: 200 },
                    { budgetId: "b3", category: "Transit", period: "MONTHLY", allocatedAmount: 100 }
                ];
            }
        },
        expenseModel: {
            async calculateTotals(userId, period) {
                seenUserIds.push(userId);
                return {
                    period,
                    totalSpent: 1050,
                    byCategory: { food: 800, books: 50, transit: 200 }
                };
            }
        }
    });

    const req = createMockReq({ cookie: `userId=${USER_ID}` });
    const res = createMockRes();

    await controller.openDashboard(req, res);

    assert.equal(res.statusCode, 200);
    const payload = res.json();
    assert.equal(payload.success, true);
    assert.deepEqual(payload.unavailableSections, []);
    assert.equal(seenUserIds.length, 6);
    assert.ok(seenUserIds.every((id) => id === USER_ID));

    assert.equal(payload.summary.upcomingAppointments.length, 1);
    assert.equal(payload.summary.pendingTasks.length, 1);
    assert.equal(payload.summary.activeGoals.length, 1);
    assert.equal(payload.summary.upcomingEvents.length, 1);
    assert.deepEqual(
        payload.summary.currentBudgets.map((b) => ({
            category: b.category,
            expenseTotals: b.expenseTotals,
            remainingBudget: b.remainingBudget,
            status: b.status
        })),
        [
            { category: "Food", expenseTotals: 800, remainingBudget: 200, status: "THRESHOLD_REACHED" },
            { category: "Books", expenseTotals: 50, remainingBudget: 150, status: "BELOW_THRESHOLD" },
            { category: "Transit", expenseTotals: 200, remainingBudget: -100, status: "EXCEEDED" }
        ]
    );
});

test("DashboardController.openDashboard handles partial repository failures (UC-35 A2)", async () => {
    const originalConsoleError = console.error;
    console.error = () => {};

    try {
        const controller = createDashboardController({
            appointmentModel: { async findUpcoming() { return []; } },
            taskModel: { async findPending() { throw new Error("DB timeout"); } },
            goalModel: { async findActive() { return [{ goalId: "g1", title: "Read", targetValue: 10, progressValue: 2, progressPercentage: 20, targetDate: "2026-12-20" }]; } },
            eventModel: { async findUpcoming() { return []; } },
            budgetModel: { async findCurrentBudgets() { return []; } },
            expenseModel: { async calculateTotals() { return { period: "MONTHLY", totalSpent: 0, byCategory: {} }; } }
        });

        const req = createMockReq({ cookie: `userId=${USER_ID}` });
        const res = createMockRes();

        await controller.openDashboard(req, res);

        assert.equal(res.statusCode, 200);
        const payload = res.json();
        assert.deepEqual(payload.unavailableSections, ["pendingTasks"]);
        assert.equal(payload.summary.activeGoals.length, 1);
        assert.deepEqual(payload.summary.pendingTasks, []);
    } finally {
        console.error = originalConsoleError;
    }
});

test("ProfileController.viewProfile returns name and email without passwordHash", async () => {
    const controller = createProfileController({
        userModel: {
            async findById(userId) {
                assert.equal(userId, USER_ID);
                return { userId: USER_ID, name: "Sara Ali", email: "sara@university.edu" };
            }
        }
    });

    const req = createMockReq({ cookie: `userId=${USER_ID}` });
    const res = createMockRes();
    await controller.viewProfile(req, res);

    assert.equal(res.statusCode, 200);
    const payload = res.json();
    assert.deepEqual(payload.profile, {
        userId: USER_ID,
        name: "Sara Ali",
        email: "sara@university.edu"
    });
    assert.equal("passwordHash" in payload.profile, false);
});

test("ProfileController.updateProfile validates input, checks duplicate email, and saves changes", async () => {
    let savedUser = null;
    const controller = createProfileController({
        userModel: {
            async findById(userId) {
                return savedUser || { userId, name: "Sara Ali", email: "sara@university.edu" };
            },
            async existsByEmail(email) {
                return email === "taken@university.edu";
            },
            async save(user) {
                savedUser = user;
                return true;
            }
        }
    });

    // Invalid input (UC-05 A1)
    const badReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        body: { name: "", email: "not-an-email" }
    });
    const badRes = createMockRes();
    await controller.updateProfile(badReq, badRes);
    assert.equal(badRes.statusCode, 400);
    assert.ok(badRes.json().fieldErrors.name);
    assert.ok(badRes.json().fieldErrors.email);

    // Duplicate email
    const dupReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        body: { name: "Sara Ali", email: "taken@university.edu" }
    });
    const dupRes = createMockRes();
    await controller.updateProfile(dupReq, dupRes);
    assert.equal(dupRes.statusCode, 409);

    // Valid update
    const okReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        body: { name: "Sara Hassan", email: "sara.h@university.edu" }
    });
    const okRes = createMockRes();
    await controller.updateProfile(okReq, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.json().profile.name, "Sara Hassan");
    assert.equal(okRes.json().profile.email, "sara.h@university.edu");
});

test("ProfileController.changePassword verifies current password and hashes new password", async () => {
    let updatedHash = null;
    const controller = createProfileController({
        userModel: {
            async findAuthById(userId) {
                return {
                    userId,
                    name: "Sara Ali",
                    email: "sara@university.edu",
                    passwordHash: "hashed:OldPass#123"
                };
            },
            async save(user) {
                updatedHash = user.passwordHash;
                return true;
            }
        },
        passwordUtil: {
            async comparePassword(plain, hash) {
                return `hashed:${plain}` === hash;
            },
            async hashPassword(plain) {
                return `hashed:${plain}`;
            }
        }
    });

    // Wrong current password
    const wrongReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        body: { currentPassword: "WrongPassword", newPassword: "NewPass#123", confirmPassword: "NewPass#123" }
    });
    const wrongRes = createMockRes();
    await controller.changePassword(wrongReq, wrongRes);
    assert.equal(wrongRes.statusCode, 400);
    assert.ok(wrongRes.json().fieldErrors.currentPassword);

    // Valid password change
    const okReq = createMockReq({
        cookie: `userId=${USER_ID}`,
        body: { currentPassword: "OldPass#123", newPassword: "NewPass#456", confirmPassword: "NewPass#456" }
    });
    const okRes = createMockRes();
    await controller.changePassword(okReq, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(updatedHash, "hashed:NewPass#456");
});
