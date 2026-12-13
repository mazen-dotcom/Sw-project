(function () {
    const { api, esc, formatDateTime, showAlert, showError, toast, wireDialogs } = window.PA;

    const grid = document.getElementById("eventsGrid");
    const loading = document.getElementById("eventsLoading");
    const empty = document.getElementById("eventsEmpty");
    const alertBox = document.getElementById("eventAlert");
    const eventDialog = document.getElementById("eventDialog");
    const notifyDialog = document.getElementById("notifyDialog");
    const deleteDialog = document.getElementById("deleteDialog");

    let events = [];
    let filter = "upcoming";
    let eventToDelete = null;

    function isPast(event) {
        return new Date(event.dateTime).getTime() < Date.now();
    }

    function leadLabel(minutes) {
        if (minutes === 0) return "at event time";
        if (minutes % 1440 === 0) return `${minutes / 1440}d before`;
        if (minutes % 60 === 0) return `${minutes / 60}h before`;
        return `${minutes}m before`;
    }

    function createCard(event) {
        const past = isPast(event);
        const card = document.createElement("article");
        card.className = `ev-card${past ? " is-past" : ""}`;

        const reminder = event.notificationsEnabled
            ? `<span class="ev-remind on">Reminders on · Remind ${esc(leadLabel(event.notifyBeforeMinutes))}</span>`
            : `<span class="ev-remind off">Reminders off</span>`;

        card.innerHTML = `
            <div class="ev-card-top">
                <h4>${esc(event.title)}</h4>
                <span class="m-badge ${past ? "m-badge-muted" : ""}">${past ? "PAST" : "UPCOMING"}</span>
            </div>
            <div class="ev-when"><strong>${esc(formatDateTime(event.dateTime))}</strong></div>
            ${reminder}
            <div class="ev-actions">
                <button type="button" class="m-btn m-btn-secondary m-btn-sm" data-action="edit" data-id="${esc(event.eventId)}">Edit</button>
                <button type="button" class="m-btn m-btn-secondary m-btn-sm" data-action="notify" data-id="${esc(event.eventId)}">Notification Settings</button>
                <button type="button" class="m-btn m-btn-delete m-btn-sm" data-action="delete" data-id="${esc(event.eventId)}">Delete</button>
            </div>`;
        return card;
    }

    function visibleEvents() {
        if (filter === "upcoming") return events.filter((e) => !isPast(e));
        if (filter === "past") return events.filter(isPast).reverse();
        return events;
    }

    function render() {
        const list = visibleEvents();
        grid.replaceChildren(...list.map(createCard));
        document.getElementById("eventCount").textContent =
            `${list.length} ${list.length === 1 ? "event" : "events"}`;
        document.getElementById("eventsEmptyTitle").textContent =
            events.length === 0 ? "No events yet" : `No ${filter === "all" ? "" : filter + " "}events`;
        empty.hidden = list.length > 0;
    }

    async function loadEvents() {
        loading.hidden = false;
        empty.hidden = true;

        try {
            events = (await api("/api/events")).events;
        } catch (error) {
            events = [];
            showAlert(alertBox, error.message, "error");
        } finally {
            loading.hidden = true;
            render();
        }
    }

    function openEventDialog(event = null) {
        document.getElementById("eventForm").reset();
        document.getElementById("eventFormError").hidden = true;
        document.getElementById("eventId").value = event ? event.eventId : "";
        document.getElementById("eventDialogTitle").textContent = event ? "Edit Event" : "Create Event";
        document.getElementById("saveEventBtn").textContent = event ? "Save Changes" : "Create Event";

        if (event) {
            document.getElementById("eventTitle").value = event.title;
            document.getElementById("eventDateTime").value = event.dateTime.slice(0, 16);
        }

        eventDialog.showModal();
        document.getElementById("eventTitle").focus();
    }

    function openNotifyDialog(event) {
        document.getElementById("notifyFormError").hidden = true;
        document.getElementById("notifyEventId").value = event.eventId;
        document.getElementById("notifyDialogTitle").textContent = event.title;
        document.getElementById("notifyEnabled").checked = event.notificationsEnabled;
        document.getElementById("notifyBefore").value = String(event.notifyBeforeMinutes);

        // لو القيمة المحفوظة مش في القايمة، نضيفها عشان ما تضيعش
        const select = document.getElementById("notifyBefore");
        if (select.value !== String(event.notifyBeforeMinutes)) {
            const option = new Option(`${event.notifyBeforeMinutes} minutes before`, String(event.notifyBeforeMinutes));
            select.add(option);
            select.value = option.value;
        }

        notifyDialog.showModal();
    }

    function openDeleteDialog(event) {
        eventToDelete = event;
        document.getElementById("deleteEventError").hidden = true;
        document.getElementById("deleteEventTitle").textContent = event.title;
        deleteDialog.showModal();
    }

    async function saveEvent(submitEvent) {
        submitEvent.preventDefault();
        const button = document.getElementById("saveEventBtn");
        const errorBox = document.getElementById("eventFormError");
        const eventId = document.getElementById("eventId").value;
        const details = {
            title: document.getElementById("eventTitle").value.trim(),
            dateTime: document.getElementById("eventDateTime").value
        };

        button.disabled = true;
        errorBox.hidden = true;

        try {
            const data = await api(eventId ? `/api/events/${eventId}` : "/api/events", {
                method: eventId ? "PUT" : "POST",
                body: JSON.stringify(details)
            });
            eventDialog.close();
            await loadEvents();
            showAlert(alertBox, data.message);
        } catch (error) {
            showError(errorBox, error.message);
        } finally {
            button.disabled = false;
        }
    }

    async function saveNotifications(submitEvent) {
        submitEvent.preventDefault();
        const button = document.getElementById("saveNotifyBtn");
        const errorBox = document.getElementById("notifyFormError");
        const eventId = document.getElementById("notifyEventId").value;

        button.disabled = true;
        errorBox.hidden = true;

        try {
            const data = await api(`/api/events/${eventId}/notifications`, {
                method: "PUT",
                body: JSON.stringify({
                    notificationsEnabled: document.getElementById("notifyEnabled").checked,
                    notifyBeforeMinutes: Number(document.getElementById("notifyBefore").value)
                })
            });
            notifyDialog.close();
            await loadEvents();
            showAlert(alertBox, data.message);
        } catch (error) {
            showError(errorBox, error.message);
        } finally {
            button.disabled = false;
        }
    }

    async function confirmDelete() {
        if (!eventToDelete) return;
        const button = document.getElementById("confirmDeleteBtn");
        const errorBox = document.getElementById("deleteEventError");

        button.disabled = true;
        errorBox.hidden = true;

        try {
            const data = await api(`/api/events/${eventToDelete.eventId}`, { method: "DELETE" });
            deleteDialog.close();
            eventToDelete = null;
            await loadEvents();
            showAlert(alertBox, data.message);
        } catch (error) {
            showError(errorBox, error.message);
        } finally {
            button.disabled = false;
        }
    }

    // UC-25: polling بسيط — بيعرض Toast لكل reminder جديد
    function getSeen() {
        try { return new Set(JSON.parse(sessionStorage.getItem("seenEventReminders") || "[]")); }
        catch { return new Set(); }
    }

    function saveSeen(seen) {
        try { sessionStorage.setItem("seenEventReminders", JSON.stringify([...seen])); } catch { /* ignore */ }
    }

    async function checkReminders() {
        try {
            const data = await api("/api/events/reminders");
            const seen = getSeen();

            let hasNewReminder = false;

            data.reminders.forEach((reminder) => {
                if (seen.has(reminder.notificationId)) return;
                seen.add(reminder.notificationId);
                hasNewReminder = true;
                toast({ title: "Event reminder", message: reminder.message, type: "info" });
            });

            saveSeen(seen);

            if (hasNewReminder) {
                if (window.refreshNotifications) {
                    window.refreshNotifications();
                } else if (window.headerReady) {
                    window.headerReady.then(() => window.refreshNotifications?.());
                }
            }
        } catch { /* الـ polling ما يزعجش المستخدم */ }
    }

    document.getElementById("addEventBtn").addEventListener("click", () => openEventDialog());
    document.getElementById("emptyAddEventBtn").addEventListener("click", () => openEventDialog());
    document.getElementById("eventForm").addEventListener("submit", saveEvent);
    document.getElementById("notifyForm").addEventListener("submit", saveNotifications);
    document.getElementById("confirmDeleteBtn").addEventListener("click", confirmDelete);

    document.getElementById("eventFilter").addEventListener("click", (event) => {
        const button = event.target.closest("button[data-filter]");
        if (!button) return;
        filter = button.dataset.filter;
        document.querySelectorAll("#eventFilter button").forEach((b) => b.classList.toggle("active", b === button));
        render();
    });

    grid.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;
        const item = events.find((e) => e.eventId === button.dataset.id);
        if (!item) return;

        if (button.dataset.action === "edit") openEventDialog(item);
        else if (button.dataset.action === "notify") openNotifyDialog(item);
        else if (button.dataset.action === "delete") openDeleteDialog(item);
    });

    wireDialogs((dialog) => { if (dialog === deleteDialog) eventToDelete = null; });

    loadEvents();
    checkReminders();
    setInterval(checkReminders, 30000);
})();
