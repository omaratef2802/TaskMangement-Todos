import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';

interface TokenPayload {
  role?: string;
  platformRole?: string;
}

function tokenPayload(): TokenPayload | null {
  const token = sessionStorage.getItem('todos_access_token');
  if (!token) return null;

  try {
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) return null;

    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return JSON.parse(atob(padded)) as TokenPayload;
  } catch {
    return null;
  }
}

export const authGuard: CanActivateFn = () => {
  return tokenPayload()
    ? true
    : inject(Router).createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  return tokenPayload()
    ? inject(Router).createUrlTree(['/app'])
    : true;
};

export const adminGuard: CanActivateFn = () => {
  const payload = tokenPayload();
  if (!payload) return inject(Router).createUrlTree(['/login']);

  const isPlatformAdmin =
    payload['role'] === 'Admin' ||
    payload['platformRole'] === 'superAdmin' ||
    payload['platformRole'] === 'platformAdmin';

  return isPlatformAdmin
    ? true
    : inject(Router).createUrlTree(['/app']);
};

export const superAdminGuard: CanActivateFn = () => {
  const payload = tokenPayload();
  return payload?.['platformRole'] === 'superAdmin'
    ? true
    : inject(Router).createUrlTree(['/app']);
};
