import { useCountUp, useInView } from '../../../hooks/useInView';

const stats = [
  { value: 24, suffix: '+', label: 'Smart expense categories', tone: 'blue' },
  { value: 3, suffix: ' sec', label: 'To log a transaction', tone: 'red' },
  { value: 12, suffix: '', label: 'Report & chart types', tone: 'blue' },
  { value: 100, suffix: '%', label: 'Your data, your control', tone: 'red' },
];

function Stat({ value, suffix, label, tone, start }: (typeof stats)[number] & { start: boolean }) {
  const n = useCountUp(value, start, 1400);
  return (
    <div className={`stat stat--${tone}`}>
      <strong>
        {Math.round(n)}
        <span>{suffix}</span>
      </strong>
      <p>{label}</p>
    </div>
  );
}

export default function Stats() {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  return (
    <section className="stats">
      <div className="container stats__inner" ref={ref}>
        {stats.map((s) => (
          <Stat key={s.label} {...s} start={inView} />
        ))}
      </div>
    </section>
  );
}
