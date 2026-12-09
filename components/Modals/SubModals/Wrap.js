'use client';

import { useEffect, useState } from 'react';
import { useWeb3 } from '@/context/ethersProvider';
import { getOwner, getWrapperStatus, registrar } from '@/utils/nameUtils';
import LNR from '@/utils/lnrethers';
import { useTransaction } from '@/utils/hooks/useTransaction';

const steps = [
  ['create', 'Create wrapper'],
  ['transfer', 'Transfer to wrapper'],
  ['wrap', 'Wrap name'],
  ['unwrap', 'Unwrap name'],
];

export default function Wrap({ name, address }) {
  const { provider, signer } = useWeb3();
  const { busy, send } = useTransaction();
  const [status, setStatus] = useState(null);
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
    }, () => { setStatus(null); setVersion(value => value + 1); name.refresh(); });
  }

  return (
    <div className="grid gap-3">
      {error && <p role="alert">Could not load wrapping status.</p>}
      {steps.map(([step, label]) => (
        <button className="rounded border p-2 disabled:opacity-50" key={step} type="button"
          disabled={busy || status !== step} onClick={() => submit(step)}>{label}</button>
      ))}
    </div>
  );
}
