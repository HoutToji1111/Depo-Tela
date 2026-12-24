import { CrudPage } from '../../shared/CrudPage';
import { fuelTypesPage } from './pages';

export function FuelTypesScreen({ compact }: { compact: boolean }) {
  return <CrudPage page={fuelTypesPage} compact={compact} itemLabel="Fuel type" />;
}
