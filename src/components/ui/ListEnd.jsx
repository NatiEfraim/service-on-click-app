import { Loading } from './Feedback';

export function ListEnd({ sentinel, loadingMore, hasMore, children = null }) {
  return (
    <>
      <div ref={sentinel} />
      {loadingMore ? (
        <div className="card-body">
          <Loading rows={2} />
        </div>
      ) : !hasMore && children ? (
        <div className="pager">
          <span>{children}</span>
        </div>
      ) : null}
    </>
  );
}
