const NOTIFICATION_BADGE_CLASSES = {
    BUDGET_THRESHOLD: "budget-threshold",
    BUDGET_EXCEEDED: "budget-exceeded",
    EVENT_REMINDER: "event-reminder",
    CONFLICT_ALERT: "conflict-alert"
};

const NOTIFICATION_SOURCE_LABELS = {
    BUDGET_THRESHOLD: "BudgetAlertService",
    BUDGET_EXCEEDED: "BudgetAlertService",
    EVENT_REMINDER: "Event alerts",
    CONFLICT_ALERT: "SchedulingService"
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatNotificationDate(value) {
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

function getNotificationSourceLabel(type) {
    return NOTIFICATION_SOURCE_LABELS[type] || "Personal Assistant";
}

function updateUnreadBadge(headerContainer, count) {
    const badge = headerContainer.querySelector("#unreadCount");
    const markAllButton = headerContainer.querySelector("#clearUnreadBtn");
    const unreadCount = Number(count) || 0;

    if (badge) {
        badge.textContent = unreadCount > 99 ? "99+" : unreadCount;
        badge.hidden = unreadCount === 0;
        badge.style.backgroundColor = unreadCount === 0 ? "#64748b" : "";
    }

    if (markAllButton) {
        markAllButton.disabled = unreadCount === 0;
    }
}

function showNotificationState(headerContainer, message) {
    const list = headerContainer.querySelector("#notificationList");

    if (list) {
        list.innerHTML = `
            <li class="notification-item notification-state-item">
                ${escapeHtml(message)}
            </li>
        `;
    }

    updateUnreadBadge(headerContainer, 0);
}

function renderNotifications(headerContainer, notifications, unreadCount) {
    const list = headerContainer.querySelector("#notificationList");

    if (!list) {
        return;
    }

    if (!notifications.length) {
        showNotificationState(headerContainer, "No notifications yet.");
        return;
    }

    list.innerHTML = notifications.map((notification) => {
        const type = notification.type || "CONFLICT_ALERT";
        const badgeClass = NOTIFICATION_BADGE_CLASSES[type] || "conflict-alert";
        const sourceLabel = getNotificationSourceLabel(type);
        const readHint = notification.isRead ? "" : " • Click to mark as read";

        return `
            <li
                class="notification-item${notification.isRead ? "" : " unread"}"
                data-notification-id="${escapeHtml(notification.notificationId)}"
                data-source-label="${escapeHtml(sourceLabel)}"
            >
                <div class="notification-top">
                    <span class="notif-badge ${badgeClass}">${escapeHtml(type)}</span>
                    <span class="notif-timestamp">${escapeHtml(formatNotificationDate(notification.createdAt))}</span>
                </div>
                <p class="notif-message">${escapeHtml(notification.message)}</p>
                <span class="notif-uc-ref" data-source-ref>
                    Triggered by ${escapeHtml(sourceLabel)}${readHint}
                </span>
            </li>
        `;
    }).join("");

    const actualUnreadCount = notifications.filter((notification) => !notification.isRead).length;
    updateUnreadBadge(
        headerContainer,
        unreadCount === undefined ? actualUnreadCount : unreadCount
    );
}

async function loadNotifications(headerContainer) {
    try {
        const response = await fetch("/api/notifications");
        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            showNotificationState(headerContainer, "Please sign in to view notifications.");
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load notifications");
        }

        renderNotifications(headerContainer, data.notifications || [], data.unreadCount);
    } catch (error) {
        console.error(error);
        showNotificationState(headerContainer, "Could not load notifications.");
    }
}

function markNotificationItemAsRead(item) {
    item.classList.remove("unread");

    const sourceRef = item.querySelector("[data-source-ref]");

    if (sourceRef) {
        sourceRef.textContent = `Triggered by ${item.dataset.sourceLabel || "Personal Assistant"}`;
    }
}

async function markNotificationAsRead(headerContainer, item) {
    const notificationId = item.dataset.notificationId;

    if (!notificationId || !item.classList.contains("unread")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/notifications/${encodeURIComponent(notificationId)}/read`,
            { method: "PUT" }
        );
        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not mark notification as read");
        }

        markNotificationItemAsRead(item);
        await loadNotifications(headerContainer);
    } catch (error) {
        console.error(error);
        const sourceRef = item.querySelector("[data-source-ref]");

        if (sourceRef) {
            sourceRef.textContent = "Could not mark this notification as read. Please try again.";
        }
    }
}

async function markAllNotificationsAsRead(headerContainer, button) {
    button.disabled = true;

    try {
        const response = await fetch("/api/notifications/read-all", {
            method: "PUT"
        });
        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            showNotificationState(headerContainer, "Please sign in to view notifications.");
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not mark notifications as read");
        }

        headerContainer
            .querySelectorAll(".notification-item.unread")
            .forEach(markNotificationItemAsRead);

        updateUnreadBadge(headerContainer, 0);
        await loadNotifications(headerContainer);
    } catch (error) {
        console.error(error);
        const unreadCount = headerContainer.querySelectorAll(".notification-item.unread").length;
        updateUnreadBadge(headerContainer, unreadCount);
    }
}

function setupNotifications(headerContainer) {
    window.refreshNotifications = () => loadNotifications(headerContainer);

    const notificationList = headerContainer.querySelector("#notificationList");
    const markAllButton = headerContainer.querySelector("#clearUnreadBtn");

    if (notificationList) {
        notificationList.addEventListener("click", (event) => {
            const item = event.target.closest("[data-notification-id].unread");

            if (item) {
                markNotificationAsRead(headerContainer, item);
            }
        });
    }

    if (markAllButton) {
        markAllButton.disabled = true;
        markAllButton.addEventListener("click", () => {
            markAllNotificationsAsRead(headerContainer, markAllButton);
        });
    }

    loadNotifications(headerContainer);
}

async function loadHeader() {
    try {
        const response = await fetch("../HTML/header.html");

        if (!response.ok) {
            throw new Error("Could not load header");
        }

        const html = await response.text();
        const headerContainer = document.getElementById("header");
        headerContainer.innerHTML = html;

        const appMain = headerContainer.querySelector(".app-main");
        const pageContent = document.getElementById("pageContent");

        if (appMain && pageContent) {
            appMain.appendChild(pageContent);
        }

        const currentRoute = window.location.pathname === "/goal"
            ? "/goals"
            : window.location.pathname;
        const activeLink = headerContainer.querySelector(`[data-route="${currentRoute}"]`);

        if (activeLink) {
            headerContainer.querySelectorAll(".nav-link").forEach((link) => {
                link.classList.remove("active");
                link.removeAttribute("aria-current");
            });
            activeLink.classList.add("active");
            activeLink.setAttribute("aria-current", "page");

            document.getElementById("headerPageTitle").textContent = activeLink.dataset.title;
            document.getElementById("headerRouteBadge").textContent = currentRoute;
        }

        setupNotifications(headerContainer);
        loadSignedInUser(headerContainer);

        return true;
    } catch (error) {
        console.error(error);
        return false;
    }
}

function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return "PA";
    }

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function loadSignedInUser(headerContainer) {
    if (!headerContainer) {
        return;
    }

    const nameEl = headerContainer.querySelector("#headerUserName");
    const avatarEl = headerContainer.querySelector("#headerUserAvatar");

    if (!nameEl || !avatarEl) {
        return;
    }

    try {
        const response = await fetch("/api/profile");
        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            nameEl.textContent = "Signed Out";
            avatarEl.textContent = "--";
            return;
        }

        if (response.ok && data.success && data.profile) {
            nameEl.textContent = data.profile.name || "User";
            avatarEl.textContent = getInitials(data.profile.name);
        }
    } catch (error) {
        console.error(error);
    }
}

window.refreshHeaderUser = () => loadSignedInUser(document.getElementById("header"));
window.headerReady = loadHeader();


