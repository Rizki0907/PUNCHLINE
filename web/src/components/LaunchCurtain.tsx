"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BrandLogo } from "./BrandLogo";

export function LaunchCurtain() {
  const pathname = usePathname();
  const [showCurtain, setShowCurtain] = useState(true);
  const [routeKey, setRouteKey] = useState(0);
  const prevPath = useRef(pathname);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowCurtain(false), 780);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCurtain(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (prevPath.current !== pathname) {
      prevPath.current = pathname;
      setRouteKey((k) => k + 1);
    }
  }, [pathname]);

  return (
    <>
      {routeKey > 0 ? <div key={routeKey} className="route-bar" aria-hidden="true" /> : null}
      {showCurtain ? (
        <div
          className="launch-curtain"
          onClick={() => setShowCurtain(false)}
          role="presentation"
          aria-hidden="true"
        >
          <div className="launch-curtain-inner">
            <BrandLogo size="hero" />
            <div className="launch-bar-track">
              <div className="launch-bar-fill" />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
