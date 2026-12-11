
const API = "/api/appointments";

const list = document.getElementById("appointmentsList");

const modal = document.getElementById("appointmentModal");
const form = document.getElementById("appointmentForm");

const conflictModal = document.getElementById("conflictModal");
const conflictList = document.getElementById("conflictList");

const deleteModal = document.getElementById("deleteModal");

let editingId = null;
let deletingId = null;
let pendingData = null;


// Send request to backend
async function apiRequest(url, options = {}) {

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    return {
        response,
        data
    };

}


// Format date
function formatDate(date) {

    return new Date(date).toLocaleString();

}


// Load appointments
async function loadAppointments() {

    list.innerHTML = "<p>Loading...</p>";

    try {

        const { response, data } = await apiRequest(API);

        if (!response.ok) {
            throw new Error(data.message);
        }

        if (data.appointments.length === 0) {

            list.innerHTML = `
                <div class="empty-state">
                    <h3>No Appointments Yet</h3>
                    <p>Add your first appointment.</p>
                </div>
            `;

            return;
        }

        list.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Title</th>
                        <th>Start Time</th>
                        <th>End Time</th>
                        <th>Location</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>

                    ${data.appointments.map(item => `

                        <tr>
                            <td>${escapeHTML(item.Title)}</td>

                            <td>${formatDate(item.StartTime)}</td>

                            <td>${formatDate(item.EndTime)}</td>

                            <td>${escapeHTML(item.Location)}</td>

                            <td>

                                <button
                                    class="primary-btn action-btn"
                                    onclick="editAppointment('${item.AppointmentId}')">
                                    Edit
                                </button>

                                <button
                                    class="danger-btn action-btn"
                                    onclick="askDelete('${item.AppointmentId}')">
                                    Delete
                                </button>

                            </td>
                        </tr>

                    `).join("")}

                </tbody>
            </table>
        `;

    } catch (error) {

        list.innerHTML = `<p>${escapeHTML(error.message)}</p>`;

    }

}


// Prevent HTML injection when displaying database content
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}


// Open empty form
document.getElementById("addAppointmentBtn").onclick = () => {

    editingId = null;

    form.reset();

    document.getElementById("formTitle").textContent =
        "Add Appointment";

    modal.classList.remove("hidden");

};


// Edit appointment
async function editAppointment(id) {

    try {

        const { data } = await apiRequest(API);

        const appointment = data.appointments.find(
            item => item.AppointmentId === id
        );

        if (!appointment) {
            alert("Appointment not found");
            return;
        }

        editingId = id;

        document.getElementById("appointmentTitle").value =
            appointment.Title;

        document.getElementById("startTime").value =
            toLocalInput(appointment.StartTime);

        document.getElementById("endTime").value =
            toLocalInput(appointment.EndTime);

        document.getElementById("location").value =
            appointment.Location;

        document.getElementById("formTitle").textContent =
            "Edit Appointment";

        modal.classList.remove("hidden");

    } catch (error) {

        alert(error.message);

    }

}


// Convert date to datetime-local format
function toLocalInput(date) {

    const d = new Date(date);

    const local = new Date(
        d.getTime() - d.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);

}


// Submit appointment form
form.onsubmit = async (event) => {

    event.preventDefault();

    const details = {

        Title: document.getElementById("appointmentTitle").value.trim(),

        StartTime: document.getElementById("startTime").value,

        EndTime: document.getElementById("endTime").value,

        Location: document.getElementById("location").value.trim(),

        allowConflict: false

    };

    if (new Date(details.EndTime) <= new Date(details.StartTime)) {

        alert("End Time must be after Start Time");

        return;

    }

    await saveAppointment(details);

};


// Save appointment
async function saveAppointment(details) {

    const url = editingId
        ? `${API}/${editingId}`
        : API;

    const method = editingId ? "PUT" : "POST";

    try {

        const { response, data } = await apiRequest(url, {
            method,
            body: JSON.stringify(details)
        });

        // Conflict detected
        if (response.status === 409 && data.hasConflict) {

            pendingData = details;

            showConflicts(data.conflicts);

            return;

        }

        if (!response.ok) {
            throw new Error(data.message);
        }

        modal.classList.add("hidden");

        conflictModal.classList.add("hidden");

        form.reset();

        await loadAppointments();

        pendingData = null;

    } catch (error) {

        alert(error.message);

    }

}


// Display conflict list
function showConflicts(conflicts) {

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


// Continue saving despite conflicts
document.getElementById("continueSaveBtn").onclick = async () => {

    if (!pendingData) return;

    const confirmedData = {
        ...pendingData,
        allowConflict: true
    };

    await saveAppointment(confirmedData);

};


// Cancel conflict warning
document.getElementById("cancelConflictBtn").onclick = () => {

    pendingData = null;

    conflictModal.classList.add("hidden");

    // Keep the form open so the user can edit the time

};


// Cancel form
document.getElementById("cancelAppointmentBtn").onclick = () => {

    modal.classList.add("hidden");

    conflictModal.classList.add("hidden");

    pendingData = null;

    form.reset();

};


// Ask before deleting
function askDelete(id) {

    deletingId = id;

    deleteModal.classList.remove("hidden");

}


// Confirm deletion
document.getElementById("confirmDeleteBtn").onclick = async () => {

    if (!deletingId) return;

    try {

        const { response, data } = await apiRequest(
            `${API}/${deletingId}`,
            { method: "DELETE" }
        );

        if (!response.ok) {
            throw new Error(data.message);
        }

        deleteModal.classList.add("hidden");

        deletingId = null;

        await loadAppointments();

    } catch (error) {

        alert(error.message);

    }

};


// Cancel deletion
document.getElementById("cancelDeleteBtn").onclick = () => {

    deletingId = null;

    deleteModal.classList.add("hidden");

};


// Start page
loadAppointments();
