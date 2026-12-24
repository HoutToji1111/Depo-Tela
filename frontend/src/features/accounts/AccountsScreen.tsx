import { CrudPage } from '../../shared/CrudPage';
import { useAuth } from '../auth/AuthContext';
import { accountsPage } from './pages';

export function AccountsScreen({ compact }: { compact: boolean }) {
  const { user } = useAuth();
  return (
    <CrudPage
      page={accountsPage}
      compact={compact}
      canWrite={user?.role === 'admin'}
      currentUserId={user?.id}
      skipOptions
    />
  );
}
