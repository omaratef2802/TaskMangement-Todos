export interface WorkspaceWorkloadMember {
  user: { _id: string; fname: string; lname: string; username: string; image?: string };
  assignedCount: number;
  notStarted: number;
  inProgress: number;
  completed: number;
  overdue: number;
  highPriority: number;
  activeCount: number;
  completionRate: number;
}

export interface WorkspaceWorkload {
  workspace: { _id: string; name: string; key: string };
  totals: { tasks: number; assignments: number; activeAssignments: number; completedAssignments: number; overdueAssignments: number };
  members: WorkspaceWorkloadMember[];
}

export type WorkflowTrigger = 'task_created' | 'task_status_changed' | 'task_assigned';
export type WorkflowAction = 'notify_creator' | 'notify_assignees' | 'set_priority';
export type WorkflowPriority = 'low' | 'medium' | 'high';
export type WorkflowTaskStatus = 'not-started' | 'in-progress' | 'done';

export interface WorkflowRule {
  _id: string;
  organizationId: string;
  workspaceId: string;
  name: string;
  trigger: WorkflowTrigger;
  conditions: { status?: WorkflowTaskStatus | null; priority?: WorkflowPriority | null };
  action: { type: WorkflowAction; priority?: WorkflowPriority | null };
  enabled: boolean;
  createdBy?: { _id: string; fname: string; lname: string; username: string } | string;
  createdAt: string;
  updatedAt: string;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly';
export interface PlanningRecurrence {
  enabled: boolean;
  frequency: RecurrenceFrequency | null;
  interval: number;
  endsAt?: string | null;
  nextOccurrenceAt?: string | null;
}
export interface PlanningTask {
  _id: string;
  title: string;
  description: string;
  status: 'not-started' | 'in-progress' | 'done';
  priority: 'low' | 'medium' | 'high';
  category: string;
  plannedStartAt?: string | null;
  deadline?: string | null;
  estimateMinutes?: number | null;
  dependencies: string[];
  recurrence?: PlanningRecurrence;
  createdAt: string;
  updatedAt: string;
  assignedTo?: { _id: string; fname: string; lname: string; username: string }[] | string[];
}
export interface TaskTemplate {
  _id: string;
  name: string;
  title: string;
  description: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  estimateMinutes?: number | null;
  createdAt: string;
}
export interface PlanningTimeEntry {
  _id: string;
  taskId: string | { _id: string; title: string };
  userId: string;
  workspaceId: string;
  startedAt: string;
  endedAt?: string | null;
  durationSeconds: number;
  status: 'running' | 'stopped';
}
export interface WorkspacePlanning {
  workspace: { _id: string; name: string; key: string };
  canManageTemplates: boolean;
  tasks: PlanningTask[];
  templates: TaskTemplate[];
  activeTimer: PlanningTimeEntry | null;
}
export interface WorkspaceReport {
  from: string;
  to: string;
  totalSeconds: number;
  entryCount: number;
  truncated: boolean;
  byMember: { user: { _id: string; fname: string; lname: string; username: string }; totalSeconds: number }[];
  byTask: { task: { _id: string; title: string; status?: string }; totalSeconds: number }[];
}
