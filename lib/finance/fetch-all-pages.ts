import "server-only";

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

type FetchAllPagesOptions<T> = {
  label: string;
  fetchPage: (
    from: number,
    to: number
  ) => Promise<PageResult<T>>;
  pageSize?: number;
};

export async function fetchAllPages<T>({
  label,
  fetchPage,
  pageSize = 500,
}: FetchAllPagesOptions<T>): Promise<T[]> {
  if (
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 1000
  ) {
    throw new Error("FIN-01: Invalid pagination size");
  }

  const rows: T[] = [];
  let from = 0;

  for (let page = 0; page < 10000; page++) {
    const { data, error } = await fetchPage(
      from,
      from + pageSize - 1
    );

    if (error) {
      console.error("[FIN-01 pagination error]", {
        label,
        message: error.message,
      });

      throw new Error(
        `FIN-01: Unable to load complete ${label} data`
      );
    }

    if (!Array.isArray(data) || data.length > pageSize) {
      throw new Error(
        `FIN-01: Invalid pagination response for ${label}`
      );
    }

    rows.push(...data);

    if (data.length < pageSize) {
      return rows;
    }

    from += pageSize;
  }

  throw new Error(
    `FIN-01: Pagination safety limit reached for ${label}`
  );
}