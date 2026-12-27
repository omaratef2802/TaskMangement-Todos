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
