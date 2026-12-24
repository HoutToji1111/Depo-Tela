import { CrudPage } from '../../shared/CrudPage';
import { vehicleSalesPage } from './pages';

export function VehicleScreen({ compact }: { compact: boolean }) {
  return <CrudPage page={vehicleSalesPage} compact={compact} />;
}
