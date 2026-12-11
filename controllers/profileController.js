const readBody = require("../utils/readBody");
const sendResponse = require("../utils/sendResponse");
const { requireUser } = require("../utils/auth");
const { isValidEmail } = require("../utils/validation");
const { hashPassword, comparePassword } = require("../utils/password");
const userModel = require("../models/userModel");

function validateProfileInput(body) {
    const input = body && typeof body === "object" ? body : {};
    const name = typeof input.name === "string" ? input.name.trim() : "";
    const email = typeof input.email === "string" ? input.email.trim() : "";
    const fieldErrors = {};

    if (!name || name.length > 100) {
        fieldErrors.name = "Full name is required and must not exceed 100 characters.";
    }

    if (!isValidEmail(email)) {
        fieldErrors.email = "Please enter a valid email address.";
    }

    return {
        isValid: Object.keys(fieldErrors).length === 0,
        fieldErrors,
        values: { name, email }
    };
}

function validatePasswordInput(body) {
    const input = body && typeof body === "object" ? body : {};
    const currentPassword = typeof input.currentPassword === "string"
        ? input.currentPassword
        : (typeof input.oldPassword === "string" ? input.oldPassword : "");
    const newPassword = typeof input.newPassword === "string" ? input.newPassword : "";
    const confirmPassword = typeof input.confirmPassword === "string" ? input.confirmPassword : "";
    const fieldErrors = {};

    if (!currentPassword) {
        fieldErrors.currentPassword = "Current password is required.";
    }

    if (!newPassword || newPassword.length < 8 || newPassword.length > 200) {
        fieldErrors.newPassword = "New password must be between 8 and 200 characters.";
    }

    if (confirmPassword !== newPassword) {
        fieldErrors.confirmPassword = "New password and confirmation do not match.";
    }

    if (currentPassword && newPassword && currentPassword === newPassword) {
        fieldErrors.newPassword = "New password must be different from your current password.";
    }

    return {
        isValid: Object.keys(fieldErrors).length === 0,
        fieldErrors,
        values: { currentPassword, newPassword }
    };
}

function createProfileController(deps = {}) {
    const repo = deps.userModel || userModel;
    const passwordUtil = deps.passwordUtil || { hashPassword, comparePassword };

    async function viewProfile(req, res) {
        const userId = requireUser(req, res, sendResponse);

        if (!userId) {
            return;
        }

        const user = await repo.findById(userId);

        if (!user) {
            return sendResponse(res, 404, {
                success: false,
                message: "Profile could not be found."
            });
        }

        return sendResponse(res, 200, {
            success: true,
            profile: {
                userId: user.userId,
                name: user.name,
                email: user.email
            }
        });
    }

    async function updateProfile(req, res) {
        const userId = requireUser(req, res, sendResponse);

        if (!userId) {
            return;
        }

        const body = await readBody(req);
        const { isValid, fieldErrors, values } = validateProfileInput(body);

        if (!isValid) {
            return sendResponse(res, 400, {
                success: false,
                message: "Please fix the highlighted profile fields.",
                fieldErrors
            });
        }

        const existingUser = await repo.findById(userId);

        if (!existingUser) {
            return sendResponse(res, 404, {
                success: false,
                message: "Profile could not be found."
            });
        }

        const emailChanged = values.email.toLowerCase() !== String(existingUser.email || "").toLowerCase();

        if (emailChanged) {
            const emailTaken = await repo.existsByEmail(values.email, userId);

            if (emailTaken) {
                return sendResponse(res, 409, {
                    success: false,
                    message: "This email address is already registered to another account.",
                    fieldErrors: {
                        email: "This email address is already registered."
                    }
                });
            }
        }

        const saved = await repo.save({
            userId,
            name: values.name,
            email: values.email
        });

        if (!saved) {
            return sendResponse(res, 500, {
                success: false,
                message: "Could not save profile changes. Your previous details were preserved."
            });
        }

        const updatedUser = await repo.findById(userId);

        return sendResponse(res, 200, {
            success: true,
            message: "Profile updated successfully.",
            profile: updatedUser || {
                userId,
                name: values.name,
                email: values.email
            }
        });
    }

    async function changePassword(req, res) {
        const userId = requireUser(req, res, sendResponse);

        if (!userId) {
            return;
        }

        const body = await readBody(req);
        const { isValid, fieldErrors, values } = validatePasswordInput(body);

        if (!isValid) {
            return sendResponse(res, 400, {
                success: false,
                message: "Please fix the highlighted password fields.",
                fieldErrors
            });
        }

        const authUser = await repo.findAuthById(userId);

        if (!authUser) {
            return sendResponse(res, 404, {
                success: false,
                message: "User account could not be found."
            });
        }

        const currentMatches = await passwordUtil.comparePassword(
            values.currentPassword,
            authUser.passwordHash
        );

        if (!currentMatches) {
            return sendResponse(res, 400, {
                success: false,
                message: "Your current password is incorrect.",
                fieldErrors: {
                    currentPassword: "Your current password is incorrect."
                }
            });
        }

        const hashedPassword = await passwordUtil.hashPassword(values.newPassword);
        const saved = await repo.save({
            userId,
            name: authUser.name,
            email: authUser.email,
            passwordHash: hashedPassword
        });

        if (!saved) {
            return sendResponse(res, 500, {
                success: false,
                message: "Could not update password. Your previous password remains active."
            });
        }

        return sendResponse(res, 200, {
            success: true,
            message: "Password updated successfully."
        });
    }

    return {
        viewProfile,
        updateProfile,
        changePassword
    };
}

const defaultController = createProfileController();

module.exports = {
    ...defaultController,
    createProfileController,
    validateProfileInput,
    validatePasswordInput
};
