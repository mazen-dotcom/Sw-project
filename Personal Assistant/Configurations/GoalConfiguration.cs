using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class GoalConfiguration : TitledEntityConfiguration<Goal>
{
    protected override string TableName => "Goals";
    protected override string KeyColumnName => "GoalId";

    protected override void ConfigureTable(TableBuilder<Goal> table)
    {
        table.HasCheckConstraint("CK_Goals_TargetValue", "[TargetValue] > 0");
        table.HasCheckConstraint("CK_Goals_ProgressValue", "[ProgressValue] >= 0");
    }

    public override void Configure(EntityTypeBuilder<Goal> builder)
    {
        base.Configure(builder);

        builder.Property(g => g.TargetValue).IsRequired().HasPrecision(18, 2);
        builder.Property(g => g.ProgressValue).IsRequired().HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(g => g.Deadline).IsRequired().HasColumnType("date");

        builder.HasIndex(g => new { g.UserId, g.Deadline });
    }
}
