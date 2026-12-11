const dashboardLoading = document.getElementById("dashboardLoading");
const dashboardAlert = document.getElementById("dashboardAlert");
const refreshDashboardBtn = document.getElementById("refreshDashboardBtn");

const appointmentsBody = document.getElementById("appointmentsBody");
const eventsBody = document.getElementById("eventsBody");
const tasksBody = document.getElementById("tasksBody");
const goalsBody = document.getElementById("goalsBody");
const budgetsBody = document.getElementById("budgetsBody");

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatNumber(value) {
    return new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 2
    }).format(Number(value) || 0);
}

function formatCurrency(value) {
    return new Intl.NumberFormat(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(value) || 0);
}

function formatDateTime(value) {
    if (!value) {
        return "";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

function formatTimeOnly(value) {
    if (!value) {
        return "";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit"
    });
}

function formatDateOnly(value) {
    if (!value) {
        return "";
    }

    const parts = String(value).split("-").map(Number);

    if (parts.length === 3 && parts.every(Number.isFinite)) {
        return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
    }

    return String(value);
}

function renderUnavailable(container) {
    container.innerHTML = `
        <div class="panel-unavailable" role="status">
            This section is temporarily unavailable.
        </div>
    `;
}

function renderEmpty(container, message) {
    container.innerHTML = `<div class="panel-empty">${escapeHtml(message)}</div>`;
}

function renderAppointments(appointments, isUnavailable) {
    document.getElementById("appointmentsCount").textContent = isUnavailable ? "!" : appointments.length;
    document.getElementById("kpiAppointments").textContent = isUnavailable ? "--" : appointments.length;

    if (isUnavailable) {
        renderUnavailable(appointmentsBody);
        return;
    }

    if (!appointments.length) {
        renderEmpty(appointmentsBody, "No upcoming appointments scheduled.");
        return;
    }

    appointmentsBody.innerHTML = `
        <ul class="panel-list">
            ${appointments.map((appointment) => `
                <li class="panel-item">
                    <div class="panel-item-row">
                        <span class="panel-item-title">${escapeHtml(appointment.title)}</span>
                    </div>
                    <div class="panel-item-meta">
                        <span>${escapeHtml(formatDateTime(appointment.startTime))} – ${escapeHtml(formatTimeOnly(appointment.endTime))}</span>
                        <span>Location: ${escapeHtml(appointment.location)}</span>
                    </div>
                </li>
            `).join("")}
        </ul>
    `;
}

function renderEvents(events, isUnavailable) {
    document.getElementById("eventsCount").textContent = isUnavailable ? "!" : events.length;
    document.getElementById("kpiEvents").textContent = isUnavailable ? "--" : events.length;

    if (isUnavailable) {
        renderUnavailable(eventsBody);
        return;
    }

    if (!events.length) {
        renderEmpty(eventsBody, "No upcoming events scheduled.");
        return;
    }

    eventsBody.innerHTML = `
        <ul class="panel-list">
            ${events.map((eventItem) => `
                <li class="panel-item">
                    <div class="panel-item-row">
                        <span class="panel-item-title">${escapeHtml(eventItem.title)}</span>
                        ${eventItem.notificationsEnabled ? `
                            <span class="dash-badge badge-notif-on" title="Reminder enabled (${escapeHtml(eventItem.notifyBeforeMinutes)} min before)">
                                <svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                                    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                                </svg>
                                Reminder On
                            </span>
                        ` : ""}
                    </div>
                    <div class="panel-item-meta">
                        <span>${escapeHtml(formatDateTime(eventItem.dateTime))}</span>
                    </div>
                </li>
            `).join("")}
        </ul>
    `;
}

function getPriorityBadgeClass(priority) {
    const normalized = String(priority || "").trim().toUpperCase();

    if (normalized === "HIGH") {
        return "badge-high";
    }

    if (normalized === "LOW") {
        return "badge-low";
    }

    return "badge-medium";
}

function renderTasks(tasks, isUnavailable) {
    document.getElementById("tasksCount").textContent = isUnavailable ? "!" : tasks.length;
    document.getElementById("kpiTasks").textContent = isUnavailable ? "--" : tasks.length;

    if (isUnavailable) {
        renderUnavailable(tasksBody);
        return;
    }

    if (!tasks.length) {
        renderEmpty(tasksBody, "No pending tasks right now.");
        return;
    }

    tasksBody.innerHTML = `
        <ul class="panel-list">
            ${tasks.map((task) => {
                const statusClass = task.status === "IN_PROGRESS" ? "badge-in-progress" : "badge-todo";
                const priorityClass = getPriorityBadgeClass(task.priority);

                return `
                    <li class="panel-item">
                        <div class="panel-item-row">
                            <span class="panel-item-title">${escapeHtml(task.title)}</span>
                            <div class="badge-group">
                                <span class="dash-badge ${priorityClass}">${escapeHtml(task.priority)}</span>
                                <span class="dash-badge ${statusClass}">${escapeHtml(task.status)}</span>
                            </div>
                        </div>
                        <div class="panel-item-meta">
                            <span>Due: ${escapeHtml(formatDateTime(task.dueDate))}</span>
                        </div>
                    </li>
                `;
            }).join("")}
        </ul>
    `;
}

function renderGoals(goals, isUnavailable) {
    document.getElementById("kpiGoals").textContent = isUnavailable ? "--" : goals.length;

    if (isUnavailable) {
        renderUnavailable(goalsBody);
        return;
    }

    if (!goals.length) {
        renderEmpty(goalsBody, "No active goals yet.");
        return;
    }

    goalsBody.innerHTML = `
        <ul class="panel-list">
            ${goals.map((goal) => {
                const percentage = Math.min(100, Math.max(0, Number(goal.progressPercentage) || 0));

                return `
                    <li class="panel-item">
                        <div class="panel-item-row">
                            <span class="panel-item-title">${escapeHtml(goal.title)}</span>
                            <span class="panel-item-meta"><strong>${formatNumber(percentage)}%</strong></span>
                        </div>
                        <div class="panel-item-meta">
                            <span>Deadline: ${escapeHtml(formatDateOnly(goal.targetDate))}</span>
                            <span>${formatNumber(goal.progressValue)} / ${formatNumber(goal.targetValue)}</span>
                        </div>
                        <div
                            class="goal-mini-track"
                            role="progressbar"
                            aria-label="${escapeHtml(goal.title)} progress"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow="${percentage}"
                        >
                            <div class="goal-mini-fill" style="width: ${percentage}%"></div>
                        </div>
                    </li>
                `;
            }).join("")}
        </ul>
    `;
}

function getBudgetStatusClass(status) {
    if (status === "EXCEEDED") {
        return "budget-status-exceeded";
    }

    if (status === "THRESHOLD_REACHED") {
        return "budget-status-threshold";
    }

    return "budget-status-below";
}

function renderBudgets(budgets, expenseTotals, isUnavailable) {
    const expensesUnavailable = isUnavailable.expenseTotals;
    const budgetsUnavailable = isUnavailable.currentBudgets || expensesUnavailable;

    document.getElementById("kpiExpenses").textContent = expensesUnavailable
        ? "--"
        : formatCurrency(expenseTotals && expenseTotals.totalSpent);
    document.getElementById("budgetsCount").textContent = budgetsUnavailable ? "!" : budgets.length;

    if (budgetsUnavailable) {
        renderUnavailable(budgetsBody);
        return;
    }

    if (!budgets.length) {
        renderEmpty(budgetsBody, "No active budgets configured.");
        return;
    }

    budgetsBody.innerHTML = `
        <div class="budgets-grid">
            ${budgets.map((budget) => {
                const statusClass = getBudgetStatusClass(budget.status);
                const remainingNegative = Number(budget.remainingBudget) < 0;

                return `
                    <article class="budget-card">
                        <div class="panel-item-row">
                            <div>
                                <div class="panel-item-title">${escapeHtml(budget.category)}</div>
                                <span class="panel-item-meta">${escapeHtml(budget.period)}</span>
                            </div>
                            <span class="dash-badge ${statusClass}">${escapeHtml(budget.status)}</span>
                        </div>
                        <div class="budget-metrics">
                            <div>
                                <span class="budget-metric-label">Allocated</span>
                                <span class="budget-metric-value">${formatCurrency(budget.allocatedAmount)}</span>
                            </div>
                            <div>
                                <span class="budget-metric-label">Spent</span>
                                <span class="budget-metric-value">${formatCurrency(budget.expenseTotals)}</span>
                            </div>
                            <div>
                                <span class="budget-metric-label">Remaining</span>
                                <span class="budget-metric-value${remainingNegative ? " is-negative" : ""}">
                                    ${formatCurrency(budget.remainingBudget)}
                                </span>
                            </div>
                        </div>
                    </article>
                `;
            }).join("")}
        </div>
    `;
}

async function loadDashboard() {
    dashboardLoading.hidden = false;
    dashboardAlert.hidden = true;
    refreshDashboardBtn.disabled = true;

    try {
        const response = await fetch("/api/dashboard");
        const data = await response.json().catch(() => ({
            success: false,
            message: "The server returned an invalid response."
        }));

        if (response.status === 401) {
            window.location.href = "/login";
            return;
        }

        if (!response.ok || !data.success || !data.summary) {
            throw new Error(data.message || "Could not load dashboard summary.");
        }

        const summary = data.summary;
        const unavailableSet = new Set(data.unavailableSections || []);

        renderAppointments(summary.upcomingAppointments || [], unavailableSet.has("upcomingAppointments"));
        renderEvents(summary.upcomingEvents || [], unavailableSet.has("upcomingEvents"));
        renderTasks(summary.pendingTasks || [], unavailableSet.has("pendingTasks"));
        renderGoals(summary.activeGoals || [], unavailableSet.has("activeGoals"));
        renderBudgets(summary.currentBudgets || [], summary.expenseTotals, {
            currentBudgets: unavailableSet.has("currentBudgets"),
            expenseTotals: unavailableSet.has("expenseTotals")
        });
    } catch (error) {
        dashboardAlert.textContent = error.message || "Could not load dashboard.";
        dashboardAlert.hidden = false;
    } finally {
        dashboardLoading.hidden = true;
        refreshDashboardBtn.disabled = false;
    }
}

refreshDashboardBtn.addEventListener("click", loadDashboard);
loadDashboard();
