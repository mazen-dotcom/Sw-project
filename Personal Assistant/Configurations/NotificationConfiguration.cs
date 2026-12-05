using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class NotificationConfiguration : UserOwnedEntityConfiguration<Notification>
{
    protected override string TableName => "Notifications";
    protected override string KeyColumnName => "NotificationId";

    protected override void ConfigureTable(TableBuilder<Notification> table)
        => table.HasCheckConstraint(
            "CK_Notifications_Type",
            "[Type] IN ('BUDGET_THRESHOLD', 'BUDGET_EXCEEDED', 'EVENT_REMINDER', 'CONFLICT_ALERT')");

    public override void Configure(EntityTypeBuilder<Notification> builder)
    {
        base.Configure(builder);

        builder.Property(n => n.Message).IsRequired().HasMaxLength(1000);

        builder.Property(n => n.Type)
               .IsRequired()
               .HasMaxLength(30)
               .HasConversion<string>();

        builder.Property(n => n.CreatedAt)
               .IsRequired()
               .HasColumnType("datetime2")
               .HasDefaultValueSql("SYSUTCDATETIME()");

        builder.Property(n => n.IsRead).IsRequired().HasDefaultValue(false);

        // Notification bell: latest alerts per user
        builder.HasIndex(n => new { n.UserId, n.CreatedAt });
    }
}
