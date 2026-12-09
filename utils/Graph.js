const domainFields = `
  domainUtf8
  domainBytecode
  owner { id }
  wrappedDomainOwner { id }
  primary
  subRegistrar
  content
  reserveDate
  wrapped
  registerIndex
`;

const queries = {
  name: `query SearchNames($value: String!, $offset: Int!) {
    domains(where: {domainUtf8_contains_nocase: $value, registerIndex_gt: $offset},
      orderBy: registerIndex, first: 18) { ${domainFields} }
  }`,
  owner: `query SearchOwners($value: String!, $offset: Int!) {
    domains(where: {and: [
      {or: [{owner_contains_nocase: $value}, {wrappedDomainOwner_contains_nocase: $value}]},
      {registerIndex_gt: $offset}
    ]}, orderBy: registerIndex, first: 18) { ${domainFields} }
  }`,
  bytes: `query SearchBytes($bytes: Bytes!) {
    domains(where: {domainBytecode: $bytes}, first: 1) { ${domainFields} }
  }`,
};

export async function queryDomains(endpoint, type, variables) {
  if (!endpoint) throw new Error('Subgraph URL is missing.');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: queries[type], variables }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Subgraph request failed.');
  const payload = await response.json();
  if (payload.errors?.length || !Array.isArray(payload.data?.domains)) {
    throw new Error('Subgraph returned an invalid response.');
  }
  return payload.data.domains;
}
