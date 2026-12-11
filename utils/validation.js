const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidUuid(value) {
    return typeof value === "string" && UUID_PATTERN.test(value);
}

function isValidEmail(value) {
    return typeof value === "string" && value.length <= 256 && EMAIL_PATTERN.test(value);
}

function toNumber(value) {
    if (typeof value !== "number" && typeof value !== "string") {
        return Number.NaN;
    }

    if (typeof value === "string" && value.trim() === "") {
        return Number.NaN;
    }

    return Number(value);
}

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

module.exports = {
    UUID_PATTERN,
    isValidUuid,
    isValidEmail,
    toNumber,
    isValidDate
};
