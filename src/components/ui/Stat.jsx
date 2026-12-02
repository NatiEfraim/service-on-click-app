import { Icon } from './Icon';

function StatBody({ icon, label, value, foot }) {
  return (
    <>
      {icon ? (
        <span className="si">
          <Icon name={icon} />
        </span>
      ) : null}
      <span className="l">{label}</span>
      <span className="v">{value}</span>
      <span className="f">{foot}</span>
    </>
  );
}

function StatHalf({ icon, color, label, value, foot, onClick, className = '' }) {
  const style = color ? { '--sc': color } : undefined;
  const body = <StatBody icon={icon} label={label} value={value} foot={foot} />;
  return onClick ? (
    <button type="button" className={`stat-half ${className}`} style={style} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`stat-half static ${className}`} style={style}>{body}</div>
  );
}

export function Stat({ icon, color, label, value, foot, bad, onClick, index = 0, side = null }) {
  if (side) {
    return (
      <div className={`stat split${bad ? ' bad' : ''}`} style={{ '--sc': color, '--i': index }}>
        <StatHalf className="main" icon={icon} label={label} value={value} foot={foot} onClick={onClick} />
        <span className="stat-divider" aria-hidden="true" />
        <StatHalf className="side" {...side} />
      </div>
    );
  }

  const body = <StatBody icon={icon} label={label} value={value} foot={foot} />;
  const style = { '--sc': color, '--i': index };
  return onClick ? (
    <button type="button" className={`stat${bad ? ' bad' : ''}`} style={style} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="stat static" style={style}>
      {body}
    </div>
  );
}

export function StatTile({ label, value, sub, tone = '' }) {
  return (
    <div className={`stat-tile${tone ? ` ${tone}` : ''}`}>
      <span className="stat-tile-label">{label}</span>
      <b>{value}</b>
      {sub ? <span className="hint">{sub}</span> : null}
    </div>
  );
}
