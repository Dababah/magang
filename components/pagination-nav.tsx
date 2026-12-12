import Link from "next/link";

export function PaginationNav({
  pathname,
  page,
  limit,
  total,
  query,
}: {
  pathname: string;
  page: number;
  limit: number;
  total: number;
  query: Record<string, string | undefined>;
}) {
  const pageCount = Math.max(1, Math.ceil(total / limit));
  if (total <= limit) return null;

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value);
    }
    params.set("page", String(targetPage));
    params.set("limit", String(limit));
    return `${pathname}?${params.toString()}`;
  }

  const firstItem = (page - 1) * limit + 1;
  const lastItem = Math.min(page * limit, total);

  return (
    <nav className="pagination-nav" aria-label="Navigasi halaman">
      <span>
        Menampilkan {firstItem}–{lastItem} dari {total}
      </span>
      <div>
        {page > 1 ? (
          <Link href={pageHref(page - 1)}>Sebelumnya</Link>
        ) : (
          <span aria-disabled="true">Sebelumnya</span>
        )}
        <strong>
          Halaman {page} dari {pageCount}
        </strong>
        {page < pageCount ? (
          <Link href={pageHref(page + 1)}>Berikutnya</Link>
        ) : (
          <span aria-disabled="true">Berikutnya</span>
        )}
      </div>
    </nav>
  );
}
