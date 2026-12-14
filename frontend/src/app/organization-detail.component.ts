import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from './core/api.service';
import { Organization, Workspace } from './core/models';
import { UserAvatarComponent } from './core/user-avatar.component';

@Component({
  standalone: true,
  selector: 'app-organization-detail',
  imports: [CommonModule, RouterLink, UserAvatarComponent],
  template: `
    <div class="org-detail">
      <a class="back-link" routerLink="/app/organizations">
        <i class="bi bi-arrow-left"></i> All organizations
      </a>

      @if (error()) {
        <div class="alert-error">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="surface empty-state">Loading organization…</div>
      } @else {
        @if (organization(); as org) {
          <header class="org-header surface">
            <span class="org-icon"><i class="bi bi-building"></i></span>
            <div class="org-copy">
              <span class="eyebrow">ORGANIZATION</span>
              <h1>{{ org.name }}</h1>
              <p class="muted">{{ org.description || 'Manage your team workspaces and tasks.' }}</p>
            </div>
            <span class="member-count">
              <i class="bi bi-people"></i> {{ org.members.length }} members
            </span>
          </header>

          <section class="surface members-panel">
            <div class="section-heading">
              <div>
                <h2>Members</h2>
                <p class="muted">People who can access this organization and its workspaces.</p>
              </div>
            </div>

            <div class="invite-row">
              <input
                type="email"
                [value]="email()"
                (input)="email.set($any($event.target).value)"
                placeholder="Add an existing user's email"
              >
              <button class="btn-secondary" [disabled]="saving()" (click)="addMember()">
                Add member
              </button>
            </div>

            <div class="member-list">
              @for (member of org.members; track member.userId) {
                <div class="member">
                  <app-user-avatar [user]="memberUser(member.userId)" size="32px"></app-user-avatar>
                  <span>
                    <b>{{ label(member.userId) }}</b>
                    <small>{{ emailLabel(member.userId) }}</small>
                  </span>
                  <em>{{ member.role }}</em>
                </div>
              }
            </div>
          </section>

          <section class="workspace-section">
            <div class="section-heading">
              <div>
                <span class="eyebrow">ORGANIZATION WORKSPACE</span>
                <h2>Workspaces</h2>
                <p class="muted">Each workspace contains its own tasks and team activity.</p>
              </div>
              <span class="count">{{ workspaces().length }}</span>
            </div>

            <div class="surface create-workspace">
              <input
                [value]="workspaceName()"
                (input)="workspaceName.set($any($event.target).value)"
                placeholder="Workspace name"
              >
              <input
                class="key-input"
                [value]="workspaceKey()"
                (input)="workspaceKey.set($any($event.target).value.toUpperCase())"
                placeholder="KEY"
              >
              <button class="btn-primary" [disabled]="saving()" (click)="createWorkspace()">
                Create workspace
              </button>
            </div>

            @if (workspaces().length === 0) {
              <div class="surface empty-state">
                <i class="bi bi-grid-1x2"></i>
                <h3>No workspaces yet</h3>
                <p>Create the first workspace for this organization.</p>
              </div>
            } @else {
              <div class="workspace-grid">
                @for (ws of workspaces(); track ws._id) {
                  <a
                    class="surface workspace-card"
                    [routerLink]="['/app/organizations', org._id, 'workspaces', ws._id]"
                  >
                    <span class="workspace-icon"><i class="bi bi-grid-1x2"></i></span>
                    <span class="workspace-copy">
                      <b>{{ ws.name }}</b>
                      <small>{{ ws.key }} · Workspace</small>
                    </span>
                    <i class="bi bi-arrow-up-right"></i>
                  </a>
                }
              </div>
            }
          </section>
        }
      }
    </div>
  `,
  styles: [`
    .org-detail{max-width:1180px;margin:0 auto}
    .back-link{display:inline-flex;gap:8px;align-items:center;color:var(--muted);font-size:13px;text-decoration:none;margin-bottom:17px}
    .org-header{display:flex;align-items:center;gap:15px;padding:22px;margin-bottom:18px}
    .org-icon,.workspace-icon{width:46px;height:46px;display:grid;place-items:center;border-radius:12px;background:rgba(112,82,220,.12);color:#7455d9;font-size:20px}
    .org-copy{flex:1}.org-copy h1{font-size:25px;font-weight:750;margin:4px 0}
    .org-copy p{font-size:13px;margin:0}.member-count{font-size:12px;color:var(--muted);white-space:nowrap}
    .surface{background:var(--surface,#fff);border:1px solid var(--border,#e8e8ef);border-radius:15px;padding:19px;box-shadow:0 4px 18px rgba(30,25,70,.035)}
    .members-panel{margin-bottom:22px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
    .section-heading h2{font-size:18px;font-weight:750;margin:3px 0}.section-heading p{font-size:12px;margin:4px 0 0}
    .invite-row,.create-workspace{display:flex;gap:9px}
    .org-detail input{min-width:0;flex:1;border:1px solid var(--border);border-radius:9px;padding:10px 12px;background:var(--input-bg);color:inherit;font-size:13px}
    .member-list{margin-top:13px}.member{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--border)}
    .member>span:nth-child(2){display:grid;gap:3px;flex:1}.member b{font-size:13px}
    .member small{font-size:11px;color:var(--muted)}.member em{font-size:10px;color:#7455d9;background:rgba(112,82,220,.1);padding:4px 8px;border-radius:20px;font-style:normal;text-transform:capitalize}
    .workspace-section{margin-top:22px}.workspace-section .section-heading{margin-bottom:13px}
    .count{font-size:12px;color:var(--muted)}.create-workspace{margin-bottom:14px}.key-input{max-width:100px}
    .workspace-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:13px}
    .workspace-card{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none;transition:transform .18s,border-color .18s}
    .workspace-card:hover{transform:translateY(-2px);border-color:#8065df}
    .workspace-copy{display:grid;gap:5px;flex:1}.workspace-copy b{font-size:14px}
    .workspace-copy small{font-size:11px;color:var(--muted)}.workspace-card>i{color:#8065df}
    .empty-state{text-align:center;padding:35px 20px}.empty-state>i{font-size:30px;color:#8065df}
    .empty-state h3{font-size:17px;margin:10px 0 4px}.empty-state p{font-size:12px;color:var(--muted)}
    @media(max-width:650px){.org-header{align-items:flex-start;flex-wrap:wrap}.member-count{width:100%}.invite-row,.create-workspace{flex-direction:column}.key-input{max-width:none}}
  `]
})
export class OrganizationDetailComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly organization = signal<Organization | null>(null);
  readonly workspaces = signal<Workspace[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly email = signal('');
  readonly workspaceName = signal('');
  readonly workspaceKey = signal('');

  private organizationId = '';

  ngOnInit(): void {
    this.organizationId = this.route.snapshot.paramMap.get('organizationId') || '';
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.organization(this.organizationId).subscribe({
      next: response => {
        this.organization.set(response.data);
        this.api.workspaces(this.organizationId).subscribe({
          next: result => {
            this.workspaces.set(result.data || []);
            this.loading.set(false);
          },
          error: error => {
            this.error.set(error.error?.message || 'Could not load workspaces.');
            this.loading.set(false);
          }
        });
      },
      error: error => {
        this.error.set(error.error?.message || 'Could not load organization.');
        this.loading.set(false);
      }
    });
  }

  addMember(): void {
    const email = this.email().trim();
    if (!email) return;

    this.saving.set(true);
    this.api.addOrganizationMember(this.organizationId, email).subscribe({
      next: response => {
        this.organization.set(response.data);
        this.email.set('');
        this.saving.set(false);
      },
      error: error => {
        this.error.set(error.error?.message || 'Could not add member.');
        this.saving.set(false);
      }
    });
  }

  createWorkspace(): void {
    const name = this.workspaceName().trim();
    if (name.length < 2) return;

    this.saving.set(true);
    this.api.createWorkspace(this.organizationId, {
      name,
      key: this.workspaceKey().trim() || undefined
    }).subscribe({
      next: () => {
        this.workspaceName.set('');
        this.workspaceKey.set('');
        this.saving.set(false);
        this.load();
      },
      error: error => {
        this.error.set(error.error?.message || 'Could not create workspace.');
        this.saving.set(false);
      }
    });
  }

  label(value: unknown): string {
    const user = value as any;
    return user && typeof user === 'object'
      ? [user.fname, user.lname].filter(Boolean).join(' ')
      : 'Organization member';
  }

  emailLabel(value: unknown): string {
    const user = value as any;
    return user && typeof user === 'object' ? user.mail || '' : '';
  }

  memberUser(value: unknown): any {
    return value && typeof value === 'object' ? value : null;
  }
}
