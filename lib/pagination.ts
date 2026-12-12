export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

function parseBoundedInteger(
  value: string | null | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  if (value === null || value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum
    ? parsed
    : null;
}

export function getPaginationValues(
  pageValue: string | null | undefined,
  limitValue: string | null | undefined,
  defaultLimit = DEFAULT_PAGE_SIZE,
) {
  const page = parseBoundedInteger(pageValue, 1, 1, 1_000_000);
  const limit = parseBoundedInteger(limitValue, defaultLimit, 1, MAX_PAGE_SIZE);
  if (page === null || limit === null) return null;

  return { page, limit, skip: (page - 1) * limit };
}
