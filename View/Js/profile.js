const profileBanner = document.getElementById("profileBanner");
const profileLoading = document.getElementById("profileLoading");
const profileForm = document.getElementById("profileForm");
const passwordForm = document.getElementById("passwordForm");

const profileNameInput = document.getElementById("profileName");
const profileEmailInput = document.getElementById("profileEmail");
const saveProfileBtn = document.getElementById("saveProfileBtn");

const currentPasswordInput = document.getElementById("currentPassword");
const newPasswordInput = document.getElementById("newPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");
const updatePasswordBtn = document.getElementById("updatePasswordBtn");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let bannerTimer;

function showBanner(message, type = "success") {
    clearTimeout(bannerTimer);
    profileBanner.textContent = message;
    profileBanner.className = `profile-banner profile-banner-${type}`;
    profileBanner.hidden = false;

    if (type === "success") {
        bannerTimer = setTimeout(() => {
            profileBanner.hidden = true;
        }, 5000);
    }
}

function setFieldError(input, errorId, message) {
    const errorEl = document.getElementById(errorId);

    if (message) {
        input.classList.add("invalid");
        errorEl.textContent = message;
        errorEl.hidden = false;
    } else {
        input.classList.remove("invalid");
        errorEl.textContent = "";
        errorEl.hidden = true;
    }
}

function clearProfileErrors() {
    setFieldError(profileNameInput, "profileNameError", "");
    setFieldError(profileEmailInput, "profileEmailError", "");
}

function clearPasswordErrors() {
    setFieldError(currentPasswordInput, "currentPasswordError", "");
    setFieldError(newPasswordInput, "newPasswordError", "");
    setFieldError(confirmPasswordInput, "confirmPasswordError", "");
}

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
        message: "The server returned an invalid response."
    }));

    if (response.status === 401) {
        window.location.href = "/login";
        throw new Error("Please sign in to continue.");
    }

    return { response, data };
}

async function loadProfile() {
    profileLoading.hidden = false;

    try {
        const { response, data } = await apiRequest("/api/profile");

        if (!response.ok || !data.success || !data.profile) {
            throw new Error(data.message || "Could not load your profile.");
        }

        profileNameInput.value = data.profile.name || "";
        profileEmailInput.value = data.profile.email || "";
    } catch (error) {
        showBanner(error.message || "Could not load your profile.", "error");
    } finally {
        profileLoading.hidden = true;
    }
}

async function handleProfileSubmit(event) {
    event.preventDefault();
    clearProfileErrors();
    profileBanner.hidden = true;

    const name = profileNameInput.value.trim();
    const email = profileEmailInput.value.trim();
    let hasError = false;

    if (!name || name.length > 100) {
        setFieldError(profileNameInput, "profileNameError", "Full name is required (max 100 characters).");
        hasError = true;
    }

    if (!EMAIL_PATTERN.test(email)) {
        setFieldError(profileEmailInput, "profileEmailError", "Please enter a valid email address.");
        hasError = true;
    }

    if (hasError) {
        showBanner("Please fix the highlighted profile fields.", "error");
        return;
    }

    saveProfileBtn.disabled = true;

    try {
        const { response, data } = await apiRequest("/api/profile", {
            method: "PUT",
            body: JSON.stringify({ name, email })
        });

        if (!response.ok || !data.success) {
            if (data.fieldErrors) {
                if (data.fieldErrors.name) {
                    setFieldError(profileNameInput, "profileNameError", data.fieldErrors.name);
                }
                if (data.fieldErrors.email) {
                    setFieldError(profileEmailInput, "profileEmailError", data.fieldErrors.email);
                }
            }
            throw new Error(data.message || "Could not save profile changes.");
        }

        if (data.profile) {
            profileNameInput.value = data.profile.name || name;
            profileEmailInput.value = data.profile.email || email;
        }

        if (typeof window.refreshHeaderUser === "function") {
            window.refreshHeaderUser();
        }

        showBanner(data.message || "Profile updated successfully.", "success");
    } catch (error) {
        showBanner(error.message || "Could not save profile changes.", "error");
    } finally {
        saveProfileBtn.disabled = false;
    }
}

async function handlePasswordSubmit(event) {
    event.preventDefault();
    clearPasswordErrors();
    profileBanner.hidden = true;

    const currentPassword = currentPasswordInput.value;
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;
    let hasError = false;

    if (!currentPassword) {
        setFieldError(currentPasswordInput, "currentPasswordError", "Current password is required.");
        hasError = true;
    }

    if (!newPassword || newPassword.length < 8) {
        setFieldError(newPasswordInput, "newPasswordError", "New password must be at least 8 characters.");
        hasError = true;
    } else if (currentPassword && newPassword === currentPassword) {
        setFieldError(newPasswordInput, "newPasswordError", "New password must be different from your current password.");
        hasError = true;
    }

    if (confirmPassword !== newPassword) {
        setFieldError(confirmPasswordInput, "confirmPasswordError", "New password and confirmation do not match.");
        hasError = true;
    }

    if (hasError) {
        showBanner("Please fix the highlighted password fields.", "error");
        return;
    }

    updatePasswordBtn.disabled = true;

    try {
        const { response, data } = await apiRequest("/api/profile/password", {
            method: "PUT",
            body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
        });

        if (!response.ok || !data.success) {
            if (data.fieldErrors) {
                if (data.fieldErrors.currentPassword) {
                    setFieldError(currentPasswordInput, "currentPasswordError", data.fieldErrors.currentPassword);
                }
                if (data.fieldErrors.newPassword) {
                    setFieldError(newPasswordInput, "newPasswordError", data.fieldErrors.newPassword);
                }
                if (data.fieldErrors.confirmPassword) {
                    setFieldError(confirmPasswordInput, "confirmPasswordError", data.fieldErrors.confirmPassword);
                }
            }
            throw new Error(data.message || "Could not update password.");
        }

        passwordForm.reset();
        showBanner(data.message || "Password updated successfully.", "success");
    } catch (error) {
        showBanner(error.message || "Could not update password.", "error");
    } finally {
        updatePasswordBtn.disabled = false;
    }
}

profileForm.addEventListener("submit", handleProfileSubmit);
passwordForm.addEventListener("submit", handlePasswordSubmit);
loadProfile();
