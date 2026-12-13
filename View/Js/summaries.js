const periodFilter = document.getElementById("periodFilter");
const categoryFilter = document.getElementById("categoryFilter");
const refreshSummariesBtn = document.getElementById("refreshSummariesBtn");
const summariesAlert = document.getElementById("summariesAlert");
const summariesLoading = document.getElementById("summariesLoading");

const totalExpensesEl = document.getElementById("totalExpenses");
const allocatedBudgetEl = document.getElementById("allocatedBudget");
const applicableExpensesEl = document.getElementById("applicableExpenses");
const remainingBudgetEl = document.getElementById("remainingBudget");
const budgetsCountEl = document.getElementById("budgetsCount");
const budgetsList = document.getElementById("budgetsList");
const noBudgetMessage = document.getElementById("noBudgetMessage");

const totalGoalsEl = document.getElementById("totalGoals");
const completedGoalsEl = document.getElementById("completedGoals");
const averageProgressEl = document.getElementById("averageProgress");
const goalsCountEl = document.getElementById("goalsCount");
const goalsGrid = document.getElementById("goalsGrid");
const goalsEmpty = document.getElementById("goalsEmpty");

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatMoney(value) {
    return new Intl.NumberFormat(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(value) || 0);
}

function formatNumber(value) {
    return new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 2
    }).format(Number(value) || 0);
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

function populateCategories(categories) {
    const selected = categoryFilter.value;
    const uniqueCategories = [...new Set((categories || []).filter(Boolean))];

    categoryFilter.innerHTML = `<option value="ALL">All Categories</option>` +
        uniqueCategories.map((category) => `
            <option value="${escapeHtml(category)}">${escapeHtml(category)}</option>
        `).join("");

    categoryFilter.value = uniqueCategories.includes(selected) ? selected : "ALL";
}

function budgetStatusLabel(status) {
    return {
        BELOW_THRESHOLD: "ACTIVE",
        THRESHOLD_REACHED: "THRESHOLD REACHED",
        EXCEEDED: "EXCEEDED"
    }[status] || status || "ACTIVE";
}

function renderBudgets(budgets) {
    budgetsCountEl.textContent = budgets.length;
    budgetsList.replaceChildren();

    budgets.forEach((budget) => {
        const remaining = Number(budget.remainingBudget ?? budget.remaining) || 0;
        const spent = Number(budget.spent ?? budget.applicableExpenses) || 0;
        const status = budget.status || "BELOW_THRESHOLD";
        const card = document.createElement("article");
        const statusClass = status === "EXCEEDED"
            ? " is-exceeded"
            : status === "THRESHOLD_REACHED" ? " is-threshold" : "";

        card.className = `budget-card${statusClass}`;
        card.innerHTML = `
            <div class="budget-card-top">
                <div>
                    <h5>${escapeHtml(budget.category)}</h5>
                    <span class="budget-period">${escapeHtml(budget.period)} budget</span>
                </div>
                <span class="budget-status ${escapeHtml(status)}">${escapeHtml(budgetStatusLabel(status))}</span>
            </div>
            <div class="budget-metrics">
                <div>
                    <span class="budget-metric-label">Allocated</span>
                    <span class="budget-metric-value">${formatMoney(budget.allocatedAmount)}</span>
                </div>
                <div>
                    <span class="budget-metric-label">Spent</span>
                    <span class="budget-metric-value">${formatMoney(spent)}</span>
                </div>
                <div>
                    <span class="budget-metric-label">Remaining</span>
                    <span class="budget-metric-value${remaining < 0 ? " is-negative" : ""}">${formatMoney(remaining)}</span>
                </div>
            </div>
        `;

        budgetsList.appendChild(card);
    });
}

