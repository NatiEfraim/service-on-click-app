export function CommentsPanel({ comments }) {
  return (
    <section className="panel">
      <header>
        <h2>הערות</h2>
        <span className="hint">{comments.length}</span>
      </header>
      <div className="body">
        {comments.length ? (
          <ul className="comments-list">
            {comments.map((comment) => (
              <li key={comment.id}>
                <div className="small muted">
                  <b className="comment-by">{comment.author}</b> {comment.when}
                </div>
                <div>{comment.text}</div>
              </li>
            ))}
          </ul>
        ) : (
          <span className="muted small">אין הערות.</span>
        )}
      </div>
    </section>
  );
}
