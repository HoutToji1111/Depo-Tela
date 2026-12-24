import { CrudPage } from '../../shared/CrudPage';
import { vehicleCustomerPage, wholesaleCustomerPage } from './pages';

type Props = {
  tab: 'vehicleCustomers' | 'wholesaleCustomers';
  compact: boolean;
};

export function CustomerScreen({ tab, compact }: Props) {
  const page = tab === 'wholesaleCustomers' ? wholesaleCustomerPage : vehicleCustomerPage;
  return <CrudPage page={page} compact={compact} />;
}
