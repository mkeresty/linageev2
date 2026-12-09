'use client';

import { useState } from 'react';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import LnrSvg from '@/components/LnrSvg';
import { useWeb3 } from '@/context/ethersProvider';
import { checkValid, getBytes, getOwner, registrar } from '@/utils/nameUtils';
import { useTransaction } from '@/utils/hooks/useTransaction';

export default function Reserve() {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('');
  const [checking, setChecking] = useState(false);
  const { provider, signer } = useWeb3();
  const { open } = useWeb3Modal();
  const { busy, send } = useTransaction();
  const label = input.trim().replace(/\.og$/i, '');
  const bytes = label ? getBytes(label) : undefined;
  const valid = !!bytes && checkValid(label + '.og');

  async function check(event) {
    event.preventDefault();
    if (!valid || checking || busy) return;
    setChecking(true);
    setStatus('');
    try {
      setStatus(await getOwner(provider, bytes) ? 'Name is taken.' : 'Name is available.');
    } catch {
      setStatus('Could not check availability. Try again.');
    } finally {
      setChecking(false);
    }
  }

  function reserve() {
    send(async () => {
      if (await getOwner(provider, bytes)) {
        setStatus('Name is taken.');
        throw new Error('Name is taken.');
      }
      return registrar(signer).linageeContract.reserve(bytes);
    }, () => setStatus(label + '.og registered.'));
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] mt-20 p-6">
      <BreadCrumbComponent paths={[{ name: 'Reserve', link: '/reserve' }]} />
      <section className="p-5 bg-white dark:bg-gray-900 rounded-md w-full max-w-sm">
        <h1 className="text-xl font-semibold mb-4">Reserve a name</h1>
        <LnrSvg item={{ normalized: valid, domainUtf8: label || 'Name' }} classVars="w-full" />
        <form onSubmit={check} className="flex flex-col gap-3 mt-4">
          <label htmlFor="reserve-name">Name</label>
          <input id="reserve-name" value={input} disabled={busy || checking}
            className="p-3 rounded border dark:bg-gray-700"
            onChange={event => { setInput(event.target.value); setStatus(''); }} />
          {input && !valid && <p role="alert">Enter a normalized .og name of up to 32 UTF-8 bytes.</p>}
          <button className="p-2 rounded border disabled:opacity-50" disabled={!valid || busy || checking} type="submit">
            {checking ? 'Checking…' : 'Check availability'}
          </button>
          {status && <p role="status">{status}</p>}
          {status === 'Name is available.' && (signer
            ? <button type="button" disabled={busy} className="p-2 rounded border" onClick={reserve}>
                {busy ? 'Registration pending…' : 'Register'}
              </button>
            : <button type="button" className="p-2 rounded border" onClick={() => open()}>Connect wallet to register</button>)}
        </form>
      </section>
    </div>
  );
}
