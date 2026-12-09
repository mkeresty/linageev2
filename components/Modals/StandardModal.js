'use client';

import { useEffect, useRef, useState } from 'react';
import { useAccount } from 'wagmi';
import { useWeb3 } from '@/context/ethersProvider';
import Transfer from './SubModals/Transfer';
import Wrap from './SubModals/Wrap';
import Resolve from './SubModals/Resolve';
import Record from './SubModals/Record';

export default function StandardModal({ isVisible, setIsVisible, name }) {
  const dialog = useRef(null);
  const [view, setView] = useState('Menu');
  const { address } = useAccount();
  const { signer } = useWeb3();
  const connected = signer && address?.toLowerCase();
  const owner = !!connected && connected === name.owner?.toLowerCase();
  const controller = !!connected && connected === name.controller?.toLowerCase();

  useEffect(() => {
    const element = dialog.current;
    if (isVisible && !element.open) element.showModal();
    if (!isVisible && element.open) element.close();
  }, [isVisible]);

  const canManage = owner && !!name.domainBytecode;
  const canManageController = owner && name.wrapped === 'unwrapped';
  const canEditRecords = canManageController || controller;
  const canResolve = canEditRecords && name.valid;

  return (
    <dialog ref={dialog} aria-label="Name actions"
      className="m-auto w-11/12 max-w-xl rounded-md bg-gray-100 p-5 text-gray-900 backdrop:bg-black/50 dark:bg-gray-800 dark:text-white"
      onClose={() => { setIsVisible(false); setView('Menu'); }}>
      <header className="mb-4 flex items-center justify-between gap-3">
        {view !== 'Menu' && <button type="button" onClick={() => setView('Menu')}>Back</button>}
        <h2 className="font-semibold">{view === 'Menu' ? name.name || 'Name actions' : view}</h2>
        <button type="button" aria-label="Close name actions" onClick={() => dialog.current.close()}>Close</button>
      </header>
      {view === 'Menu' && (
        <div className="grid gap-2">
          <button className="rounded border p-2 disabled:opacity-50" disabled={!canManage} onClick={() => setView('Wrapping')}>Wrapping</button>
          <button className="rounded border p-2 disabled:opacity-50" disabled={!canManage} onClick={() => setView('Transfer')}>Transfer</button>
          <button className="rounded border p-2 disabled:opacity-50" disabled={!canResolve} onClick={() => setView('Resolving')}>Resolving</button>
          <button className="rounded border p-2 disabled:opacity-50" disabled={!name.domainBytecode} onClick={() => setView('Records')}>Records</button>
        </div>
      )}
      {view === 'Wrapping' && canManage && <Wrap key={connected} name={name} address={address} />}
      {view === 'Transfer' && canManage && <Transfer key={connected} name={name} address={address} />}
      {view === 'Resolving' && canResolve && <Resolve key={connected} name={name} address={address} owner={canManageController} />}
      {view === 'Records' && <Record key={connected || "disconnected"} name={name} editable={canEditRecords} />}
    </dialog>
  );
}
