'use client';

import { useEffect, useState } from 'react';
import { FiArrowRight, FiBox, FiPackage, FiUnlock } from 'react-icons/fi';
import Skeleton from '@/components/Skeleton';
import { useWeb3 } from '@/context/ethersProvider';
import { getOwner, getWrapperStatus, registrar } from '@/utils/nameUtils';
import LNR from '@/utils/lnrethers';
import { useTransaction } from '@/utils/hooks/useTransaction';

const steps = [
  ['create', 'Create wrapper', FiBox, 'Start a claim with your wallet.'],
  ['transfer', 'Transfer to wrapper', FiArrowRight, 'Move the name into wrapper custody.'],
  ['wrap', 'Wrap name', FiPackage, 'Mint the ERC-721 token to your wallet.'],
  ['unwrap', 'Unwrap name', FiUnlock, 'Return the name to your wallet in the registrar.'],
];

export default function Wrap({ name, address }) {
  const { provider, signer } = useWeb3();
  const { busy, send } = useTransaction();
  const [status, setStatus] = useState(undefined);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const bytes = name.domainBytecode;

  useEffect(() => {
    let active = true;
    getWrapperStatus(provider, bytes, address).then(
      result => { if (active) setStatus(result); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [provider, bytes, address, version]);

  function submit(step) {
    if (!signer) return;
    send(async () => {
      if (await getWrapperStatus(provider, bytes, address) !== step) throw 'Wrapping status changed. Refresh and try again.';
      const lnr = registrar(signer);
      if (step === 'create') return lnr.wrapperContract.createWrapper(bytes);
      if (step === 'transfer') return lnr.linageeContract.transfer(bytes, LNR.WRAPPER_ADDRESS);
      if (step === 'wrap') return lnr.wrapperContract.wrap(bytes);
      const state = await getOwner(provider, bytes);
      return lnr.wrapperContract.unwrap(state.tokenId);
    }, () => { setStatus(undefined); setVersion(value => value + 1); name.refresh(); });
  }

  return (
    <div>
      {error && <p role="alert">Could not load wrapping status.</p>}
      {status === undefined && !error && <Skeleton label="Checking wrapping status" className="mb-3 h-5 w-36" />}
      <ol aria-label="Wrapping steps" className="grid gap-2">
        {steps.map(([step, label, Icon, description]) => (
          <li key={step} aria-current={status === step ? 'step' : undefined} className="last:mt-2">
            <button className="flex w-full items-start gap-3 rounded-xl border border-gray-200 p-3 text-left enabled:border-indigo-600 enabled:bg-indigo-50 disabled:opacity-50 dark:border-gray-700 dark:enabled:bg-gray-800"
              type="button" aria-label={label} disabled={busy || status !== step} onClick={() => submit(step)}>
              <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span><span className="block text-sm font-semibold">{label}</span><span className="text-sm text-gray-600 dark:text-gray-300">{description}</span></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
