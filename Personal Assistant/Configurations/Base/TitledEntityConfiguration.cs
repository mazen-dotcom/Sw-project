using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Persistence.Configurations.Base;

/// <summary>Level 3a: Title NVARCHAR(200) NOT NULL (Appointments, Tasks, Goals, Events).</summary>
public abstract class TitledEntityConfiguration<T> : UserOwnedEntityConfiguration<T> where T : TitledEntity
{
    public override void Configure(EntityTypeBuilder<T> builder)
    {
        base.Configure(builder);

        builder.Property(e => e.Title)
               .IsRequired()
               .HasMaxLength(200);
    }
}
