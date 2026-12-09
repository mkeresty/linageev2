'use client';

import { useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '@/context/ethersProvider';
import { callLnrClass, registrar } from '@/utils/nameUtils';
import { useTransaction } from '@/utils/hooks/useTransaction';

export default function Resolve({ name, owner, address }) {
  const { provider, signer } = useWeb3();
  const { busy, send } = useTransaction();
  const [primary, setPrimary] = useState(null);
  const [controller, setController] = useState(name.controller || '');
  const [error, setError] = useState(false);
  const bytes = name.domainBytecode;

  useEffect(() => {
    let active = true;
    callLnrClass(provider, 'lookupAddress', address).then(
      current => { if (active) setPrimary(current === name.name); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [address, provider, name.name]);

  function changePrimary() {
    if (!signer || primary === null) return;
    const resolver = registrar(signer).resolverContract;
    send(() => primary ? resolver.unsetPrimary() : resolver.setPrimary(bytes), () => setPrimary(!primary));
  }

  function changeController(event) {
    event.preventDefault();
    if (!owner || !signer) return;
    const value = controller.trim();
    const resolver = registrar(signer).resolverContract;
    if (ethers.utils.isAddress(value) && value !== ethers.constants.AddressZero) {
      send(() => resolver.setController(bytes, value), name.refresh);
    }
  }

  function removeController() {
    if (!owner || !signer || !name.controller) return;
    send(() => registrar(signer).resolverContract.unsetController(bytes), name.refresh);
  }

  return (
    <div className="grid gap-4">
      <p>Your primary name</p>
      {error && <p role="alert">Could not check your primary name.</p>}
      <button className="rounded border p-2" disabled={busy || primary === null} onClick={changePrimary}>
        {primary ? 'Unset primary name' : 'Set primary name'}
      </button>
      {owner && (
        <form className="grid gap-3" onSubmit={changeController}>
          <label htmlFor="controller-address">Controller address</label>
          <input id="controller-address" className="rounded border p-2 dark:bg-gray-700" value={controller}
            onChange={event => setController(event.target.value)} disabled={busy} />
          <button className="rounded border p-2" disabled={busy || !ethers.utils.isAddress(controller.trim()) || controller.trim() === ethers.constants.AddressZero}>
            Set controller
          </button>
          {name.controller && <button className="rounded border p-2" type="button" disabled={busy} onClick={removeController}>Unset controller</button>}
        </form>
      )}
    </div>
  );
}
