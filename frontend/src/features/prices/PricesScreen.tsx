import { CrudPage } from '../../shared/CrudPage';
import { vehiclePricePage, wholesalePricePage } from './pages';

type Props = {
  tab: 'vehiclePrices' | 'wholesalePrices';
  compact: boolean;
};

export function PricesScreen({ tab, compact }: Props) {
  const page = tab === 'wholesalePrices' ? wholesalePricePage : vehiclePricePage;
  return <CrudPage page={page} compact={compact} />;
}
