namespace PersonalAssistant.Domain.Common;

/// <summary>
/// Root of every entity. Provides the Guid primary key.
/// Each table maps it to its own column name (UserId, TaskId, ...) in its configuration.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; set; } = Guid.NewGuid();
}
