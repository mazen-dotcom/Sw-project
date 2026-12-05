using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Persistence.Configurations.Base;

/// <summary>Level 3b: Category NVARCHAR(100) NOT NULL (Budgets, Expenses).</summary>
public abstract class CategorizedEntityConfiguration<T> : UserOwnedEntityConfiguration<T> where T : CategorizedEntity
{
    public override void Configure(EntityTypeBuilder<T> builder)
    {
        base.Configure(builder);

        builder.Property(e => e.Category)
               .IsRequired()
               .HasMaxLength(100);
    }
}
