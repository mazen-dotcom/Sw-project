namespace PersonalAssistant.Domain.Enums;

/// <summary>
/// Stored as text: 'TODO', 'IN_PROGRESS', 'DONE' (matches the CHECK constraint).
/// Named TaskItemStatus to avoid clashing with System.Threading.Tasks.TaskStatus.
/// </summary>
public enum TaskItemStatus
{
    TODO,
    IN_PROGRESS,
    DONE
}
