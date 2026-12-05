using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Persistence.Configurations.Base;

/// <summary>Level 1: table name, primary key and key column name for every entity.</summary>
public abstract class BaseEntityConfiguration<T> : IEntityTypeConfiguration<T> where T : BaseEntity
{
    protected abstract string TableName { get; }
    protected abstract string KeyColumnName { get; }

    /// <summary>Override to add CHECK constraints (they are declared at table level).</summary>
    protected virtual void ConfigureTable(TableBuilder<T> table) { }

    public virtual void Configure(EntityTypeBuilder<T> builder)
    {
        builder.ToTable(TableName, ConfigureTable);

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id)
               .HasColumnName(KeyColumnName)
               .ValueGeneratedNever();
    }
}
