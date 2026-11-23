let locks = 0;
let restore;

export function lockPageScroll() {
  if (locks === 0) {
    const root = document.documentElement;
    const body = document.body;
    const previous = { root: root.style.overflow, body: body.style.overflow, overscroll: body.style.overscrollBehavior };
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
    restore = () => {
      root.style.overflow = previous.root;
      body.style.overflow = previous.body;
      body.style.overscrollBehavior = previous.overscroll;
    };
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks === 0) { restore(); restore = undefined; }
  };
}
