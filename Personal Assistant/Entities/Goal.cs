using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Domain.Entities;

public class Goal : TitledEntity
{
    public decimal TargetValue { get; set; }
    public decimal ProgressValue { get; set; }
    public DateOnly Deadline { get; set; }
}
