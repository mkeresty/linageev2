export async function callAPI(endpoint, body, signal) {
  const response = await fetch(`/api/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || 'The request failed. Try again.');
  return payload;
}

export function nftImageSource(value) {
  if (typeof value !== 'string') return '/error.svg';

  if (/^https:\/\//i.test(value) || /^data:image\/(?:svg\+xml|png|jpeg|gif|webp|avif)[;,]/i.test(value)) {
    return value;
  }

  const ipfs = /^ipfs:\/\/(?:ipfs\/)?([a-z0-9]+(?:\/[^\s]*)?)$/i.exec(value);
  return ipfs ? 'https://ipfs.io/ipfs/' + ipfs[1] : '/error.svg';
}
