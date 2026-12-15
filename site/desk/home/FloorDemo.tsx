"use client";

import { useEffect, useRef } from "react";

// The live floor on the homepage: the real engine with made-up people.
// three.js loads only in the browser, after the page has painted.
export function FloorDemo() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stop: (() => void) | null = null;
    let gone = false;
    import("@/desk/floor/demo").then(({ mountDemo }) => {
      if (!gone && ref.current) stop = mountDemo(ref.current);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return (
    <div className="dq-home-floor" ref={ref}>
      <div className="live"><i />Live demo</div>
    </div>
  );
}
