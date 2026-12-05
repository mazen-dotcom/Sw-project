using PersonalAssistant.Domain.Common;
using PersonalAssistant.Domain.Enums;

namespace PersonalAssistant.Domain.Entities;

/// <summary>Maps to the "Tasks" table (named TaskItem to avoid clashing with System.Threading.Tasks.Task).</summary>
public class TaskItem : TitledEntity
{
    public DateTime DueDate { get; set; }
    public TaskPriority Priority { get; set; }
    public TaskItemStatus Status { get; set; } = TaskItemStatus.TODO;
}
