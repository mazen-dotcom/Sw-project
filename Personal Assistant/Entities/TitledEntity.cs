namespace PersonalAssistant.Domain.Common;

/// <summary>Shared by Appointment, TaskItem, Goal and Event: a user-owned item with a Title.</summary>
public abstract class TitledEntity : UserOwnedEntity
{
    public string Title { get; set; } = string.Empty;
}
