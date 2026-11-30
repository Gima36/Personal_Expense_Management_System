import type { User } from '../api/client';

interface Props {
  user: Pick<User, 'firstName' | 'lastName' | 'avatar'>;
  size?: number;
  className?: string;
}

export default function Avatar({ user, size = 40, className = '' }: Props) {
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-label={`${user.firstName} ${user.lastName}`}
    >
      {user.avatar ? <img src={user.avatar} alt="" /> : initials}
    </span>
  );
}
