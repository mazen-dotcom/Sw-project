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

        return true;
    } catch (error) {
        console.error(error);
        return false;
    }
}

window.headerReady = loadHeader();
