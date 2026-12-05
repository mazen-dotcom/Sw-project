using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Domain.Entities;

public class Event : TitledEntity
{
    public DateTime DateTime { get; set; }
    public bool NotificationsEnabled { get; set; }

    /// <summary>SRS "notifyBefore: Duration". Persisted as whole minutes.</summary>
    public TimeSpan NotifyBefore { get; set; }
}
