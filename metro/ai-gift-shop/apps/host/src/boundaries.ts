import React from 'react';

/**
 * Whether app boundaries are outlined. Host-only state: the Host passes it to the remote as the
 * `showBoundary` prop rather than sharing this context.
 */
export const BoundariesContext = React.createContext<{
  show: boolean;
  setShow(show: boolean): void;
}>({show: false, setShow: () => {}});

export function useBoundaries() {
  return React.useContext(BoundariesContext);
}
