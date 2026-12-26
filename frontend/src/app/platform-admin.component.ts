import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from './core/api.service';
import { Organization, PlatformActivity, PlatformOverview, User } from './core/models';

@Component({
  selector: 'app-platform-admin',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule],
  template: '<div class="page-heading"><div><span class="eyebrow">PLATFORM CONTROL</span><h1>Super Admin</h1><p class="muted">Manage organizations, users and platform administrators.</p></div><button class="btn-secondary" (click)="reload()">Refresh</button></div>' +
    '<div class="stats-grid" *ngIf="overview() as o"><article class="surface stat-card"><span>Users</span><b>{{o.users}}</b></article><article class="surface stat-card"><span>Organizations</span><b>{{o.organizations}}</b></article><article class="surface stat-card"><span>Workspaces</span><b>{{o.workspaces}}</b></article><article class="surface stat-card"><span>Tasks</span><b>{{o.tasks}}</b></article></div>' +
    '<div *ngIf="error()" class="alert-error">{{error()}}</div><div *ngIf="message()" class="alert-success">{{message()}}</div>' +
    '<div class="filter-tabs"><button [class.active]="tab()===\'organizations\'" (click)="tab.set(\'organizations\');loadOrganizations()">Organizations</button><button [class.active]="tab()===\'users\'" (click)="tab.set(\'users\');loadUsers()">Users</button><button [class.active]="tab()===\'admins\'" (click)="tab.set(\'admins\')">Platform Admins</button><button [class.active]="tab()===\'activity\'" (click)="tab.set(\'activity\');loadActivity()">Audit activity</button></div>' +
    '<section class="surface account-card" *ngIf="tab()===\'admins\'"><h3>Create Platform Admin</h3><form (ngSubmit)="createAdmin()" class="account-form"><div class="form-row"><input placeholder="First name" name="fname" [(ngModel)]="newAdmin.fname" required><input placeholder="Last name" name="lname" [(ngModel)]="newAdmin.lname" required></div><div class="form-row"><input placeholder="Username" name="username" [(ngModel)]="newAdmin.username" required><input placeholder="Email" type="email" name="mail" [(ngModel)]="newAdmin.mail" required></div><input placeholder="Temporary password" type="password" name="password" [(ngModel)]="newAdmin.password" required minlength="8"><button class="btn-primary" [disabled]="busy()">Create Platform Admin</button></form></section>' +
    '<section class="surface platform-table"><h3>{{tab()===\'organizations\'?\'Organizations\':tab()===\'users\'?\'Users\':tab()===\'activity\'?\'Audit activity\':\'Platform administrator creation\'}}</h3>' +
    '<p *ngIf="loading()" class="empty-state">Loading…</p>' +
    '<ng-container *ngIf="tab()===\'organizations\'"><article class="admin-row" *ngFor="let org of organizations()"><div class="admin-user"><b>{{org.name}}</b><small>{{org.members.length}} members · {{org.createdAt | date}}</small></div><span class="role-pill">{{org.status || \'active\'}}</span><button class="text-button" (click)="toggleOrganization(org)">{{org.status===\'suspended\'?\'Reactivate\':\'Suspend\'}}</button></article><p *ngIf="!organizations().length" class="empty-state">No organizations found.</p></ng-container>' +
    '<ng-container *ngIf="tab()===\'users\'"><article class="admin-row" *ngFor="let user of users()"><div class="admin-user"><b>{{user.fname}} {{user.lname}}</b><small>{{user.mail}} · {{user.username}}</small></div><span class="role-pill">{{user.platformRole || user.role || \'user\'}}</span><span>{{user.isActive===false?\'Suspended\':\'Active\'}}</span><button class="text-button" *ngIf="user.platformRole!==\'superAdmin\'" (click)="toggleUser(user)">{{user.isActive===false?\'Reactivate\':\'Suspend\'}}</button></article><p *ngIf="!users().length" class="empty-state">No users found.</p></ng-container>' +
    '<ng-container *ngIf="tab()===\'activity\'"><article class="admin-row" *ngFor="let item of activity()"><div class="admin-user"><b>{{item.action}}</b><small>{{item.entityType || \'Platform\'}} · {{item.createdAt | date:\'medium\'}}</small></div></article><p *ngIf="!activity().length" class="empty-state">No activity found.</p></ng-container>' +
    '</section>'
})
export class PlatformAdminComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly tab = signal<'organizations'|'users'|'admins'|'activity'>('organizations');
  readonly overview = signal<PlatformOverview | null>(null);
  readonly organizations = signal<Organization[]>([]);
  readonly users = signal<User[]>([]);
  readonly activity = signal<PlatformActivity[]>([]);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  newAdmin = { fname: '', lname: '', username: '', mail: '', password: '' };

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.error.set('');
    this.api.platformOverview().subscribe({
      next: response => this.overview.set(response.data),
      error: error => this.error.set(error.error?.message || 'Could not load platform overview.')
    });
    if (this.tab() === 'organizations') this.loadOrganizations();
    else if (this.tab() === 'users') this.loadUsers();
    else if (this.tab() === 'activity') this.loadActivity();
  }

  loadOrganizations(): void {
    this.loading.set(true);
    this.api.platformOrganizations({ page: 1, limit: 100 }).subscribe({
      next: response => { this.organizations.set(response.data?.items || []); this.loading.set(false); },
      error: error => { this.error.set(error.error?.message || 'Could not load organizations.'); this.loading.set(false); }
    });
  }

  loadUsers(): void {
    this.loading.set(true);
    this.api.platformUsers({ page: 1, limit: 100 }).subscribe({
      next: response => { this.users.set(response.data?.items || []); this.loading.set(false); },
      error: error => { this.error.set(error.error?.message || 'Could not load users.'); this.loading.set(false); }
    });
  }

  loadActivity(): void {
    this.loading.set(true);
    this.api.platformActivity().subscribe({
      next: response => { this.activity.set(response.data?.items || []); this.loading.set(false); },
      error: error => { this.error.set(error.error?.message || 'Could not load activity.'); this.loading.set(false); }
    });
  }

  toggleOrganization(organization: Organization): void {
    const status = organization.status === 'suspended' ? 'active' : 'suspended';
    this.api.setOrganizationStatus(organization._id, status).subscribe({
      next: () => { this.message.set('Organization status updated.'); this.loadOrganizations(); this.reloadOverview(); },
      error: error => this.error.set(error.error?.message || 'Could not update organization.')
    });
  }

  toggleUser(user: User): void {
    this.api.setUserStatus(user._id, user.isActive === false).subscribe({
      next: () => { this.message.set('User status updated.'); this.loadUsers(); this.reloadOverview(); },
      error: error => this.error.set(error.error?.message || 'Could not update user.')
    });
  }

  createAdmin(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api.createPlatformAdmin(this.newAdmin).subscribe({
      next: () => { this.message.set('Platform Admin created.'); this.newAdmin = { fname: '', lname: '', username: '', mail: '', password: '' }; this.busy.set(false); },
      error: error => { this.error.set(error.error?.message || 'Could not create Platform Admin.'); this.busy.set(false); }
    });
  }

  private reloadOverview(): void {
    this.api.platformOverview().subscribe({ next: response => this.overview.set(response.data), error: () => undefined });
  }
}
