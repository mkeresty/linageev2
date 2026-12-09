const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { ethers } = require('ethers');
const { captureCoverage, createLoader } = require('./support/source.cjs');

const owner = '0x1111111111111111111111111111111111111111';
const recipient = '0x2222222222222222222222222222222222222222';
const bytes = name => ethers.utils.formatBytes32String(name);
const element = React.createElement;
const hidden = () => null;
const submitEvent = () => ({ preventDefault() {} });
const change = value => ({ target: { value } });

captureCoverage('lifecycle');

function deferred() {
  let resolve, reject;
  const promise = new Promise((success, fail) => { resolve = success; reject = fail; });
  return { promise, resolve, reject };
}

function mount(Component, props = {}, options) {
  let tree;
  act(() => { tree = create(element(Component, props), options); });
  return {
    get root() { return tree.root; },
    async update(nextProps = props) { await act(async () => tree.update(element(Component, nextProps))); },
    unmount() { act(() => tree.unmount()); },
  };
}

function button(view, label) {
  return view.root.find(node => node.type === 'button' && (node.props['aria-label'] ?? node.props.children) === label);
}

function hookView(hook, input) {
  let value;
  function Probe({ input }) {
    value = hook(input);
    return null;
  }
  const view = mount(Probe, { input });
  return {
    get value() { return value; },
    update(next) { return view.update({ input: next }); },
    unmount: view.unmount,
  };
}

function inertWidgets(names) {
  return Object.fromEntries(names.map(name => ['@/components/' + name, hidden]));
}

test('duplicate transaction attempts during a pending wallet prompt are ignored and unknown errors recover', async () => {
  const errors = [];
  const gate = deferred();
  const { useTransaction } = createLoader({
    'react-hot-toast': { toast: { success() {}, error: message => errors.push(message) } },
    '@/utils/nameUtils': { waitForReceipt: tx => tx.wait() },
  })('utils/hooks/useTransaction.js');
  const view = hookView(useTransaction);
  let initial;
  let duplicates = 0;
  await act(async () => {
    initial = view.value.send(() => gate.promise);
    await view.value.send(() => { duplicates += 1; });
  });
  assert.equal(view.value.busy, true);
  assert.equal(duplicates, 0);

  await act(async () => { gate.reject(undefined); await initial; });
  assert.equal(view.value.busy, false);
  assert.deepEqual(errors, ['Transaction failed. Check your wallet and try again.']);

  let confirmed;
  const receipt = { status: 1 };
  await act(async () => view.value.send(() => ({ wait: async () => receipt }), value => { confirmed = value; }));
  assert.equal(confirmed, receipt);
  view.unmount();
});

test('profile and name hooks discard completed requests after navigation while retaining usable address profiles', async () => {
  const reads = new Map();
  const provider = {};
  const { useLnrProfile, useLnrName } = createLoader({
    '@/context/ethersProvider': { useWeb3: () => ({ provider }) },
    '@/utils/nameUtils': {
      callLnrClass: (_provider, method, value) => reads.get(method + ':' + value)?.promise ?? Promise.resolve(null),
      getOwner: (_provider, value) => reads.get(value).promise,
      getController: async () => null,
      hydrateNames: () => [{ valid: false, domainUtf8: 'legacy' }],
    },
  })('utils/hooks/useLnr.js');
  const oldAddress = deferred();
  const currentAddress = deferred();
  reads.set('lookupAddress:' + owner, oldAddress);
  reads.set('lookupAddress:' + recipient, currentAddress);
  const profile = hookView(useLnrProfile, owner);
  await profile.update(recipient);
  await act(async () => oldAddress.resolve('outdated.og'));
  assert.equal(profile.value.loading, true);
  await act(async () => currentAddress.reject(new Error('reverse lookup unavailable')));
  assert.equal(profile.value.address, recipient);
  assert.equal(profile.value.name, null);

  const oldName = deferred();
  const failedName = deferred();
  const lastName = deferred();
  reads.set('resolveName:first.og', oldName);
  reads.set('resolveName:failed.og', failedName);
  reads.set('resolveName:last.og', lastName);
  await profile.update('first');
  await profile.update('failed.og');
  await profile.update('last.og');
  await act(async () => { oldName.resolve(owner); failedName.reject(new Error('outdated error')); });
  assert.equal(profile.value.loading, true);
  await act(async () => lastName.resolve(recipient));
  assert.deepEqual(profile.value, { name: 'last.og', address: recipient });
  profile.unmount();

  const nameReads = [deferred(), deferred(), deferred()];
  const identifiers = ['old', 'bad', 'latest'].map(bytes);
  identifiers.forEach((identifier, index) => reads.set(identifier, nameReads[index]));
  const name = hookView(useLnrName, identifiers[0]);
  await name.update(identifiers[1]);
  await name.update(identifiers[2]);
  await act(async () => {
    nameReads[0].resolve({ owner });
    nameReads[1].reject(new Error('outdated error'));
  });
  assert.equal(name.value.loading, true);
  await act(async () => nameReads[2].resolve({ owner: recipient }));
  assert.equal(name.value.owner, recipient);
  name.unmount();
});

