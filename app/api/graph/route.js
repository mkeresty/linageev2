import { NextResponse } from 'next/server';
import { queryDomains } from '@/utils/Graph';

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const { field, value, offset = 0, bytes } = body ?? {};
  const cursor = (typeof offset === 'number' || (typeof offset === 'string' && /^\d+$/.test(offset))) ? Number(offset) : NaN;
  const validSearch = field === 'domainUtf8' && typeof value === 'string' && value.trim() && value.length <= 256;
  const validOwner = field === 'owner' && typeof value === 'string' && /^0x[\da-f]{40}$/i.test(value);

  if ((!validSearch && !validOwner) || !Number.isInteger(cursor) || cursor < 0 || cursor > 2147483647 ||
      (bytes !== undefined && (typeof bytes !== 'string' || !/^0x[\da-f]{64}$/i.test(bytes)))) {
    return NextResponse.json({ error: { message: 'Invalid search parameters.' } }, { status: 400 });
  }

  try {
    const endpoint = process.env.SUBGRAPH_URL;
    const [matches, exactMatches] = await Promise.all([
      queryDomains(endpoint, validOwner ? 'owner' : 'name', { value, offset: cursor }),
      validSearch && cursor === 0 && bytes ? queryDomains(endpoint, 'bytes', { bytes }) : [],
    ]);
    const [exact] = exactMatches;
    const alreadyShown = exact?.domainBytecode ?? (validSearch && cursor > 0 ? bytes : undefined);
    const results = matches.filter(match => match.domainBytecode !== alreadyShown);
    if (exact) results.unshift({ ...exact, exact: true });
    const nextOffset = matches.length === 18 ? matches.at(-1).registerIndex : null;
    return NextResponse.json({ results, nextOffset });
  } catch {
    return NextResponse.json({ error: { message: 'Name index is temporarily unavailable.' } }, { status: 502 });
  }
}
