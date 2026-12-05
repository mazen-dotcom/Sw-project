using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Domain.Enums;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class TaskItemConfiguration : TitledEntityConfiguration<TaskItem>
{
    protected override string TableName => "Tasks";
    protected override string KeyColumnName => "TaskId";

    protected override void ConfigureTable(TableBuilder<TaskItem> table)
    {
        table.HasCheckConstraint("CK_Tasks_Status", "[Status] IN ('TODO', 'IN_PROGRESS', 'DONE')");
        table.HasCheckConstraint("CK_Tasks_Priority", "[Priority] IN ('Low', 'Medium', 'High')");
    }

    public override void Configure(EntityTypeBuilder<TaskItem> builder)
    {
        base.Configure(builder);

        builder.Property(t => t.DueDate).IsRequired().HasColumnType("datetime2");

        builder.Property(t => t.Priority)
               .IsRequired()
               .HasMaxLength(50)
               .HasConversion<string>();

        builder.Property(t => t.Status)
               .IsRequired()
               .HasMaxLength(20)
               .HasConversion<string>()
               .HasDefaultValue(TaskItemStatus.TODO);

        builder.HasIndex(t => new { t.UserId, t.Status, t.DueDate });
    }
}
