export function PageHead({ title, sub, actions, back, center, hideTitle = false }) {
  if (hideTitle && !sub && !actions && !center && !back) return <h1 className="sr">{title}</h1>;
  return (
    <div className={`page-head${center ? ' has-center' : ''}`}>
      <div>
        {back}
        <h1 className={hideTitle ? 'sr' : undefined}>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {center ? <div className="page-head-center">{center}</div> : null}
      {actions ? <div className="actions">{actions}</div> : null}
    </div>
  );
}
