'use client';

import { useState } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '@/context/ethersProvider';
import { getOwner, registrar, resolveOrReturn } from '@/utils/nameUtils';
import LNR from '@/utils/lnrethers';
import { useTransaction } from '@/utils/hooks/useTransaction';

export default function Transfer({ name, address }) {
  const [recipient, setRecipient] = useState('');
  const { provider, signer } = useWeb3();
  const { busy, send } = useTransaction();

  function submit(event) {
    event.preventDefault();
    if (!signer || !recipient.trim()) return;
    send(async () => {
      const to = await resolveOrReturn(provider, recipient.trim());
      if (!to || to === ethers.constants.AddressZero || to.toLowerCase() === LNR.WRAPPER_ADDRESS.toLowerCase()) {
        throw 'Enter a valid recipient address or .og name. Use Wrapping to move a name to the wrapper.';
      }
      const state = await getOwner(provider, name.domainBytecode);
      if (state?.owner?.toLowerCase() !== address.toLowerCase()) throw 'You no longer own this name.';
      const lnr = registrar(signer);
      if (state.wrapped === 'wrapped') return lnr.wrapperContract.transferFrom(address, to, state.tokenId);
      if (state.wrapped === 'unwrapped') return lnr.linageeContract.transfer(name.domainBytecode, to);
      throw 'Finalize wrapping before transferring this name.';
    }, name.refresh);
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <label htmlFor="transfer-recipient">Recipient address or .og name</label>
      <input id="transfer-recipient" className="rounded border p-2 dark:bg-gray-700"
        value={recipient} onChange={event => setRecipient(event.target.value)} disabled={busy} required />
      <button type="submit" className="rounded border p-2 disabled:opacity-50" disabled={!recipient.trim() || busy}>
        Send transfer
      </button>
    </form>
  );
}
