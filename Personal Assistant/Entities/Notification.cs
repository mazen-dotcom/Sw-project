using PersonalAssistant.Domain.Common;
using PersonalAssistant.Domain.Enums;

namespace PersonalAssistant.Domain.Entities;

public class Notification : UserOwnedEntity
{
    public string Message { get; set; } = string.Empty;
    public NotificationType Type { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>ADDED (not in your schema): the SRS notification bell shows "unread" alerts.</summary>
    public bool IsRead { get; set; }
}