test('name detail begins ownership and resolver reads together and preserves ownership errors', async () => {
  const ownership = deferred();
  const resolution = deferred();
  const controller = deferred();
  const reads = [];
  const { useLnrName } = createLoader({
    '@/context/ethersProvider': { useWeb3: () => ({ provider }) },
    '@/utils/nameUtils': {
      getOwner: () => { reads.push('owner'); return ownership.promise; },
      callLnrClass: () => { reads.push('resolution'); return resolution.promise; },
      getController: () => { reads.push('controller'); return controller.promise; },
      hydrateNames: () => [{ valid: true, domainUtf8: 'linagee' }],
    },
  })('utils/hooks/useLnr.js');
  const provider = {};
  const name = hookView(useLnrName, bytes('linagee'));
  assert.deepEqual(reads, ['owner', 'resolution', 'controller']);
  const failure = new Error('resolver unavailable');
  await act(async () => {
    ownership.resolve({ owner });
    resolution.reject(failure);
    controller.resolve(undefined);
  });
  assert.equal(name.value.error, failure);
  name.unmount();
});

test('names page does not replace results when canceled searches finish', async () => {
  let query = 'search=first';
  const requests = new Map();
  function Grid({ items }) { return element('ul', null, items.map(item => element('li', { key: item }, item))); }
  const Names = createLoader({
    'next/navigation': { useSearchParams: () => new URLSearchParams(query) },
    ...inertWidgets(['BreadCrumbComponent', 'PaginationComponent', 'forms/SearchV2']),
    '@/components/Grid': Grid,
    '@/utils/nameUtils': { getBytes: bytes, hydrateNames: values => values },
    '@/utils/utils': { callAPI: (_api, { value }, signal) => {
      const request = deferred();
      requests.set(value, { ...request, signal });
      return request.promise;
    } },
  })('app/names/page.js').default;
  const view = mount(Names);
  query = 'search=second';
  await view.update();
  query = 'search=current';
  await view.update();
  await act(async () => requests.get('current').resolve({ results: ['current'] }));
  assert.equal(requests.get('first').signal.aborted, true);
  assert.equal(requests.get('second').signal.aborted, true);
  await act(async () => {
    requests.get('first').resolve({ results: ['stale'] });
    requests.get('second').reject(new Error('stale'));
  });
  assert.deepEqual(view.root.findAllByType('li').map(item => item.props.children), ['current']);
  assert.equal(view.root.findAllByProps({ role: 'alert' }).length, 0);
  view.unmount();
});

