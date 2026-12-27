import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

/** Where to go after signing in: the page that asked for an account, or the overview. */
export interface ReturnState {
  from?: string;
}

/** The sign-in pages. As soon as somebody is signed in, they lead back to where the user came from. */
export function GuestOnly() {
  const { status } = useAuth();
  const { state } = useLocation();
  if (status === 'signedIn') {
    return <Navigate to={(state as ReturnState | null)?.from ?? '/'} replace />;
  }
  return <Outlet />;
}
