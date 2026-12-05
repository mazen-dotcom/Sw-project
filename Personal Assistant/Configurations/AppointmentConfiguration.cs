using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class AppointmentConfiguration : TitledEntityConfiguration<Appointment>
{
    protected override string TableName => "Appointments";
    protected override string KeyColumnName => "AppointmentId";

    protected override void ConfigureTable(TableBuilder<Appointment> table)
        => table.HasCheckConstraint("CK_Appointments_EndAfterStart", "[EndTime] > [StartTime]");

    public override void Configure(EntityTypeBuilder<Appointment> builder)
    {
        base.Configure(builder);

        builder.Property(a => a.StartTime).IsRequired().HasColumnType("datetime2");
        builder.Property(a => a.EndTime).IsRequired().HasColumnType("datetime2");
        builder.Property(a => a.Location).IsRequired(false).HasMaxLength(300);

        builder.HasIndex(a => new { a.UserId, a.StartTime, a.EndTime });
    }
}