test('profile ignores late pages and abort errors when switching tabs, and guards duplicate load-more events', async () => {
  let query = 'mode=names';
  let profile = { address: owner };
  const requests = [];
  function Grid({ items }) { return element('ul', null, items.map(item => element('li', { key: item }, item))); }
  const Profile = createLoader({
    'next/navigation': {
      usePathname: () => '/profile/' + owner,
      useRouter: () => ({ push() {} }),
      useSearchParams: () => new URLSearchParams(query),
    },
    ...inertWidgets(['BreadCrumbComponent', 'AnimatedTabs', 'PaginationComponent', 'CopyClipboard']),
    '@/components/Grid': Grid,
    '@/utils/hooks/useLnr': { useLnrProfile: () => profile },
    '@/utils/nameUtils': { hydrateNames: values => values },
    '@/utils/utils': { callAPI: (api, body, signal) => {
      const request = deferred();
      requests.push({ ...request, api, body, signal });
      return request.promise;
    } },
  })('app/profile/[id]/page.js').default;
  const view = mount(Profile, { params: { id: owner } });
  query = 'mode=nfts';
  await view.update();
  query = 'mode=names&offset=1';
  await view.update();
  await act(async () => {
    requests[0].resolve({ results: ['ignored'] });
    requests[1].reject(new Error('ignored'));
    requests[2].resolve({ results: ['current'] });
  });
  assert.equal(requests[0].signal.aborted, true);
  assert.equal(requests[1].signal.aborted, true);
  assert.deepEqual(view.root.findAllByType('li').map(item => item.props.children), ['current']);

  for (const settle of ['resolve', 'reject']) {
    query = 'mode=nfts';
    await view.update();
    await act(async () => requests.at(-1).resolve({ results: { nfts: ['one'], nextPage: 'more' } }));
    await act(async () => { void button(view, 'Load more NFTs').props.onClick(); });
    const stale = requests.at(-1);
    await act(async () => button(view, 'Load more NFTs').props.onClick());
    assert.equal(requests.at(-1), stale);

    query = 'mode=names';
    await view.update();
    assert.equal(stale.signal.aborted, true);
    await act(async () => {
      requests.at(-1).resolve({ results: ['restored'] });
      stale[settle](settle === 'resolve' ? { results: { nfts: ['stale'] } } : new Error('stale'));
    });
    assert.deepEqual(view.root.findAllByType('li').map(item => item.props.children), ['restored']);
    assert.equal(view.root.findAllByProps({ role: 'alert' }).length, 0);
  }

  profile = { error: 'unlabeled provider failure' };
  await view.update();
  assert.equal(view.root.findByProps({ role: 'alert' }).props.children, 'Could not resolve this profile.');
  view.unmount();
});

test('a late wallet client cannot provide a signer for a different selected account', async () => {
  let address = owner;
  let client = { account: { address: owner }, chain: { id: 1 }, transport: { request: async () => '0x1' } };
  const { Web3Provider, useWeb3 } = createLoader({
    wagmi: { useAccount: () => ({ address, chainId: 1 }), useWalletClient: () => ({ data: client }) },
    'wagmi/chains': { mainnet: { id: 1 } },
  })('context/ethersProvider.js');
  let seen;
  function Probe() { seen = useWeb3(); return null; }
  const view = mount(Web3Provider, { children: element(Probe) });
  assert.equal(await seen.signer.getAddress(), owner);
  address = recipient;
  await view.update();
  assert.equal(seen.signer, null);
  client = { ...client, account: { address: recipient } };
  await view.update();
  assert.equal(await seen.signer.getAddress(), recipient);
  view.unmount();
});

test('reservation and transfer form guards reject empty values before touching the wallet or provider', async () => {
  let reads = 0;
  let sends = 0;
  const load = createLoader({
    '@web3modal/wagmi/react': { useWeb3Modal: () => ({ open() {} }) },
    ...inertWidgets(['BreadCrumbComponent', 'LnrSvg']),
    '@/context/ethersProvider': { useWeb3: () => ({ provider: {}, signer: {} }) },
    '@/utils/nameUtils': {
      getBytes: bytes,
      checkValid: () => true,
      getOwner: async () => { reads += 1; return null; },
    },
    '@/utils/hooks/useTransaction': { useTransaction: () => ({ busy: false, send: () => { sends += 1; } }) },
    '@/utils/lnrethers': { WRAPPER_ADDRESS: recipient },
  });
  const reserve = mount(load('app/reserve/page.js').default);
  await act(async () => reserve.root.findByType('form').props.onSubmit(submitEvent()));
  assert.equal(reads, 0);
  assert.equal(reserve.root.findByType('button').props.disabled, true);
  reserve.unmount();

  const transfer = mount(load('components/Modals/SubModals/Transfer.js').default, { name: {}, address: owner });
  act(() => transfer.root.findByType('input').props.onChange(change('  ')));
  await act(async () => transfer.root.findByType('form').props.onSubmit(submitEvent()));
  assert.equal(sends, 0);
  assert.equal(button(transfer, 'Send transfer').props.disabled, true);
  transfer.unmount();
});

