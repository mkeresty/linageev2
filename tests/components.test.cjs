const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { renderToString } = require('react-dom/server');
const { act, create } = require('react-test-renderer');
const { captureCoverage, createLoader } = require('./support/source.cjs');

const element = React.createElement;
captureCoverage('components');

test('the card component detects a missing provider and renders when contained', () => {
  const { CardContainer, CardBody, CardItem } = createLoader()('components/ui/3d-card.js');
  const item = element(CardItem, null, 'Name');
  assert.throws(() => renderToString(item), /must be used within a MouseEnterProvider/);
  const html = renderToString(element(CardContainer, null, element(CardBody, null, item)));
  assert.match(html, /Name/);
});

test('card mouse callbacks are safe when rendering without DOM nodes', () => {
  const { CardContainer, CardItem } = createLoader()('components/ui/3d-card.js');
  let tree;
  act(() => { tree = create(element(CardContainer, null, element(CardItem, null, 'Name'))); });
  const { props } = tree.root.find(node => node.type === 'div' && !!node.props.onMouseMove);
  act(() => {
    props.onMouseEnter();
    props.onMouseMove({ clientX: 5, clientY: 10 });
    props.onMouseLeave();
  });
  assert.ok(tree.toJSON());
  act(() => tree.unmount());
});

test('long name and NFT labels truncate, while a failed placeholder avoids retrying itself', () => {
  const routes = [];
  function Frame({ children }) { return element('div', null, children); }
  function CardBody({ routeName, children }) { return element('article', { onClick: routeName }, children); }
  function CardItem({ as = 'div', children }) { return element(as, null, children); }
  const Card = createLoader({
    'next/navigation': { useRouter: () => ({ push: value => routes.push(value) }) },
    '@/components/ui/3d-card': { CardBody, CardItem, CardContainer: Frame },
    '@/components/LnrSvg': () => null,
    '@/components/FlipCard': { __esModule: true, default: Frame, FrontCard: Frame, BackCard: Frame },
    '@/components/InfoCard': () => null,
  })('components/CardWithImage.js').default;
  let tree;
  act(() => { tree = create(element(Card, { mode: 'nfts', item: { name: 'An especially long NFT name' } })); });
  assert.ok(JSON.stringify(tree.toJSON()).includes('An especially l...'));
  const nft = tree.root.findByType('article');
  act(() => nft.props.onClick());
  assert.deepEqual(routes, []);
  let writes = 0;
  const thumbnail = tree.root.findByType('img');
  act(() => thumbnail.props.onError({
    currentTarget: { get src() { return 'http://localhost/error.svg'; }, set src(value) { writes += 1; } },
  }));
  assert.equal(writes, 0);
  act(() => tree.update(element(Card, { mode: 'names', item: { domainUtf8: 'exceptionally-long-name', domainBytecode: '0x01' } })));
  assert.ok(JSON.stringify(tree.toJSON()).includes('exceptionally-l...'));
  act(() => tree.root.findByType('article').props.onClick());
  assert.deepEqual(routes, ['/name/0x01']);
  act(() => tree.unmount());
});

test('NFT image sources accept image data and content URIs while rejecting unsupported schemes', () => {
  const { nftImageSource } = createLoader()('utils/utils.js');
  assert.equal(nftImageSource('https://example.com/image.png'), 'https://example.com/image.png');
  assert.equal(nftImageSource('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(nftImageSource('ipfs://ipfs/bafyfixture/image.svg'), 'https://ipfs.io/ipfs/bafyfixture/image.svg');
  for (const value of [null, 'http://example.com/image.png', 'data:text/html,<b>invalid</b>', 'javascript:alert(1)']) {
    assert.equal(nftImageSource(value), '/error.svg');
  }
});
