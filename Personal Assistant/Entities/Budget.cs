using PersonalAssistant.Domain.Common;

namespace PersonalAssistant.Domain.Entities;

public class Budget : CategorizedEntity
{
    public decimal AllocatedAmount { get; set; }
    public string Period { get; set; } = string.Empty;

    /// <summary>Alert threshold as a percentage of AllocatedAmount (1-100). Default 80.</summary>
    public decimal Threshold { get; set; } = 80m;
}
