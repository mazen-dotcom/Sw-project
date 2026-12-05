using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Domain.Entities;

public class Appointment : TitledEntity
{
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public string? Location { get; set; }
}
