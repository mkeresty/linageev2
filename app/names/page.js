'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import Skeleton from '@/components/Skeleton';
import Grid from '@/components/Grid';
import PaginationComponent from '@/components/PaginationComponent';
import SearchV2 from '@/components/forms/SearchV2';
import { callAPI } from '@/utils/utils';
import { getBytes, hydrateNames } from '@/utils/nameUtils';

export default function Names() {
  const params = useSearchParams();
  const search = params.get('search')?.trim();
  const offset = params.get('offset') || 0;
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!search) {
      setState({});
      return;
    }
    const request = new AbortController();
    setState({ loading: true });
    callAPI('graph', { field: 'domainUtf8', value: search, offset, bytes: getBytes(search) }, request.signal)
      .then(({ results, nextOffset }) => {
        if (!request.signal.aborted) setState({ items: hydrateNames(results), nextOffset });
      })
      .catch(error => { if (!request.signal.aborted) setState({ error }); });
    return () => request.abort();
  }, [search, offset, attempt]);

  return (
    <div className="mx-4 mt-16 min-h-[70vh] py-5 sm:mx-10">
      <BreadCrumbComponent paths={[{ name: 'Names', link: '/names' }]} />
      <div className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="w-full max-w-sm"><SearchV2 initialValue={search} key={search || ''} /></div>
        {search && <PaginationComponent nextOffset={state.nextOffset} loading={state.loading} />}
      </div>
      {!search && <p className="text-sm text-gray-600 dark:text-gray-300">Search for a name or wallet address.</p>}
      {state.loading && <Skeleton label="Searching names" className="mt-4 h-56 w-full" />}
      {state.error && (
        <div role="alert">
          <p>{state.error.message}</p>
          <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
        </div>
      )}
      {state.items?.length === 0 && <p>No names found.</p>}
      {!!state.items?.length && <Grid items={state.items} mode="names" />}
    </div>
  );
}