test('record and resolution controls guard empty keys, invalid addresses and a disconnected wallet', async () => {
  const provider = {};
  let signer = {};
  let sends = 0;
  let reads = 0;
  const load = createLoader({
    '@/context/ethersProvider': { useWeb3: () => ({ provider, signer }) },
    '@/utils/hooks/useTransaction': { useTransaction: () => ({ busy: false, send() { sends += 1; } }) },
    '@/utils/nameUtils': {
      textRecordContract: () => { reads += 1; throw new Error('unexpected RPC'); },
      callLnrClass: () => Promise.resolve(null),
      registrar: () => ({ resolverContract: {} }),
    },
  });
  const name = { domainBytecode: bytes('linagee'), controller: recipient };
  const record = mount(load('components/Modals/SubModals/Record.js').default, { name, editable: true });
  await act(async () => button(record, 'Read record').props.onClick());
  act(() => button(record, 'Save record').props.onClick());
  assert.equal(reads, 0);
  assert.equal(sends, 0);
  record.unmount();

  const resolve = mount(load('components/Modals/SubModals/Resolve.js').default, { name, address: owner, owner: true });
  await act(async () => {});
  for (const value of ['not-an-address', ethers.constants.AddressZero]) {
    act(() => resolve.root.findByType('input').props.onChange(change(value)));
    assert.equal(button(resolve, 'Set controller').props.disabled, true);
    act(() => resolve.root.findByType('form').props.onSubmit(submitEvent()));
  }
  signer = null;
  await resolve.update();
  act(() => {
    button(resolve, 'Set primary name').props.onClick();
    resolve.root.findByType('form').props.onSubmit(submitEvent());
    button(resolve, 'Unset controller').props.onClick();
  });
  assert.equal(sends, 0);
  resolve.unmount();
});

test('wrapping and resolving ignore stale status and error updates after account or name changes', async () => {
  const provider = {};
  const pending = new Map();
  const requestsFor = value => {
    const request = deferred();
    pending.set(value, request);
    return request.promise;
  };
  const load = createLoader({
    '@/context/ethersProvider': { useWeb3: () => ({ provider, signer: null }) },
    '@/utils/nameUtils': {
      getWrapperStatus: (_provider, id) => requestsFor(id),
      callLnrClass: (_provider, _method, value) => requestsFor(value),
    },
    '@/utils/hooks/useTransaction': {
      useTransaction: () => ({ busy: false, send() { assert.fail('disconnected account attempted a write'); } }),
    },
    '@/utils/lnrethers': {},
  });
  const Wrap = load('components/Modals/SubModals/Wrap.js').default;
  const Resolve = load('components/Modals/SubModals/Resolve.js').default;
  const name = { name: 'linagee.og', domainBytecode: bytes('linagee') };
  const a = { name: { name: 'a.og', domainBytecode: bytes('aaa') }, address: owner };
  const b = { name: { name: 'b.og', domainBytecode: bytes('bbb') }, address: recipient };
  const c = { name, address: ethers.constants.AddressZero };
  for (const [Component, key, result, label, expected] of [
    [Wrap, props => props.name.domainBytecode, 'create', 'Create wrapper', 'Could not load wrapping status.'],
    [Resolve, props => props.address, null, 'Set primary name', 'Could not check your primary name.'],
  ]) {
    const view = mount(Component, a);
    await view.update(b);
    await view.update(c);
    await act(async () => {
      pending.get(key(a)).resolve('stale-success');
      pending.get(key(b)).reject(new Error('stale failure'));
    });
    assert.equal(view.root.findAllByProps({ role: 'alert' }).length, 0);
    await act(async () => pending.get(key(c)).resolve(result));
    assert.equal(button(view, label).props.disabled, false);
    act(() => button(view, label).props.onClick());
    assert.equal(view.root.findAllByProps({ role: 'alert' }).some(node => node.props.children === expected), false);
    view.unmount();
  }
});

