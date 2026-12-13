(function () {
    const { api, esc, money, formatDate, showAlert, showError, toast, wireDialogs } = window.PA;

    const alertBox = document.getElementById("financeAlert");
    const banners = document.getElementById("budgetBanners");
    const budgetDialog = document.getElementById("budgetDialog");
    const expenseDialog = document.getElementById("expenseDialog");
    const deleteDialog = document.getElementById("deleteDialog");

    const STATUS = {
        BELOW_THRESHOLD: { label: "ACTIVE", badge: "m-badge-ok", cls: "" },
        THRESHOLD_REACHED: { label: "THRESHOLD REACHED", badge: "m-badge-warn", cls: "warn" },
        EXCEEDED: { label: "OVER BUDGET", badge: "m-badge-danger", cls: "danger" }
    };
    const PERIOD_LABELS = { WEEKLY: "Weekly", MONTHLY: "Monthly", SEMESTER: "Semester", YEARLY: "Yearly" };

    let budgets = [];
    let expenses = [];
    let categories = [];
    let pendingDelete = null;

    function today() {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, "0");
        return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }

    /* ---------- Alerts (UC-34) ---------- */
    function handleAlerts(alerts) {
        (alerts || []).forEach((alert) => {
            const exceeded = alert.type === "BUDGET_EXCEEDED";
            const kind = exceeded ? "danger" : "warning";
            const banner = document.createElement("div");

            banner.className = `fin-banner ${kind}`;
            banner.setAttribute("role", "alert");
            banner.innerHTML = `<span>${esc(alert.message)}</span><button type="button" aria-label="Dismiss">×</button>`;
            banner.querySelector("button").addEventListener("click", () => banner.remove());
            banners.prepend(banner);

            toast({
                title: exceeded ? "Budget exceeded" : "Budget threshold reached",
                message: alert.message,
                type: kind
            });
        });

        if ((alerts || []).length > 0) {
            if (window.refreshNotifications) {
                window.refreshNotifications();
            } else if (window.headerReady) {
                window.headerReady.then(() => window.refreshNotifications?.());
            }
        }
    }

    /* ---------- Budgets ---------- */
    function budgetCard(budget) {
        const meta = STATUS[budget.status] || STATUS.BELOW_THRESHOLD;
        const width = Math.min(100, Math.max(0, budget.percentUsed));
        const card = document.createElement("article");

        card.className = `fin-card ${meta.cls}`;
        card.innerHTML = `
            <div class="fin-card-top">
                <h4>${esc(budget.category)}</h4>
                <span class="m-badge ${meta.badge}">${meta.label}</span>
            </div>
            <div class="fin-period">${esc(PERIOD_LABELS[budget.period] || budget.period)} budget</div>
            <div class="fin-track" role="progressbar" aria-label="${esc(budget.category)} spending"
                 aria-valuemin="0" aria-valuemax="100" aria-valuenow="${width}">
                <div class="fin-fill ${meta.cls}" style="width: ${width}%"></div>
                <span class="fin-marker" style="left: ${Math.min(100, budget.threshold)}%" title="Alert at ${budget.threshold}%"></span>
            </div>
            <div class="fin-percent">${money(budget.percentUsed)}% used · alert at ${budget.threshold}%</div>
            <dl class="fin-rows">
                <dt>Allocated</dt><dd>${money(budget.allocatedAmount)}</dd>
                <dt>Spent so far</dt><dd>${money(budget.spent)}</dd>
                <dt>Remaining</dt><dd class="${budget.remaining < 0 ? "m-bad" : "m-good"}">${money(budget.remaining)}</dd>
            </dl>
            <div class="fin-card-actions">
                <button type="button" class="m-btn m-btn-secondary m-btn-sm" data-action="edit-budget" data-id="${esc(budget.budgetId)}">Edit</button>
                <button type="button" class="m-btn m-btn-delete m-btn-sm" data-action="delete-budget" data-id="${esc(budget.budgetId)}">Delete</button>
            </div>`;
        return card;
    }

    function renderBudgets() {
        const grid = document.getElementById("budgetsGrid");
        grid.replaceChildren(...budgets.map(budgetCard));
        document.getElementById("sumBudgets").textContent = budgets.length;
        document.getElementById("sumThreshold").textContent = budgets.filter((b) => b.status === "THRESHOLD_REACHED").length;
        document.getElementById("sumExceeded").textContent = budgets.filter((b) => b.status === "EXCEEDED").length;
        document.getElementById("budgetsEmpty").hidden = budgets.length > 0;
    }

    async function loadBudgets() {
        document.getElementById("budgetsLoading").hidden = false;
        try {
            budgets = (await api("/api/budgets")).budgets;
        } catch (error) {
            budgets = [];
            showAlert(alertBox, error.message, "error");
        } finally {
            document.getElementById("budgetsLoading").hidden = true;
            renderBudgets();
        }
    }

    /* ---------- Expenses ---------- */
    function renderCategories() {
        const filterSelect = document.getElementById("filterCategory");
        const selected = filterSelect.value;
        filterSelect.innerHTML = `<option value="">All categories</option>` +
            categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
        filterSelect.value = categories.includes(selected) ? selected : "";

        document.getElementById("categoryList").innerHTML =
            categories.map((c) => `<option value="${esc(c)}"></option>`).join("");
    }

    function renderExpenses(total) {
        document.getElementById("expensesBody").innerHTML = expenses.map((expense) => `
            <tr>
                <td>${esc(formatDate(expense.date))}</td>
                <td>${esc(expense.category)}</td>
                <td class="fin-desc">${esc(expense.description) || "—"}</td>
                <td class="num">${money(expense.amount)}</td>
                <td>
                    <div class="row-actions">
                        <button type="button" class="m-btn m-btn-secondary m-btn-sm" data-action="edit-expense" data-id="${esc(expense.expenseId)}">Edit</button>
                        <button type="button" class="m-btn m-btn-delete m-btn-sm" data-action="delete-expense" data-id="${esc(expense.expenseId)}">Delete</button>
                    </div>
                </td>
            </tr>`).join("");

        document.getElementById("expenseTotal").textContent = money(total);
        document.getElementById("expensesTableWrap").hidden = expenses.length === 0;
        document.getElementById("expensesEmpty").hidden = expenses.length > 0;
    }

    async function loadExpenses() {
        const params = new URLSearchParams({
            period: document.getElementById("filterPeriod").value,
            category: document.getElementById("filterCategory").value
        });

        document.getElementById("expensesLoading").hidden = false;
        try {
            const data = await api(`/api/expenses?${params}`);
            expenses = data.expenses;
            categories = data.categories;
            renderCategories();
            renderExpenses(data.total);
        } catch (error) {
            expenses = [];
            renderExpenses(0);
            showAlert(alertBox, error.message, "error");
        } finally {
            document.getElementById("expensesLoading").hidden = true;
        }
    }

    /* ---------- Dialogs ---------- */
    function openBudgetDialog(budget = null) {
        document.getElementById("budgetForm").reset();
        document.getElementById("budgetFormError").hidden = true;
        document.getElementById("budgetId").value = budget ? budget.budgetId : "";
        document.getElementById("budgetDialogTitle").textContent = budget ? "Edit Budget" : "Create Budget";
        document.getElementById("saveBudgetBtn").textContent = budget ? "Save Changes" : "Create Budget";
        document.getElementById("budgetThreshold").value = 80;

        if (budget) {
            document.getElementById("budgetCategory").value = budget.category;
            document.getElementById("budgetPeriod").value = budget.period;
            document.getElementById("budgetAmount").value = budget.allocatedAmount;
            document.getElementById("budgetThreshold").value = budget.threshold;
        }

        budgetDialog.showModal();
        document.getElementById("budgetCategory").focus();
    }

    function openExpenseDialog(expense = null) {
        document.getElementById("expenseForm").reset();
        document.getElementById("expenseFormError").hidden = true;
        document.getElementById("expenseId").value = expense ? expense.expenseId : "";
        document.getElementById("expenseDialogTitle").textContent = expense ? "Edit Expense" : "Record Expense";
        document.getElementById("saveExpenseBtn").textContent = expense ? "Save Changes" : "Save Expense";
        document.getElementById("expenseDate").value = today();

        if (expense) {
            document.getElementById("expenseAmount").value = expense.amount;
            document.getElementById("expenseDate").value = expense.date;
            document.getElementById("expenseCategory").value = expense.category;
            document.getElementById("expenseDescription").value = expense.description;
        }

        expenseDialog.showModal();
        document.getElementById("expenseAmount").focus();
    }

    function openDeleteDialog(kind, id, label) {
        pendingDelete = { kind, id };
        document.getElementById("deleteError").hidden = true;
        document.getElementById("deleteDialogTitle").textContent = kind === "budget" ? "Delete this budget?" : "Delete this expense?";
        document.getElementById("deleteLabel").textContent = label;
        deleteDialog.showModal();
    }

    /* ---------- Save / delete ---------- */
    async function submitForm(event, { button, errorBox, dialog, url, method, body, after }) {
        event.preventDefault();
        button.disabled = true;
        errorBox.hidden = true;

        try {
            const data = await api(url, { method, body: JSON.stringify(body) });
            dialog.close();
            await after();
            handleAlerts(data.alerts);
            showAlert(alertBox, data.message);
        } catch (error) {
            showError(errorBox, error.message);
        } finally {
            button.disabled = false;
        }
    }

    function saveBudget(event) {
        const id = document.getElementById("budgetId").value;
        return submitForm(event, {
            button: document.getElementById("saveBudgetBtn"),
            errorBox: document.getElementById("budgetFormError"),
            dialog: budgetDialog,
            url: id ? `/api/budgets/${id}` : "/api/budgets",
            method: id ? "PUT" : "POST",
            body: {
                category: document.getElementById("budgetCategory").value.trim(),
                period: document.getElementById("budgetPeriod").value,
                allocatedAmount: Number(document.getElementById("budgetAmount").value),
                threshold: Number(document.getElementById("budgetThreshold").value || 80)
            },
            after: () => Promise.all([loadBudgets(), loadExpenses()])
        });
    }

    function saveExpense(event) {
        const id = document.getElementById("expenseId").value;
        return submitForm(event, {
            button: document.getElementById("saveExpenseBtn"),
            errorBox: document.getElementById("expenseFormError"),
            dialog: expenseDialog,
            url: id ? `/api/expenses/${id}` : "/api/expenses",
            method: id ? "PUT" : "POST",
            body: {
                amount: Number(document.getElementById("expenseAmount").value),
                date: document.getElementById("expenseDate").value,
                category: document.getElementById("expenseCategory").value.trim(),
                description: document.getElementById("expenseDescription").value.trim()
            },
            after: () => Promise.all([loadExpenses(), loadBudgets()])
        });
    }

    async function confirmDelete() {
        if (!pendingDelete) return;
        const button = document.getElementById("confirmDeleteBtn");
        const errorBox = document.getElementById("deleteError");
        const { kind, id } = pendingDelete;

        button.disabled = true;
        errorBox.hidden = true;

        try {
            const data = await api(`/api/${kind === "budget" ? "budgets" : "expenses"}/${id}`, { method: "DELETE" });
            deleteDialog.close();
            pendingDelete = null;
            await Promise.all([loadBudgets(), loadExpenses()]);
            handleAlerts(data.alerts);
            showAlert(alertBox, data.message);
        } catch (error) {
            showError(errorBox, error.message);
        } finally {
            button.disabled = false;
        }
    }

    /* ---------- Tabs & wiring ---------- */
    function switchTab(name) {
        document.querySelectorAll(".fin-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
        document.getElementById("budgetsTab").hidden = name !== "budgets";
        document.getElementById("expensesTab").hidden = name !== "expenses";
    }

    document.querySelectorAll(".fin-tabs button").forEach((button) => {
        button.addEventListener("click", () => switchTab(button.dataset.tab));
    });

    document.getElementById("addBudgetBtn").addEventListener("click", () => openBudgetDialog());
    document.getElementById("emptyAddBudgetBtn").addEventListener("click", () => openBudgetDialog());
    document.getElementById("addExpenseBtn").addEventListener("click", () => openExpenseDialog());
    document.getElementById("emptyAddExpenseBtn").addEventListener("click", () => openExpenseDialog());
    document.getElementById("budgetForm").addEventListener("submit", saveBudget);
    document.getElementById("expenseForm").addEventListener("submit", saveExpense);
    document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);
    document.getElementById("filterPeriod").addEventListener("change", loadExpenses);
    document.getElementById("filterCategory").addEventListener("change", loadExpenses);

    document.getElementById("budgetsGrid").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const budget = budgets.find((b) => b.budgetId === button.dataset.id);
        if (!budget) return;

        if (button.dataset.action === "edit-budget") openBudgetDialog(budget);
        else openDeleteDialog("budget", budget.budgetId, `${budget.category} (${PERIOD_LABELS[budget.period] || budget.period})`);
    });

    document.getElementById("expensesBody").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const expense = expenses.find((e) => e.expenseId === button.dataset.id);
        if (!expense) return;

        if (button.dataset.action === "edit-expense") openExpenseDialog(expense);
        else openDeleteDialog("expense", expense.expenseId, `${expense.category} expense of ${money(expense.amount)}`);
    });

    wireDialogs((dialog) => { if (dialog === deleteDialog) pendingDelete = null; });

    loadBudgets();
    loadExpenses();
})();