function renderFinancialSummary(financial) {
    const hasBudget = Boolean(financial.hasBudget);
    const remaining = Number(financial.remainingBudget) || 0;

    totalExpensesEl.textContent = formatMoney(financial.totalExpenses);
    allocatedBudgetEl.textContent = hasBudget ? formatMoney(financial.allocatedBudget) : "—";
    applicableExpensesEl.textContent = formatMoney(financial.applicableExpenses);
    remainingBudgetEl.textContent = hasBudget ? formatMoney(financial.remainingBudget) : "—";
    remainingBudgetEl.classList.toggle("is-negative", hasBudget && remaining < 0);
    noBudgetMessage.hidden = hasBudget;

    renderBudgets(financial.budgets || []);
}

function renderGoalSummary(goalSummary) {
    const goals = goalSummary.goals || [];
    const completed = goals.filter((goal) => goal.progressValue >= goal.targetValue).length;

    totalGoalsEl.textContent = goalSummary.totalGoals ?? goals.length;
    completedGoalsEl.textContent = goalSummary.completedGoals ?? completed;
    averageProgressEl.textContent = `${formatNumber(goalSummary.averageProgress)}%`;
    goalsCountEl.textContent = goals.length;
    goalsEmpty.hidden = goals.length > 0;
    goalsGrid.replaceChildren();

    goals.forEach((goal) => {
        const isComplete = goal.progressValue >= goal.targetValue;
        const percentage = Math.min(100, Math.max(0, Number(goal.progressPercentage) || 0));
        const card = document.createElement("article");

        card.className = `goal-card${isComplete ? " is-complete" : ""}`;
        card.innerHTML = `
            <div class="goal-card-top">
                <h5>${escapeHtml(goal.title)}</h5>
                <span class="goal-deadline">${escapeHtml(formatDateOnly(goal.targetDate))}</span>
            </div>
            <div class="goal-progress-label">
                <span>Progress</span>
                <strong>${formatNumber(percentage)}%</strong>
            </div>
            <div
                class="goal-progress-track"
                role="progressbar"
                aria-label="${escapeHtml(goal.title)} progress"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="${percentage}"
            >
                <div
                    class="goal-progress-fill${isComplete ? " completed" : ""}"
                    style="width: ${percentage}%"
                ></div>
            </div>
            <div class="goal-progress-values">
                <span>${formatNumber(goal.progressValue)} / ${formatNumber(goal.targetValue)}</span>
                <span>${isComplete ? "Completed" : "In progress"}</span>
            </div>
        `;

        goalsGrid.appendChild(card);
    });
}

async function loadSummaries() {
    summariesLoading.hidden = false;
    summariesAlert.hidden = true;
    refreshSummariesBtn.disabled = true;
    periodFilter.disabled = true;
    categoryFilter.disabled = true;

    try {
        const params = new URLSearchParams({
            period: periodFilter.value,
            category: categoryFilter.value
        });
        const response = await fetch(`/api/summaries?${params}`);
        const data = await response.json().catch(() => ({
            success: false,
            message: "The server returned an invalid response."
        }));

        if (response.status === 401) {
            window.location.href = "/login";
            return;
        }

        if (!response.ok || !data.success) {
            const message = Array.isArray(data.errors) && data.errors.length > 0
                ? data.errors.join(". ")
                : data.message || "Could not load summaries.";
            throw new Error(message);
        }

        populateCategories(data.categories || []);
        renderFinancialSummary(data.financialSummary || {});
        renderGoalSummary(data.goalProgressSummary || {});
    } catch (error) {
        summariesAlert.textContent = error.message || "Could not load summaries.";
        summariesAlert.hidden = false;
    } finally {
        summariesLoading.hidden = true;
        refreshSummariesBtn.disabled = false;
        periodFilter.disabled = false;
        categoryFilter.disabled = false;
    }
}

periodFilter.addEventListener("change", loadSummaries);
categoryFilter.addEventListener("change", loadSummaries);
refreshSummariesBtn.addEventListener("click", loadSummaries);

loadSummaries();
