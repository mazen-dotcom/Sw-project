using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class BudgetConfiguration : CategorizedEntityConfiguration<Budget>
{
    protected override string TableName => "Budgets";
    protected override string KeyColumnName => "BudgetId";

    protected override void ConfigureTable(TableBuilder<Budget> table)
    {
        table.HasCheckConstraint("CK_Budgets_AllocatedAmount", "[AllocatedAmount] > 0");
        table.HasCheckConstraint("CK_Budgets_Threshold", "[Threshold] > 0 AND [Threshold] <= 100");
    }

    public override void Configure(EntityTypeBuilder<Budget> builder)
    {
        base.Configure(builder);

        builder.Property(b => b.AllocatedAmount).IsRequired().HasPrecision(18, 2);
        builder.Property(b => b.Period).IsRequired().HasMaxLength(50);
        builder.Property(b => b.Threshold).IsRequired().HasPrecision(5, 2).HasDefaultValue(80m);

        // One budget per user / period / category
        builder.HasIndex(b => new { b.UserId, b.Period, b.Category }).IsUnique();
    }
}
