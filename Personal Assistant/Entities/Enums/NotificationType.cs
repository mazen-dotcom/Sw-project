namespace PersonalAssistant.Domain.Enums;

/// <summary>Stored as text and restricted by a CHECK constraint.</summary>
public enum NotificationType
{
    BUDGET_THRESHOLD,
    BUDGET_EXCEEDED,
    EVENT_REMINDER,
    CONFLICT_ALERT
}
