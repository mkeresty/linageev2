const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { after, before, test } = require('node:test');
const { ethers } = require('ethers');
const LNR = require('../../utils/lnrethers.js');
const { startFork } = require('./fork.cjs');

const port = Number(process.env.ANVIL_TEST_PORT || 3823);
let provider;
let fork;
let owner;
let recipient;
let ownerAddress;
let recipientAddress;
let ownerContracts;
let recipientContracts;

const zero = ethers.constants.AddressZero;
const bytes = label => ethers.utils.formatBytes32String(label);
const newName = () => bytes('v2-test-' + randomBytes(8).toString('hex'));

async function confirm(transaction) {
  const receipt = await (await transaction).wait();
  assert.equal(receipt.status, 1);
  return receipt;
}

async function registerFreshName() {
  const name = newName();
  assert.equal(await ownerContracts.linageeContract.owner(name), zero);
  await confirm(ownerContracts.linageeContract.reserve(name));
  assert.equal(await ownerContracts.linageeContract.owner(name), ownerAddress);
  return name;
}

before(async () => {
  fork = await startFork(port);
  provider = fork.provider;
  owner = provider.getSigner(0);
  recipient = provider.getSigner(1);
  [ownerAddress, recipientAddress] = await provider.listAccounts();
  ownerContracts = new LNR(ethers, owner);
  recipientContracts = new LNR(ethers, recipient);
});

after(async () => { await fork?.stop(); });

test('reads historic name ownership from the deployed mainnet registrar', async () => {
  assert.notEqual(await ownerContracts.linageeContract.owner(bytes('linagee')), zero);
  for (const address of [LNR.LINAGEE_ADDRESS, LNR.RESOLVER_ADDRESS, LNR.WRAPPER_ADDRESS]) {
    assert.notEqual(await provider.getCode(address), '0x');
  }
});

test('reserves a name and transfers it to a different account', async () => {
  const name = await registerFreshName();
  await confirm(ownerContracts.linageeContract.transfer(name, recipientAddress));
  assert.equal(await recipientContracts.linageeContract.owner(name), recipientAddress);
});

test('a non-owner cannot take an existing name through registration or transfer', async () => {
  const name = await registerFreshName();
  for (const attempt of [
    () => recipientContracts.linageeContract.reserve(name),
    () => recipientContracts.linageeContract.transfer(name, recipientAddress),
  ]) {
    try {
      await confirm(attempt());
    } catch (error) {
      assert.ok(['UNPREDICTABLE_GAS_LIMIT', 'CALL_EXCEPTION', 'SERVER_ERROR'].includes(error.code));
    }
    assert.equal(await ownerContracts.linageeContract.owner(name), ownerAddress);
  }
});

test('creates a wrapper, transfers custody, mints, transfers the NFT, and unwraps', async () => {
  const name = await registerFreshName();
  await confirm(ownerContracts.wrapperContract.createWrapper(name));
  assert.equal(await ownerContracts.wrapperContract.waitForWrap(name), ownerAddress);

  await confirm(ownerContracts.linageeContract.transfer(name, LNR.WRAPPER_ADDRESS));
  assert.equal(await ownerContracts.linageeContract.owner(name), LNR.WRAPPER_ADDRESS);
  await confirm(ownerContracts.wrapperContract.wrap(name));

  const tokenId = await ownerContracts.wrapperContract.nameToId(name);
  assert.ok(tokenId.gt(0));
  assert.equal(await ownerContracts.wrapperContract.ownerOf(tokenId), ownerAddress);
  await confirm(ownerContracts.wrapperContract.transferFrom(ownerAddress, recipientAddress, tokenId));
  assert.equal(await recipientContracts.wrapperContract.ownerOf(tokenId), recipientAddress);

  await confirm(recipientContracts.wrapperContract.unwrap(tokenId));
  assert.equal(await recipientContracts.linageeContract.owner(name), recipientAddress);
});

