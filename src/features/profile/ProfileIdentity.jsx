import { initials } from '@/lib/format';

/** Who the person is, on one strip. `details`: [label, value]; one without a value is left out. */
export function ProfileIdentity({ name, details, children }) {
  return (
    <header className="card profile-identity">
      <span className="avatar" aria-hidden="true">{initials(name)}</span>
      <h1>{name}</h1>
      <dl>
        {details.filter(([, value]) => value != null && value !== '').map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </header>
  );
}
