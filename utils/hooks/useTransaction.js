'use client';

import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { waitForReceipt } from '@/utils/nameUtils';

export function useTransaction() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);

  async function send(submit, onSuccess) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const receipt = await waitForReceipt(await submit());
      toast.success('Transaction confirmed.');
      onSuccess?.(receipt);
    } catch (error) {
      const rejected = error?.code === 4001 || error?.code === 'ACTION_REJECTED';
      const explanation = typeof error === 'string' ? error : error?.reason || error?.message;
      toast.error(rejected ? 'Transaction declined in your wallet.' : explanation || 'Transaction failed. Check your wallet and try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, send };
}
