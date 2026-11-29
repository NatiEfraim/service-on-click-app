import { Loading } from './Feedback';

/**
 * The bottom of a list that loads its next page as it scrolls into view (useInfiniteScroll): the sentinel the hook
 * watches, a few loading rows while the next page comes, and - once there is nothing more - the closing line given as
 * `children` (e.g. "הוצגו כל 40 הקריאות."), or nothing when `children` is empty.
 */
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
