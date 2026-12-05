using PersonalAssistant.Domain.Entities;

namespace PersonalAssistant.Domain.Common;

/// <summary>Base for every table that belongs to a user (all tables except Users). Data only.</summary>
public abstract class UserOwnedEntity : BaseEntity
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
}
