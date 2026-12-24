const MARK = { here: '★', also: '★', done: '✓', todo: '' };
const TAG = { here: 'אתה כאן', also: 'גם כאן, בחלק מהתחומים' };

/** Where the person stands in the approval chain: `ladders` as laddersOf() gives them, one per system they hold a role in. */
export function RoleLadder({ ladders }) {
  return ladders.map(({ id, label, steps }) => {
    const title = `המקום שלך בשרשרת האישור${ladders.length > 1 ? `: ${label}` : ''}`;
    return (
      <section key={id} className="profile-ladder" aria-label={title}>
        <h3>{title}</h3>
        <ol>
          {steps.map(({ name, state }) => (
            <li key={name} className={`profile-step is-${state}`} aria-current={state === 'here' ? 'step' : undefined}>
              <span className="profile-step-dot" aria-hidden="true">{MARK[state]}</span>
              <span className="profile-step-name">{name}</span>
              <span className="profile-step-tag">{TAG[state]}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  });
}
