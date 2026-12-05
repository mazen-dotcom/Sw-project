using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class ExpenseConfiguration : CategorizedEntityConfiguration<Expense>
{
    protected override string TableName => "Expenses";
    protected override string KeyColumnName => "ExpenseId";

    protected override void ConfigureTable(TableBuilder<Expense> table)
        => table.HasCheckConstraint("CK_Expenses_Amount", "[Amount] > 0");

    public override void Configure(EntityTypeBuilder<Expense> builder)
    {
        base.Configure(builder);

        builder.Property(e => e.Amount).IsRequired().HasPrecision(18, 2);
        builder.Property(e => e.Date).IsRequired().HasColumnType("date");
        builder.Property(e => e.Description).IsRequired(false).HasMaxLength(500);

        builder.HasIndex(e => new { e.UserId, e.Date, e.Category });
    }
}
