import { Notice } from './Feedback';
import { Fold } from './Fold';

export function Card({ title, hint, tools, spaced, className = '', children, ...rest }) {
  return (
    <section className={['card', spaced ? 'mt' : '', className].filter(Boolean).join(' ')} {...rest}>
      {title !== undefined || hint !== undefined || tools !== undefined ? (
        <div className="card-head">
          {title !== undefined ? <h2>{title}</h2> : null}
          {hint !== undefined ? <span className="hint">{hint}</span> : null}
          {tools !== undefined ? <span className="tools">{tools}</span> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function CardBody({ className = '', ...rest }) {
  return <div className={['card-body', className].filter(Boolean).join(' ')} {...rest} />;
}

// A card-wide notice that folds open while there is text and folds closed (keeping its last text) when it clears.
export function CardNotice({ children, tone = 'bad' }) {
  return (
    <Fold show={Boolean(children)}>
      <CardBody>
        <Notice tone={tone}>{children}</Notice>
      </CardBody>
    </Fold>
  );
}
