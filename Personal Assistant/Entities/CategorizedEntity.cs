namespace PersonalAssistant.Domain.Common;

/// <summary>Shared by Budget and Expense: a user-owned item with a Category.</summary>
public abstract class CategorizedEntity : UserOwnedEntity
{
    public string Category { get; set; } = string.Empty;
}
