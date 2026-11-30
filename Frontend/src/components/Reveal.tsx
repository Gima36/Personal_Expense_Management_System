import type { ElementType, ReactNode, CSSProperties } from 'react';
import { useInView } from '../hooks/useInView';

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
}

/** Fades and lifts its children into place when scrolled into view. */
export default function Reveal({ children, as: Tag = 'div', delay = 0, className = '' }: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>(0.15);
  const style = { '--reveal-delay': `${delay}ms` } as CSSProperties;
  return (
    <Tag ref={ref} style={style} className={`reveal ${inView ? 'is-visible' : ''} ${className}`}>
      {children}
    </Tag>
  );
}
