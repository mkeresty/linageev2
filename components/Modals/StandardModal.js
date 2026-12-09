'use client';

import { useEffect, useRef, useState } from 'react';
import { useAccount } from 'wagmi';
import { FiArrowLeft, FiArrowRight, FiBox, FiFileText, FiLink, FiX } from 'react-icons/fi';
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
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-gray-200 bg-white p-5 text-gray-900 shadow-2xl backdrop:bg-gray-950/50 backdrop:backdrop-blur-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
      onClose={() => { setIsVisible(false); setView('Menu'); }}>
      <header className="mb-4 flex items-center gap-2 border-b border-gray-200 pb-3 dark:border-gray-700">
        {view !== 'Menu' && <button className="nav-icon" aria-label="Back" type="button" onClick={() => setView('Menu')}><FiArrowLeft size={20} aria-hidden="true" /></button>}
        <h2 className="min-w-0 grow break-all text-lg font-semibold">{view === 'Menu' ? name.name || 'Name actions' : view}</h2>
        <button className="nav-icon" type="button" aria-label="Close name actions" onClick={() => dialog.current.close()}><FiX size={20} aria-hidden="true" /></button>
      </header>
      {view === 'Menu' && (
        <div className="grid gap-2">
          {[
            { label: 'Wrapping', Icon: FiBox, enabled: canManage },
            { label: 'Transfer', Icon: FiArrowRight, enabled: canManage },
            { label: 'Resolving', Icon: FiLink, enabled: canResolve },
            { label: 'Records', Icon: FiFileText, enabled: !!name.domainBytecode },
          ].map(({ label, Icon, enabled }) => (
            <button key={label} type="button" className="flex min-h-12 items-center gap-3 rounded-xl border border-gray-200 px-3 text-left text-sm font-medium enabled:hover:border-indigo-500 enabled:hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:enabled:hover:bg-gray-800"
              aria-label={label} disabled={!enabled} onClick={() => setView(label)}><Icon size={20} aria-hidden="true" />{label}</button>
          ))}
          {owner && name.wrapped === 'wrapped' && !controller && (
            <p className="px-1 pt-1 text-sm leading-5 text-gray-600 dark:text-gray-300">
              Only the resolver controller can edit resolution while this name is wrapped. To assign a controller, unwrap the name first.
            </p>
          )}
        </div>
      )}
      {view === 'Wrapping' && canManage && <Wrap key={connected} name={name} address={address} />}
      {view === 'Transfer' && canManage && <Transfer key={connected} name={name} address={address} />}
      {view === 'Resolving' && canResolve && <Resolve key={connected} name={name} address={address} owner={canManageController} />}
      {view === 'Records' && <Record key={connected || "disconnected"} name={name} editable={canEditRecords} />}
    </dialog>
  );
}
