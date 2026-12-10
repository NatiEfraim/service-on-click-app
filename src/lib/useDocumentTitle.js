import { useEffect } from 'react';

// Sets the tab title from the client. Next writes route metadata titles during navigation, sometimes after this
// component's effect, so the title is written again on the next frame and once more after that frame's tasks.
export function useDocumentTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    let timer;
    const frame = requestAnimationFrame(() => {
      apply();
      timer = setTimeout(apply, 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [title]);
}
