import { useEffect, useState } from "react";

import { getPageWindow } from "@/lib/pagination";

interface PageState {
  resetKey: string | number | undefined;
  page: number;
}

export function usePaginatedItems<T>(items: readonly T[], resetKey?: string | number) {
  const [state, setState] = useState<PageState>({ resetKey, page: 1 });
  const requestedPage = Object.is(state.resetKey, resetKey) ? state.page : 1;
  const window = getPageWindow(items, requestedPage);

  useEffect(() => {
    if (!Object.is(state.resetKey, resetKey) || state.page !== window.page) {
      setState({ resetKey, page: window.page });
    }
  }, [resetKey, state, window.page]);

  return {
    ...window,
    totalItems: items.length,
    setPage: (page: number) => setState({ resetKey, page }),
  };
}
