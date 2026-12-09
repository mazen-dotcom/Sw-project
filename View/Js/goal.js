const goalsGrid = document.getElementById("goalsGrid");
const goalsLoading = document.getElementById("goalsLoading");
const goalsEmpty = document.getElementById("goalsEmpty");
const goalCount = document.getElementById("goalCount");
const goalAlert = document.getElementById("goalAlert");
const goalDialog = document.getElementById("goalDialog");
const goalForm = document.getElementById("goalForm");
const goalFormError = document.getElementById("goalFormError");
const deleteDialog = document.getElementById("deleteDialog");
const deleteGoalError = document.getElementById("deleteGoalError");
const goalTargetInput = document.getElementById("goalTargetValue");
const goalProgressInput = document.getElementById("goalProgressValue");

function updateProgressLimit() {
    const targetValue = Number(goalTargetInput.value);

    goalProgressInput.max = Number.isFinite(targetValue) && targetValue > 0
        ? targetValue
        : "";
}

let goals = [];
let goalToDelete = null;
let alertTimer;

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });
    const data = await response.json().catch(() => ({
        success: false,
        message: "The server returned an invalid response"
    }));

    if (response.status === 401) {
        window.location.href = "/login";
        throw new Error("Please sign in to continue");
    }

    if (!response.ok) {
        throw new Error(data.message || "The request failed");
    }

    return data;
}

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
    }).format(Number(value));
}

function formatDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

function showAlert(message, type = "success") {
    clearTimeout(alertTimer);
    goalAlert.textContent = message;
    goalAlert.className = `goal-alert goal-alert-${type}`;
    goalAlert.hidden = false;

    alertTimer = setTimeout(() => {
        goalAlert.hidden = true;
    }, 4000);
}

function createGoalCard(goal) {
    const completed = goal.progressValue >= goal.targetValue;
    const percentage = Math.min(100, Math.max(0, Number(goal.progressPercentage)));
    const card = document.createElement("article");

    card.className = `goal-card${completed ? " is-complete" : ""}`;
    card.innerHTML = `
        <div class="goal-card-heading">
            <h4>${escapeHtml(goal.title)}</h4>
            <span class="goal-status${completed ? " completed" : ""}">
                ${completed ? "COMPLETED" : "ACTIVE"}
            </span>
        </div>
        <div class="goal-deadline">
            <span>Target date</span>
            <strong>${escapeHtml(formatDate(goal.targetDate))}</strong>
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
                class="goal-progress-fill${completed ? " completed" : ""}"
                style="width: ${percentage}%"
            ></div>
        </div>
        <div class="goal-progress-values">
            <span>${formatNumber(goal.progressValue)} / ${formatNumber(goal.targetValue)}</span>
            <span>${completed ? "Target reached" : "In progress"}</span>
        </div>
        <div class="goal-card-actions">
            <button
                type="button"
                class="goal-btn goal-btn-secondary"
                data-action="edit"
                data-goal-id="${escapeHtml(goal.goalId)}"
            >Update Progress / Edit</button>
            <button
                type="button"
                class="goal-btn goal-btn-delete"
                data-action="delete"
                data-goal-id="${escapeHtml(goal.goalId)}"
            >Delete</button>
        </div>
    `;

    return card;
}

function renderGoals() {
    goalsGrid.replaceChildren();
    goals.forEach((goal) => goalsGrid.appendChild(createGoalCard(goal)));

    const completed = goals.filter((goal) => goal.progressValue >= goal.targetValue).length;
    const average = goals.length > 0
        ? goals.reduce((total, goal) => total + Number(goal.progressPercentage), 0) / goals.length
        : 0;

    document.getElementById("totalGoals").textContent = goals.length;
    document.getElementById("completedGoals").textContent = completed;
    document.getElementById("averageProgress").textContent = `${formatNumber(average)}%`;
    goalCount.textContent = `${goals.length} ${goals.length === 1 ? "goal" : "goals"}`;
    goalsEmpty.hidden = goals.length > 0;
}

