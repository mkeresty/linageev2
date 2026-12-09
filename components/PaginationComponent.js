'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export default function PaginationComponent({ nextOffset, loading }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const current = Number(params.get('offset')) || 0;
  const history = params.getAll('previous').map(Number).filter(value => Number.isInteger(value) && value >= 0 && value < current);

  function go(offset, previous) {
    const query = new URLSearchParams(params.toString());
    query.delete('previous');
    previous.forEach(cursor => query.append('previous', cursor.toString()));
    if (offset) query.set('offset', offset.toString());
    else query.delete('offset');
    router.push(pathname + (query.size ? '?' + query.toString() : ''));
  }

  return (
    <nav aria-label="Results pagination" className="flex gap-2">
      <button className="rounded border px-2 disabled:opacity-50" disabled={loading || !current}
        onClick={() => go(history.at(-1) ?? 0, history.slice(0, -1))}>Previous</button>
      <button className="rounded border px-2 disabled:opacity-50" disabled={loading || !(nextOffset > current)}
        onClick={() => go(nextOffset, [...history, current])}>Next</button>
    </nav>
  );
}
