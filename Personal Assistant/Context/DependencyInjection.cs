using Microsoft.EntityFrameworkCore;

namespace PersonalAssistant.Persistence;

public static class DependencyInjection
{
    /// <summary>Registers AppDbContext (scoped lifetime) against the local SQL Server LocalDB.</summary>
    public static IServiceCollection AddPersistence(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connectionString));

        return services;
    }
}
