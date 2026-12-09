import { NextResponse } from 'next/server';

const blockscoutPrefix = 'blockscout:';
const addressPattern = /^0x[\da-f]{40}$/i;
const cursorFields = ['token_type', 'token_contract_address_hash', 'token_id'];
const linageeWrapper = '0x2cc8342d7c8bff5a213eb2cde39de9a59b3461a7';
const linageeMetadataOrigin = 'https://metadata.linagee.vision';

function withLinageeMetadata(item) {
  if (typeof item?.contract !== 'string' || item.contract.toLowerCase() !== linageeWrapper ||
      typeof item.identifier !== 'string' || !/^\d{1,78}$/.test(item.identifier)) {
    return item;
  }
  return {
    ...item,
    image_url: `${linageeMetadataOrigin}/image/${item.identifier}`,
    metadata_url: `${linageeMetadataOrigin}/${item.identifier}`,
  };
}

function blockscoutCursor(cursor) {
  const value = JSON.parse(cursor.slice(blockscoutPrefix.length));
  if (!cursorFields.every(field => typeof value?.[field] === 'string') ||
      !addressPattern.test(value.token_contract_address_hash) ||
      !/^\d+$/.test(value.token_id) ||
      !['ERC-721', 'ERC-1155', 'ERC-404'].includes(value.token_type)) {
    throw new Error('Invalid Blockscout cursor.');
  }
  return value;
}

async function openSea(address, cursor) {
  const base = process.env.OPENSEA_SERVER_URL;
  const key = process.env.OPENSEA_API_KEY;
  if (!base || !key) return null;
  const url = new URL(`${base.replace(/\/$/, '')}/chain/ethereum/account/${address}/nfts`);
  url.searchParams.set('limit', '18');
  if (cursor) url.searchParams.set('next', cursor);
  const response = await fetch(url, {
    headers: { 'x-api-key': key },
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) return null;
  const result = await response.json();
  if (!Array.isArray(result.nfts)) return null;
  return { nfts: result.nfts, nextPage: result.next ?? result.nextPage ?? null };
}

async function blockscout(address, cursor) {
  const base = process.env.BLOCKSCOUT_NFT_API_URL || 'https://eth.blockscout.com/api/v2';
  const url = new URL(`${base.replace(/\/$/, '')}/addresses/${address}/nft`);
  if (cursor) {
    for (const key of cursorFields) url.searchParams.set(key, cursor[key]);
  }
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error('Blockscout NFT request failed.');
  const result = await response.json();
  if (!Array.isArray(result.items)) throw new Error('Blockscout returned an invalid NFT response.');

  return {
    nfts: result.items.map(item => ({
      identifier: item.id,
      contract: item.token?.address_hash,
      name: item.metadata?.name || item.token?.name,
      description: item.metadata?.description,
      attributes: item.metadata?.attributes,
      image_url: item.thumbnails?.['250x250'] || item.image_url,
      opensea_url: addressPattern.test(item.token?.address_hash) && /^\d+$/.test(item.id)
        ? `https://opensea.io/assets/ethereum/${item.token.address_hash}/${item.id}`
        : undefined,
    })),
    nextPage: result.next_page_params ? blockscoutPrefix + JSON.stringify(result.next_page_params) : null,
  };
}

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const { field, value, cursor } = body ?? {};
  if (field !== 'owner' || typeof value !== 'string' || !addressPattern.test(value) ||
      (cursor != null && (typeof cursor !== 'string' || cursor.length > 2048))) {
    return NextResponse.json({ error: { message: 'Invalid NFT lookup parameters.' } }, { status: 400 });
  }

  let fallbackCursor;
  const blockscoutPage = cursor?.startsWith(blockscoutPrefix);
  if (blockscoutPage) {
    try {
      fallbackCursor = blockscoutCursor(cursor);
    } catch {
      return NextResponse.json({ error: { message: 'Invalid NFT cursor.' } }, { status: 400 });
    }
  }

  try {
    const primary = blockscoutPage ? null : await openSea(value, cursor).catch(() => null);
    if (!primary && cursor && !blockscoutPage) throw new Error('Could not continue this OpenSea page.');
    const results = primary || await blockscout(value, fallbackCursor);
    return NextResponse.json({ results: { ...results, nfts: results.nfts.map(withLinageeMetadata) } });
  } catch {
    return NextResponse.json({ error: { message: 'NFT collection is temporarily unavailable.' } }, { status: 502 });
  }
}
