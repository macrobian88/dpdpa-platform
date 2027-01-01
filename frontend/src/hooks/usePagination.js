import { useState, useCallback } from 'react';

/**
 * Manages pagination state for list views.
 * @param {object} [options]
 * @param {number} [options.initialPage=1]
 * @param {number} [options.initialLimit=20]
 * @returns {{ page: number, limit: number, setPage: Function, setLimit: Function, offset: number, reset: Function }}
 */
export function usePagination({ initialPage = 1, initialLimit = 20 } = {}) {
  const [page, setPage] = useState(initialPage);
  const [limit, setLimit] = useState(initialLimit);

  const offset = (page - 1) * limit;

  const reset = useCallback(() => {
    setPage(initialPage);
  }, [initialPage]);

  return { page, limit, setPage, setLimit, offset, reset };
}
