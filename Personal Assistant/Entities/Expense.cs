using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Domain.Entities;

public class Expense : CategorizedEntity
{
    public decimal Amount { get; set; }
    public DateOnly Date { get; set; }
    public string? Description { get; set; }
}
