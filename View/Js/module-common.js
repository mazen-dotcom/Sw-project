// Shared helpers for Events & Finance pages. Exposed as window.PA to avoid global name clashes.
(function () {
    async function api(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: { "Content-Type": "application/json", ...(options.headers || {}) }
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
            const details = Array.isArray(data.errors) && data.errors.length ? data.errors.join(". ") : "";
            throw new Error(details || data.message || "The request failed");
        }

        return data;
    }

    function esc(value) {
        return String(value ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;"
        })[c]);
    }

    function money(value) {
        return new Intl.NumberFormat(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(Number(value) || 0);
    }

    function formatDate(value) {
        const [year, month, day] = String(value).split("-").map(Number);
        return new Date(year, month - 1, day).toLocaleDateString(undefined, {
            year: "numeric", month: "short", day: "numeric"
        });
    }

    function formatDateTime(value) {
        return new Date(value).toLocaleString(undefined, {
            weekday: "short", year: "numeric", month: "short", day: "numeric",
            hour: "2-digit", minute: "2-digit"
        });
    }

    function showAlert(element, message, type = "success") {
        clearTimeout(element._timer);
        element.textContent = message;
        element.className = `m-alert m-alert-${type}`;
        element.hidden = false;
        element._timer = setTimeout(() => { element.hidden = true; }, 4000);
    }

    function showError(element, message) {
        element.textContent = message;
        element.hidden = false;
    }

    function toast({ title, message, type = "info", duration = 9000 }) {
        let stack = document.getElementById("toastStack");

        if (!stack) {
            stack = document.createElement("div");
            stack.id = "toastStack";
            stack.className = "m-toast-stack";
            stack.setAttribute("aria-live", "polite");
            document.body.appendChild(stack);
        }

        const element = document.createElement("div");
        element.className = `m-toast m-toast-${type}`;
        element.innerHTML = `
            <div class="m-toast-body"><strong>${esc(title)}</strong>${esc(message)}</div>
            <button type="button" class="m-toast-close" aria-label="Dismiss">×</button>`;
        element.querySelector("button").addEventListener("click", () => element.remove());
        stack.appendChild(element);
        setTimeout(() => element.remove(), duration);
    }

    function wireDialogs(onClose) {
        document.querySelectorAll("[data-close]").forEach((button) => {
            button.addEventListener("click", () => {
                const dialog = document.getElementById(button.dataset.close);
                dialog.close();
                if (onClose) onClose(dialog);
            });
        });

        document.querySelectorAll("dialog").forEach((dialog) => {
            dialog.addEventListener("click", (event) => {
                if (event.target === dialog) {
                    dialog.close();
                    if (onClose) onClose(dialog);
                }
            });
        });
    }

    window.PA = { api, esc, money, formatDate, formatDateTime, showAlert, showError, toast, wireDialogs };
})();
