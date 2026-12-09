"use client";

import { useCallback, useEffect, useState } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '@/context/ethersProvider';
import { callLnrClass, getController, getOwner, hydrateNames } from '@/utils/nameUtils';

export function useLnrProfile(value) {
  const { provider } = useWeb3();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let active = true;
    async function load() {
      setState({ loading: true });
      try {
        if (ethers.utils.isAddress(value)) {
          const name = await callLnrClass(provider, 'lookupAddress', value).catch(() => null);
          if (active) setState({ address: value, name });
          return;
        }
        const name = value.endsWith('.og') ? value : value + '.og';
        const address = await callLnrClass(provider, 'resolveName', name);
        if (!address) throw new Error('No address resolves from this name.');
        if (active) setState({ name, address });
      } catch (error) {
        if (active) setState({ error });
      }
    }

    load();
    return () => { active = false; };
  }, [provider, value]);

  return state;
}

export function useLnrName(bytes) {
  const { provider } = useWeb3();
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(previous => previous + 1), []);

  useEffect(() => {
    let active = true;
    async function load() {
      setState(previous => ({ ...previous, loading: true, error: null }));
      try {
        if (!ethers.utils.isHexString(bytes, 32)) throw new Error('Invalid name identifier.');
        const [nameData] = hydrateNames([{ domainBytecode: bytes }]);
        const name = nameData.valid ? nameData.domainUtf8 + '.og' : undefined;
        const [ownership, records] = await Promise.allSettled([
          getOwner(provider, bytes),
          Promise.all([
            name ? callLnrClass(provider, 'resolveName', name) : null,
            getController(provider, bytes),
          ]),
        ]);
        if (ownership.status === 'rejected') throw ownership.reason;
        if (!ownership.value) throw new Error('This name is available to register.');
        if (records.status === 'rejected') throw records.reason;
        const [primary, controller] = records.value;
        if (active) setState({ ...nameData, ...ownership.value, name, primary, controller });
      } catch (error) {
        if (active) setState({ error });
      }
    }

    load();
    return () => { active = false; };
  }, [bytes, provider, version]);

  return { ...state, refresh };
}
