'use client';

import { useState } from 'react';
import { useWeb3 } from '@/context/ethersProvider';
import { textRecordContract } from '@/utils/nameUtils';
import { useTransaction } from '@/utils/hooks/useTransaction';

export default function Record({ name, editable }) {
  const { provider, signer } = useWeb3();
  const { busy, send } = useTransaction();
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [reading, setReading] = useState(false);
  const bytes = name.domainBytecode;

  async function read() {
    if (!key.trim() || reading || busy) return;
    setReading(true);
    setMessage('');
    try {
      const record = await textRecordContract(provider).getTextRecord(bytes, key.trim());
      setValue(record);
      if (!record) setMessage('No record set.');
    } catch {
      setMessage('Could not read the record.');
    } finally {
      setReading(false);
    }
  }

  function write(remove = false) {
    if (!editable || !signer || !key.trim()) return;
    const contract = textRecordContract(signer);
    send(() => remove ? contract.unsetTextRecord(bytes, key.trim()) : contract.setTextRecord(bytes, key.trim(), value),
      () => { setMessage(remove ? 'Record deleted.' : 'Record saved.'); if (remove) setValue(''); });
  }

  return (
    <div className="grid gap-3">
      <label htmlFor="record-key">Record key</label>
      <input id="record-key" className="rounded border p-2 dark:bg-gray-700" value={key}
        onChange={event => { setKey(event.target.value); setValue(''); setMessage(''); }} disabled={busy || reading} />
      <button className="rounded border p-2" type="button" disabled={!key.trim() || busy || reading} onClick={read}>Read record</button>
      <label htmlFor="record-value">Record value</label>
      <textarea id="record-value" className="rounded border p-2 dark:bg-gray-700" value={value}
        readOnly={!editable} disabled={busy || reading} onChange={event => setValue(event.target.value)} />
      {message && <p role="status">{message}</p>}
      {editable && (
        <div className="flex gap-3">
          <button className="rounded border p-2" type="button" disabled={!key.trim() || busy || reading} onClick={() => write()}>Save record</button>
          <button className="rounded border p-2" type="button" disabled={!key.trim() || busy || reading} onClick={() => write(true)}>Delete record</button>
        </div>
      )}
    </div>
  );
}
