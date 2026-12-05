using Microsoft.EntityFrameworkCore;
using PersonalAssistant.Persistence;

var builder = WebApplication.CreateBuilder(args);

// Registers AppDbContext (scoped) through dependency injection.
builder.Services.AddPersistence(builder.Configuration);

var app = builder.Build();

// Applies pending migrations automatically in Development (creates the LocalDB database).
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
}

app.MapGet("/", () => "Personal Assistant API is running.");

app.Run();
