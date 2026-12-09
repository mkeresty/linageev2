'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import Skeleton from '@/components/Skeleton';
import Grid from '@/components/Grid';
import AnimatedTabs from '@/components/AnimatedTabs';
import PaginationComponent from '@/components/PaginationComponent';
import CopyClipboard from '@/components/CopyClipboard';
import { callAPI } from '@/utils/utils';
import { hydrateNames } from '@/utils/nameUtils';
import { useLnrProfile } from '@/utils/hooks/useLnr';

export default function Profile({ params }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const offset = search.get('offset') || 0;
  const mode = search.get('mode') === 'nfts' ? 'nfts' : 'names';
  const profile = useLnrProfile(params.id);
  const address = profile.address;
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const requestRef = useRef(null);

  useEffect(() => {
    if (!address) {
      setState({});
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setState({ loading: true });
    const body = { field: 'owner', value: address };
    const request = mode === 'names'
      ? callAPI('graph', { ...body, offset }, controller.signal)
      : callAPI('nfts', body, controller.signal);
    request.then(({ results, nextOffset }) => {
      if (controller.signal.aborted) return;
      setState(mode === 'names'
        ? { items: hydrateNames(results), nextOffset }
        : { items: results.nfts, nextPage: results.nextPage });
    }).catch(error => { if (!controller.signal.aborted) setState({ error }); });
    return () => controller.abort();
  }, [address, mode, offset, attempt]);

  async function loadMore() {
    const controller = requestRef.current;
    if (!state.nextPage || state.loadingMore || !controller || controller.signal.aborted) return;
    setState(previous => ({ ...previous, loadingMore: true, moreError: null }));
    try {
      const { results } = await callAPI('nfts', { field: 'owner', value: address, cursor: state.nextPage }, controller.signal);
      if (controller.signal.aborted) return;
      setState(previous => ({
        items: [...previous.items, ...results.nfts],
        nextPage: results.nextPage === previous.nextPage ? null : results.nextPage,
      }));
    } catch (error) {
      if (!controller.signal.aborted) setState(previous => ({ ...previous, loadingMore: false, moreError: error }));
    }
  }

  return (
    <div className="mx-4 mt-16 min-h-[70vh] py-5 sm:mx-10">
      <BreadCrumbComponent paths={[{ name: 'Profile', link: pathname }]} />
      <div className="flex flex-wrap items-end justify-between gap-3 py-3">
        <div>
          <h1 className="text-2xl font-bold">{profile.name || 'Profile'}</h1>
          <CopyClipboard forWhat="wallet address" text={address} />
        </div>
        {address && mode === 'names' && <PaginationComponent nextOffset={state.nextOffset} loading={state.loading} />}
      </div>
      {address && <AnimatedTabs selected={mode} onSelectionChange={value => router.push(pathname + '?mode=' + value)} />}
      {(profile.loading || state.loading) && <Skeleton label="Loading profile" className="mt-4 h-56 w-full" />}
      {profile.error && <p role="alert">{profile.error.message || 'Could not resolve this profile.'}</p>}
      {state.error && (
        <div role="alert">
          <p>{state.error.message}</p>
          <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
        </div>
      )}
      {state.items?.length === 0 && <p>{mode === 'nfts' ? 'No NFTs found.' : 'No names found.'}</p>}
      {!!state.items?.length && <Grid items={state.items} mode={mode} />}
      {state.loadingMore && <Skeleton label="Loading more NFTs" className="mt-3 h-16 w-full" />}
      {state.moreError && <p role="alert">{state.moreError.message}</p>}
      {mode === 'nfts' && state.nextPage && (
        <button className="rounded border px-3 py-2" disabled={state.loadingMore} onClick={loadMore}>
          Load more NFTs
        </button>
      )}
    </div>
  );
}
