namespace MultiRole.Api.Domain;

public enum ProjectStatus
{
    Active,
    OnHold,
    Completed,
}

public class Project
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Name { get; set; }
    public string Description { get; set; } = "";
    public ProjectStatus Status { get; set; } = ProjectStatus.Active;
    public int Progress { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class ProjectAssignment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProjectId { get; set; }
    public Project Project { get; set; } = null!;
    public Guid EmployeeId { get; set; }
    public User Employee { get; set; } = null!;
    public string RoleOnProject { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public enum TaskStatus
{
    Todo,
    InProgress,
    Done,
}

public class ProjectTask
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ProjectId { get; set; }
    public Project Project { get; set; } = null!;
    public Guid AssigneeId { get; set; }
    public User Assignee { get; set; } = null!;
    public required string Title { get; set; }
    public TaskStatus Status { get; set; } = TaskStatus.Todo;
    public DateTime? DueDate { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class DashboardReport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string RoleScope { get; set; }
    public required string MetricKey { get; set; }
    public required string Value { get; set; }
    public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;
}
