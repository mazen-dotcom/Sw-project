using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class EventConfiguration : TitledEntityConfiguration<Event>
{
    protected override string TableName => "Events";
    protected override string KeyColumnName => "EventId";

    protected override void ConfigureTable(TableBuilder<Event> table)
        => table.HasCheckConstraint("CK_Events_NotifyBefore", "[NotifyBeforeMinutes] >= 0");

    public override void Configure(EntityTypeBuilder<Event> builder)
    {
        base.Configure(builder);

        builder.Property(e => e.DateTime).IsRequired().HasColumnType("datetime2");
        builder.Property(e => e.NotificationsEnabled).IsRequired().HasDefaultValue(false);

        // TimeSpan (SRS Duration) <-> whole minutes in the database
        builder.Property(e => e.NotifyBefore)
               .HasColumnName("NotifyBeforeMinutes")
               .HasColumnType("int")
               .HasConversion(
                   v => (int)v.TotalMinutes,
                   v => TimeSpan.FromMinutes(v))
               .IsRequired();

        builder.HasIndex(e => new { e.UserId, e.DateTime });
    }
}
