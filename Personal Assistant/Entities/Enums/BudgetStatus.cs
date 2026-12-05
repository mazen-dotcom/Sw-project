namespace PersonalAssistant.Domain.Enums;

/// <summary>Computed at runtime from spending. NOT persisted.</summary>
public enum BudgetStatus
{
    BELOW_THRESHOLD,
    THRESHOLD_REACHED,
    EXCEEDED
}
