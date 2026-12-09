'use client';

import { useState } from 'react';
import { ethers } from 'ethers';
import { FiPlus, FiSearch } from 'react-icons/fi';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import LnrSvg from '@/components/LnrSvg';
import Skeleton from '@/components/Skeleton';
import { useWeb3 } from '@/context/ethersProvider';
import { checkValid, getBytes, registrar } from '@/utils/nameUtils';
import { useTransaction } from '@/utils/hooks/useTransaction';

async function nameIsTaken(provider, bytes) {
  const owner = await registrar(provider).linageeContract.owner(bytes);
  return owner !== ethers.constants.AddressZero;
}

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
      setStatus(await nameIsTaken(provider, bytes) ? 'Name is taken.' : 'Name is available.');
    } catch {
      setStatus('Could not check availability. Try again.');
    } finally {
      setChecking(false);
    }
  }

  function reserve() {
    send(async () => {
      if (await nameIsTaken(provider, bytes)) {
        setStatus('Name is taken.');
        throw new Error('Name is taken.');
      }
      return registrar(signer).linageeContract.reserve(bytes);
    }, () => setStatus(label + '.og registered.'));
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] mt-20 p-6">
      <BreadCrumbComponent paths={[{ name: 'Reserve', link: '/reserve' }]} />
      <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900 sm:p-7">
        <h1 className="mb-4 text-2xl font-semibold">Reserve a name</h1>
        <LnrSvg item={{ normalized: !label || valid, domainUtf8: label || 'Name' }}
          classVars="mx-auto mb-5 w-full max-w-52 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700" />
        <form onSubmit={check} className="flex flex-col gap-3">
          <label htmlFor="reserve-name" className="text-sm font-medium">Name</label>
          <div className="flex items-center gap-1 rounded-xl border border-gray-300 p-1 focus-within:border-indigo-500 dark:border-gray-600">
            <input id="reserve-name" value={input} disabled={busy || checking} placeholder="example.og"
              className="min-w-0 grow border-0 bg-transparent px-3 py-2.5 focus:ring-0"
              onChange={event => { setInput(event.target.value); setStatus(''); }} />
            <button className="nav-icon disabled:opacity-40" disabled={!valid || busy || checking} type="submit"
              aria-label="Check availability" title="Check availability"><FiSearch size={20} aria-hidden="true" /></button>
            {status === 'Name is available.' && (signer
              ? <button type="button" disabled={busy} className="inline-grid h-11 w-11 place-items-center rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 disabled:opacity-50" onClick={reserve}
                  aria-label="Register" aria-describedby="registration-name" title={'Register ' + label + '.og'}><FiPlus size={20} aria-hidden="true" /></button>
              : <button type="button" className="nav-icon text-indigo-700 dark:text-indigo-300" onClick={() => open()}
                  aria-label="Connect wallet to register" title="Connect wallet to register"><FiPlus size={20} aria-hidden="true" /></button>)}
          </div>
          <span id="registration-name" className="sr-only">{label}.og</span>
          {input && !valid && <p role="alert">Enter a normalized .og name of up to 32 UTF-8 bytes.</p>}
          {checking && <Skeleton label="Checking availability" className="h-5 w-48" />}
          {status && <p role="status" className="text-sm">{status}</p>}
        </form>
      </section>
    </div>
  );
}
