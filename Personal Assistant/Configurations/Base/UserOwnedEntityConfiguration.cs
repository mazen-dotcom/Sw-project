using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Persistence.Configurations.Base;

/// <summary>
/// Level 2: UserId column (NOT NULL). The FK relationship to Users (with cascade delete)
/// is declared once in UserConfiguration; EF also creates the FK index by convention.
/// </summary>
public abstract class UserOwnedEntityConfiguration<T> : BaseEntityConfiguration<T> where T : UserOwnedEntity
{
    public override void Configure(EntityTypeBuilder<T> builder)
    {
        base.Configure(builder);

        builder.Property(e => e.UserId)
               .IsRequired();
    }
}
