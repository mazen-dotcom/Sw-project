
const API = "/api/tasks";

const tasksList = document.getElementById("tasksList");

const taskModal = document.getElementById("taskModal");

const taskForm = document.getElementById("taskForm");

const conflictModal = document.getElementById("taskConflictModal");

const conflictList = document.getElementById("taskConflictList");

const deleteModal = document.getElementById("taskDeleteModal");

let editingId = null;
let deletingId = null;
let pendingTask = null;


async function apiRequest(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    return { response, data };

}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}


function formatDate(date) {

    return new Date(date).toLocaleString();

}


function toLocalInput(date) {

    const d = new Date(date);

    const local = new Date(
        d.getTime() - d.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);

}


// Load tasks
async function loadTasks() {

    tasksList.innerHTML = "Loading...";

    try {

        const { response, data } = await apiRequest(API);

        if (!response.ok) {
            throw new Error(data.message);
        }

        if (data.tasks.length === 0) {

            tasksList.innerHTML = `
                <div class="empty-state">
                    <h3>No Tasks Yet</h3>
                    <p>Create your first task.</p>
                </div>
            `;

            return;

        }

        tasksList.innerHTML = data.tasks.map(task => `

            <div class="task-card">

                <h3>${escapeHTML(task.Title)}</h3>

                <p>
                    Due:
                    ${formatDate(task.DueDate)}
                </p>

                <p>
                    Priority:
                    <strong class="priority-${escapeHTML(task.Priority)}">
                        ${escapeHTML(task.Priority)}
                    </strong>
                </p>

                <p>
                    Status:
                    <span class="status status-${escapeHTML(task.Status)}">
                        ${escapeHTML(task.Status)}
                    </span>
                </p>

                <label>Change Status</label>

                <select
                    onchange="changeStatus('${task.TaskId}', this.value)">

                    <option value="TODO"
                        ${task.Status === "TODO" ? "selected" : ""}>
                        TODO
                    </option>

                    <option value="IN_PROGRESS"
                        ${task.Status === "IN_PROGRESS" ? "selected" : ""}>
                        IN_PROGRESS
                    </option>

                    <option value="DONE"
                        ${task.Status === "DONE" ? "selected" : ""}>
                        DONE
                    </option>

                </select>

                <br><br>

                <button
                    class="primary-btn"
                    onclick="editTask('${task.TaskId}')">
                    Edit
                </button>

                <button
                    class="danger-btn"
                    onclick="askDeleteTask('${task.TaskId}')">
                    Delete
                </button>

            </div>

        `).join("");

    } catch (error) {

        tasksList.innerHTML = `<p>${escapeHTML(error.message)}</p>`;

    }

}


// Open Add Form
document.getElementById("addTaskBtn").onclick = () => {

    editingId = null;

    taskForm.reset();

    document.getElementById("taskFormTitle").textContent = "Add Task";

    taskModal.classList.remove("hidden");

};


// Edit Task
async function editTask(id) {

    try {

        const { data } = await apiRequest(API);

        const task = data.tasks.find(item => item.TaskId === id);

        if (!task) {
            alert("Task not found");
            return;
        }

        editingId = id;

        document.getElementById("taskTitle").value = task.Title;

        document.getElementById("dueDate").value =
            toLocalInput(task.DueDate);

        document.getElementById("priority").value = task.Priority;

        document.getElementById("taskStatus").value = task.Status;

        document.getElementById("taskFormTitle").textContent =
            "Edit Task";

        taskModal.classList.remove("hidden");

    } catch (error) {

        alert(error.message);

    }

}


// Submit Task Form
taskForm.onsubmit = async (event) => {

    event.preventDefault();

    const details = {

        Title: document.getElementById("taskTitle").value.trim(),

        DueDate: document.getElementById("dueDate").value,

        Priority: document.getElementById("priority").value,

        Status: document.getElementById("taskStatus").value,

        allowConflict: false

    };

    await saveTask(details);

};


// Save Task
async function saveTask(details) {

    const url = editingId ? `${API}/${editingId}` : API;

    const method = editingId ? "PUT" : "POST";

    try {

        const { response, data } = await apiRequest(url, {
            method,
            body: JSON.stringify(details)
        });

        if (response.status === 409 && data.hasConflict) {

            pendingTask = details;

            if (window.refreshNotifications) {
                window.refreshNotifications();
            } else if (window.headerReady) {
                window.headerReady.then(() => window.refreshNotifications?.());
            }

            showTaskConflicts(data.conflicts);

            return;

        }

        if (!response.ok) {
            throw new Error(data.message);
        }

        taskModal.classList.add("hidden");

        conflictModal.classList.add("hidden");

        pendingTask = null;

        taskForm.reset();

        await loadTasks();

    } catch (error) {

        alert(error.message);

    }

}


// Show Conflict Warning
function showTaskConflicts(conflicts) {

    conflictList.innerHTML = conflicts.map(item => `

        <div class="conflict-item">

            <strong>${escapeHTML(item.title)}</strong>

            <p>Type: ${escapeHTML(item.type)}</p>

            <p>
                ${formatDate(item.startTime)}
                -
                ${formatDate(item.endTime)}
            </p>

        </div>

    `).join("");

    conflictModal.classList.remove("hidden");

}


// Continue saving
document.getElementById("continueTaskSave").onclick = async () => {

    if (!pendingTask) return;

    await saveTask({
        ...pendingTask,
        allowConflict: true
    });

};


// Cancel conflict
document.getElementById("cancelTaskConflict").onclick = () => {

    pendingTask = null;

    conflictModal.classList.add("hidden");

};


// Change Status
async function changeStatus(id, status) {

    try {

        const { response, data } = await apiRequest(
            `${API}/${id}/status`,
            {
                method: "PATCH",
                body: JSON.stringify({ Status: status })
            }
        );

        if (!response.ok) {
            throw new Error(data.message);
        }

        await loadTasks();

    } catch (error) {

        alert(error.message);

        await loadTasks();

    }

}


// Ask Delete
function askDeleteTask(id) {

    deletingId = id;

    deleteModal.classList.remove("hidden");

}


// Confirm Delete
document.getElementById("confirmTaskDelete").onclick = async () => {

    if (!deletingId) return;

    try {

        const { response, data } = await apiRequest(
            `${API}/${deletingId}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error(data.message);
        }

        deletingId = null;

        deleteModal.classList.add("hidden");

        await loadTasks();

    } catch (error) {

        alert(error.message);

    }

};


// Cancel Delete
document.getElementById("cancelTaskDelete").onclick = () => {

    deletingId = null;

    deleteModal.classList.add("hidden");

};


// Cancel Form
document.getElementById("cancelTaskBtn").onclick = () => {

    taskModal.classList.add("hidden");

    conflictModal.classList.add("hidden");

    pendingTask = null;

    taskForm.reset();

};


// Start
loadTasks();
