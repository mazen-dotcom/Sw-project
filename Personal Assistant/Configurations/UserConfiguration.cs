using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PersonalAssistant.Domain.Entities;
using PersonalAssistant.Persistence.Configurations.Base;

namespace PersonalAssistant.Persistence.Configurations;

public class UserConfiguration : BaseEntityConfiguration<User>
{
    protected override string TableName => "Users";
    protected override string KeyColumnName => "UserId";

    public override void Configure(EntityTypeBuilder<User> builder)
    {
        base.Configure(builder);

        builder.Property(u => u.Name).IsRequired().HasMaxLength(100);
        builder.Property(u => u.Email).IsRequired().HasMaxLength(256);
        builder.Property(u => u.PasswordHash).IsRequired().HasMaxLength(500);

        builder.HasIndex(u => u.Email).IsUnique();

        // ---- All one-to-many relationships (User 1 --- * child). Deleting a user removes their data. ----
        builder.HasMany(u => u.Appointments).WithOne(a => a.User)
               .HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Tasks).WithOne(t => t.User)
               .HasForeignKey(t => t.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Goals).WithOne(g => g.User)
               .HasForeignKey(g => g.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Events).WithOne(e => e.User)
               .HasForeignKey(e => e.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Budgets).WithOne(b => b.User)
               .HasForeignKey(b => b.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Expenses).WithOne(e => e.User)
               .HasForeignKey(e => e.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(u => u.Notifications).WithOne(n => n.User)
               .HasForeignKey(n => n.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