test('controlled name actions handle parent dismissal and reset the view when the dialog closes', async () => {
  let closes = 0;
  const visibility = [];
  const mockDialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; closes += 1; },
  };
  const StandardModal = createLoader({
    wagmi: { useAccount: () => ({ address: owner }) },
    '@/context/ethersProvider': { useWeb3: () => ({ signer: {} }) },
    './SubModals/Transfer': hidden,
    './SubModals/Wrap': hidden,
    './SubModals/Resolve': hidden,
    './SubModals/Record': hidden,
  })('components/Modals/StandardModal.js').default;
  const props = { isVisible: true, name: { owner, name: 'linagee.og', domainBytecode: bytes('linagee') }, setIsVisible: value => visibility.push(value) };
  const view = mount(StandardModal, props, { createNodeMock: item => item.type === 'dialog' ? mockDialog : null });
  assert.equal(mockDialog.open, true);
  await view.update({ ...props, isVisible: false });
  assert.equal(mockDialog.open, false);
  assert.equal(closes, 1);
  await view.update(props);
  act(() => button(view, 'Records').props.onClick());
  assert.equal(view.root.findByType('h2').props.children, 'Records');
  act(() => view.root.findByType('dialog').props.onClose());
  assert.deepEqual(visibility, [false]);
  assert.equal(view.root.findByType('h2').props.children, 'linagee.og');
  view.unmount();
});

test('pagination returns direct-offset links to the first page and an empty search stays put', async () => {
  const routes = [];
  const load = createLoader({
    'next/navigation': {
      usePathname: () => '/profile/' + owner,
      useRouter: () => ({ push: value => routes.push(value) }),
      useSearchParams: () => new URLSearchParams('offset=18'),
    },
  });
  const Pagination = load('components/PaginationComponent.js').default;
  const pagination = mount(Pagination, { loading: false });
  assert.equal(button(pagination, 'Previous').props.disabled, false);
  assert.equal(button(pagination, 'Next').props.disabled, true);
  act(() => button(pagination, 'Previous').props.onClick());
  assert.deepEqual(routes, ['/profile/' + owner]);
  pagination.unmount();

  const Search = load('components/forms/SearchV2.js').default;
  const search = mount(Search);
  for (const value of ['', '  ', '.og']) {
    act(() => search.root.findByType('input').props.onChange(change(value)));
    act(() => search.root.findByType('form').props.onSubmit(submitEvent()));
  }
  assert.deepEqual(routes, ['/profile/' + owner]);
  search.unmount();
});

test('sparse name information has a stable heading and handles an error without its own message', async () => {
  let response = { error: 'unlabeled provider failure' };
  const Name = createLoader({
    '@/utils/hooks/useLnr': { useLnrName: () => response },
    ...inertWidgets(['BreadCrumbComponent', 'LnrSvg', 'CopyClipboard', 'Modals/StandardModal']),
    '@/context/ethersProvider': {},
  })('app/name/[id]/page.js').default;
  const view = mount(Name, { params: { id: bytes('legacy') } });
  assert.equal(view.root.findByProps({ role: 'alert' }).props.children, 'Could not load this name.');
  response = { domainBytecode: bytes('legacy') };
  await view.update();
  assert.equal(view.root.findAllByProps({ role: 'alert' }).length, 0);
  assert.equal(view.root.findByType('h1').props.children, undefined);
  view.unmount();
});

test('name artwork without a label stays decorative and does not navigate', () => {
  const routes = [];
  const LnrSvg = createLoader({
    'next/navigation': { useRouter: () => ({ push: value => routes.push(value) }) },
  })('components/LnrSvg.js').default;
  const view = mount(LnrSvg, { item: { normalized: false } });
  const { props } = view.root.findByType('div');
  assert.match(props.dangerouslySetInnerHTML.__html, /<tspan><\/tspan>/);
  act(() => props.onClick());
  assert.deepEqual(routes, []);
  view.unmount();
});