test('sets and unsets primary names and controllers, and reads, writes, and deletes text records', async () => {
  const name = await registerFreshName();
  const resolver = ownerContracts.resolverContract;
  await confirm(resolver.setPrimary(name));
  assert.equal(await resolver.primary(ownerAddress), name);
  assert.equal(await resolver.resolve(ethers.utils.parseBytes32String(name) + '.og'), ownerAddress);
  await confirm(resolver.unsetPrimary());
  assert.equal(await resolver.primary(ownerAddress), ethers.constants.HashZero);

  await confirm(resolver.setController(name, recipientAddress));
  assert.equal(await resolver.controller(name), recipientAddress);
  await confirm(recipientContracts.resolverContract.setPrimary(name));
  assert.equal(await resolver.primary(recipientAddress), name);
  await confirm(recipientContracts.resolverContract.unsetPrimary());
  await confirm(resolver.unsetController(name));
  assert.equal(await resolver.controller(name), zero);

  const records = new ethers.Contract(LNR.RESOLVER_ADDRESS, [
    'function setTextRecord(bytes32, string, string)',
    'function getTextRecord(bytes32, string) view returns (string)',
    'function unsetTextRecord(bytes32, string)',
  ], owner);
  assert.equal(await records.getTextRecord(name, 'bio'), '');
  await confirm(records.setTextRecord(name, 'bio', 'Fork integration test'));
  assert.equal(await records.getTextRecord(name, 'bio'), 'Fork integration test');
  await confirm(records.unsetTextRecord(name, 'bio'));
  assert.equal(await records.getTextRecord(name, 'bio'), '');
});

test('a new name owner can replace the previous owner’s uncompleted wrapper claim', async () => {
  const name = await registerFreshName();
  await confirm(ownerContracts.wrapperContract.createWrapper(name));
  await confirm(ownerContracts.linageeContract.transfer(name, recipientAddress));
  assert.equal(await ownerContracts.wrapperContract.waitForWrap(name), ownerAddress);
  await confirm(recipientContracts.wrapperContract.createWrapper(name));
  assert.equal(await recipientContracts.wrapperContract.waitForWrap(name), recipientAddress);
});

test('resolver permissions distinguish owners, controllers and third parties for wrapped and unwrapped names', async () => {
  const name = await registerFreshName();
  const ownerResolver = ownerContracts.resolverContract;
  const controllerResolver = recipientContracts.resolverContract;
  const thirdParty = new LNR(ethers, provider.getSigner(2));
  const [,, stranger] = await provider.listAccounts();
  assert.notEqual(stranger, ownerAddress);
  await confirm(ownerResolver.setController(name, recipientAddress));

  const abi = [
    'function setTextRecord(bytes32, string, string)',
    'function getTextRecord(bytes32, string) view returns (string)',
    'function unsetTextRecord(bytes32, string)',
  ];
  const ownerRecords = new ethers.Contract(LNR.RESOLVER_ADDRESS, abi, owner);
  const controllerRecords = ownerRecords.connect(recipient);
  const strangerRecords = ownerRecords.connect(provider.getSigner(2));

  for (const state of ['unwrapped', 'wrapped']) {
    if (state === 'wrapped') {
      await confirm(ownerContracts.wrapperContract.createWrapper(name));
      await confirm(ownerContracts.linageeContract.transfer(name, LNR.WRAPPER_ADDRESS));
      await confirm(ownerContracts.wrapperContract.wrap(name));
      await assert.rejects(ownerResolver.setController(name, stranger));
      await assert.rejects(ownerResolver.unsetController(name));
      await assert.rejects(ownerResolver.setPrimary(name));
      await assert.rejects(ownerRecords.setTextRecord(name, 'bio', 'wrapped owner'));
    }

    await assert.rejects(controllerResolver.setController(name, stranger));
    await assert.rejects(controllerResolver.unsetController(name));
    await assert.rejects(thirdParty.resolverContract.setPrimary(name));
    await assert.rejects(strangerRecords.setTextRecord(name, 'bio', 'stranger'));
    await confirm(controllerResolver.setPrimary(name));
    assert.equal(await controllerResolver.primary(recipientAddress), name);
    await confirm(controllerResolver.unsetPrimary());
    await confirm(controllerRecords.setTextRecord(name, 'bio', 'controller ' + state));
    assert.equal(await controllerRecords.getTextRecord(name, 'bio'), 'controller ' + state);
    await confirm(controllerRecords.unsetTextRecord(name, 'bio'));
    assert.equal(await ownerRecords.getTextRecord(name, 'bio'), '');
  }

  assert.equal(await ownerResolver.controller(name), recipientAddress);
});