async function loadGoals() {
    goalsLoading.hidden = false;
    goalsEmpty.hidden = true;

    try {
        const data = await apiRequest("/api/goals");
        goals = data.goals;
        renderGoals();
    } catch (error) {
        goals = [];
        renderGoals();
        showAlert(error.message, "error");
    } finally {
        goalsLoading.hidden = true;
    }
}

function openGoalDialog(goal = null) {
    goalForm.reset();
    goalFormError.hidden = true;
    document.getElementById("goalId").value = goal ? goal.goalId : "";
    document.getElementById("goalDialogTitle").textContent = goal
        ? "Update Progress / Edit Goal"
        : "Create Goal";
    document.getElementById("saveGoalBtn").textContent = goal
        ? "Save Changes"
        : "Create Goal";

    if (goal) {
        document.getElementById("goalTitle").value = goal.title;
        document.getElementById("goalTargetValue").value = goal.targetValue;
        document.getElementById("goalProgressValue").value = goal.progressValue;
        document.getElementById("goalTargetDate").value = goal.targetDate;
    }

    updateProgressLimit();
    goalDialog.showModal();
    document.getElementById("goalTitle").focus();
}

function openDeleteDialog(goal) {
    goalToDelete = goal;
    deleteGoalError.hidden = true;
    document.getElementById("deleteGoalTitle").textContent = goal.title;
    deleteDialog.showModal();
}

async function saveGoal(event) {
    event.preventDefault();

    const saveButton = document.getElementById("saveGoalBtn");
    const goalId = document.getElementById("goalId").value;
    const details = {
        title: document.getElementById("goalTitle").value.trim(),
        targetValue: Number(document.getElementById("goalTargetValue").value),
        progressValue: Number(document.getElementById("goalProgressValue").value || 0),
        targetDate: document.getElementById("goalTargetDate").value
    };

    if (
        !Number.isFinite(details.progressValue) ||
        details.progressValue < 0 ||
        details.progressValue > details.targetValue
    ) {
        goalFormError.textContent =
            "Current progress must be between 0 and the target value.";
        goalFormError.hidden = false;
        return;
    }

    saveButton.disabled = true;
    goalFormError.hidden = true;

    try {
        const data = await apiRequest(
            goalId ? `/api/goals/${goalId}` : "/api/goals",
            {
                method: goalId ? "PUT" : "POST",
                body: JSON.stringify(details)
            }
        );

        goalDialog.close();
        await loadGoals();
        showAlert(data.message);
    } catch (error) {
        goalFormError.textContent = error.message;
        goalFormError.hidden = false;
    } finally {
        saveButton.disabled = false;
    }
}

async function confirmDelete() {
    if (!goalToDelete) {
        return;
    }

    const deleteButton = document.getElementById("confirmDeleteBtn");
    deleteButton.disabled = true;
    deleteGoalError.hidden = true;

    try {
        const data = await apiRequest(`/api/goals/${goalToDelete.goalId}`, {
            method: "DELETE"
        });

        deleteDialog.close();
        goalToDelete = null;
        await loadGoals();
        showAlert(data.message);
    } catch (error) {
        deleteGoalError.textContent = error.message;
        deleteGoalError.hidden = false;
    } finally {
        deleteButton.disabled = false;
    }
}

goalTargetInput.addEventListener("input", updateProgressLimit);
document.getElementById("addGoalBtn").addEventListener("click", () => openGoalDialog());
document.getElementById("emptyAddGoalBtn").addEventListener("click", () => openGoalDialog());
goalForm.addEventListener("submit", saveGoal);
document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);

goalsGrid.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const goal = goals.find((item) => item.goalId === button.dataset.goalId);

    if (!goal) {
        return;
    }

    if (button.dataset.action === "edit") {
        openGoalDialog(goal);
    } else if (button.dataset.action === "delete") {
        openDeleteDialog(goal);
    }
});

document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => {
        const dialog = document.getElementById(button.dataset.close);
        dialog.close();

        if (dialog === deleteDialog) {
            goalToDelete = null;
        }
    });
});

[goalDialog, deleteDialog].forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});

loadGoals();
