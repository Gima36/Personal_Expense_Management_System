import CashFlowChart from './CashFlowChart';
import { monthLabel } from '../../utils/format';

interface Point {
  month: string;
  income: number;
  expense: number;
}

/** Dashboard chart: income vs expenses for the last six months. */
export default function MonthlyChart({ data }: { data: Point[] }) {
  return (
    <CashFlowChart
      ariaLabel="Income and expenses for the last six months"
      data={data.map((d) => ({
        key: d.month,
        label: monthLabel(d.month),
        longLabel: monthLabel(d.month, 'long'),
        income: d.income,
        expense: d.expense,
      }))}
    />
  );
}
