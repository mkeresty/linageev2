const { test, expect } = require('./coverage/fixture.cjs');
const { randomBytes } = require('node:crypto');
const { ethers } = require('ethers');
const LNR = require('../utils/lnrethers.js');
const { startFork } = require('./chain/fork.cjs');

let fork;
let accounts;
let contracts;

const freshName = () => 'v2-ui-' + randomBytes(6).toString('hex');
const bytes = text => ethers.utils.formatBytes32String(text);

test.beforeAll(async ({}, worker) => {
  fork = await startFork(Number(process.env.ANVIL_WALLET_TEST_PORT || 3824) + worker.parallelIndex, 1);
  accounts = await fork.provider.listAccounts();
  contracts = new LNR(ethers, fork.provider.getSigner(0));
});

test.afterAll(async () => { await fork?.stop(); });

async function mockWallet(page, accountIndex = 0) {
  const account = accounts[accountIndex];
  let rejectNext = false;
  const failedReads = new Set();
  const transactions = [];
  await page.exposeBinding('forkWalletRequest', async (_, { method, params }) => {
    if (method === 'eth_sendTransaction' && rejectNext) {
      rejectNext = false;
      return { error: { code: 4001, message: 'User rejected the request' } };
    }
    try {
      const result = await fork.provider.send(method, params);
      if (method === 'eth_sendTransaction') transactions.push(result);
      return { result };
    } catch (error) {
      return { error: { message: error.error?.message || error.message, code: error.error?.code || -32000 } };
    }
  });
  await page.addInitScript(({ account }) => {
    const listeners = new Map();
    let connected = sessionStorage.getItem('fork-wallet-connected') === 'yes';
    let chainId = '0x1';
    let selectedAccount = sessionStorage.getItem('fork-wallet-account') || account;
    window.forkWalletChangeAccount = value => {
      selectedAccount = value;
      sessionStorage.setItem('fork-wallet-account', value);
      listeners.get('accountsChanged')?.forEach(listener => listener([value]));
    };
    window.forkWalletChangeChain = value => {
      chainId = value;
      listeners.get('chainChanged')?.forEach(listener => listener(value));
    };
    const provider = {
      on(event, listener) {
        const group = listeners.get(event) || new Set();
        group.add(listener);
        listeners.set(event, group);
      },
      removeListener(event, listener) { listeners.get(event)?.delete(listener); },
      async request({ method, params = [] }) {
        if (method === 'eth_requestAccounts' || method === 'wallet_requestPermissions') {
          connected = true;
          sessionStorage.setItem('fork-wallet-connected', 'yes');
          if (method === 'wallet_requestPermissions') {
            return [{ parentCapability: 'eth_accounts', caveats: [{ type: 'restrictReturnedAccounts', value: [selectedAccount] }] }];
          }
          return [selectedAccount];
        }
        if (method === 'eth_accounts') return connected ? [selectedAccount] : [];
        if (method === 'eth_chainId') return chainId;
        if (method === 'wallet_switchEthereumChain') {
          window.forkWalletChangeChain(params[0].chainId);
          return null;
        }
        const response = await window.forkWalletRequest({ method, params });
        if (response.error) throw Object.assign(new Error(response.error.message), { code: response.error.code });
        return response.result;
      },
    };
    Object.defineProperty(window, 'ethereum', { value: provider });
    const info = Object.freeze({
      uuid: '748c9ce3-b946-4600-a874-b59b1e2e3024',
      name: 'Fork test wallet',
      icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
      rdns: 'example.fork.wallet',
    });
    function announce() { window.dispatchEvent(new CustomEvent('eip6963:announceProvider', { detail: { info, provider } })); }
    window.addEventListener('eip6963:requestProvider', announce);
    announce();
  }, { account });

  await page.route(/^https:\/\/(ethereum-rpc\.publicnode\.com|eth\.drpc\.org)\//, async route => {
    const { id, method, params } = route.request().postDataJSON();
    const reply = { jsonrpc: '2.0', id };
    if (method === 'eth_call' && failedReads.has(params[0].data.slice(0, 10))) {
      reply.error = { code: -32000, message: 'Fixture RPC outage' };
      await route.fulfill({ json: reply });
      return;
    }
    try { reply.result = await fork.provider.send(method, params); }
    catch (error) { reply.error = { code: error.error?.code || -32000, message: error.error?.message || error.message }; }
    await route.fulfill({ json: reply });
  });

  return {
    transactions,
    reject: () => { rejectNext = true; },
    failRead: signature => failedReads.add(ethers.utils.id(signature).slice(0, 10)),
    recoverRead: signature => failedReads.delete(ethers.utils.id(signature).slice(0, 10)),
  };
}

async function connect(page, button = 'Connect wallet') {
  await page.getByRole('button', { name: button, exact: true }).click();
  const provider = page.getByText('Fork test wallet', { exact: true });
  await provider.click({ timeout: 12_000 });
  await expect(page.getByRole('link', { name: 'Your profile' })).toBeVisible();
}

async function openActions(page, name, button) {
  await page.goto('/name/' + bytes(name));
  await page.getByRole('button', { name: 'Name actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Name actions' });
  await dialog.getByRole('button', { name: button, exact: true }).click();
  return dialog;
}

test('wallet connection, rejected and successful registration, and unwrapped transfer use the fork', async ({ page }) => {
  const wallet = await mockWallet(page);
  const name = freshName();
  await page.goto('/reserve');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('button', { name: 'Check availability' }).click();
  await connect(page, 'Connect wallet to register');
  const register = page.getByRole('button', { name: 'Register', exact: true });
  await expect(register).toBeEnabled();
  await page.evaluate(() => window.forkWalletChangeChain('0x89'));
  await expect(page.getByText('Switch your wallet to Ethereum Mainnet to send transactions.')).toBeVisible();
  await expect(register).toHaveCount(0);
  const network = page.getByRole('alertdialog');
  await network.getByRole('button', { name: /^Ethereum(?: Ethereum)?$/ }).click();
  await expect(network).not.toBeVisible();
  await expect(register).toBeEnabled();
  wallet.reject();
  await register.click();
  await expect(page.getByText('Transaction declined in your wallet.')).toBeVisible();
  expect(await contracts.linageeContract.owner(bytes(name))).toBe(ethers.constants.AddressZero);
  await register.click();
  await expect(page.getByRole('status').filter({ hasText: 'registered.' })).toBeVisible();
  expect(await contracts.linageeContract.owner(bytes(name))).toBe(accounts[0]);

  const dialog = await openActions(page, name, 'Transfer');
  await dialog.getByLabel('Recipient address or .og name').fill(accounts[1]);
  await dialog.getByRole('button', { name: 'Send transfer' }).click();
  await expect.poll(() => contracts.linageeContract.owner(bytes(name))).toBe(accounts[1]);
});

test('wallet UI creates a wrapper, transfers custody, wraps and unwraps on the fork', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);

  const dialog = await openActions(page, label, 'Wrapping');
  await dialog.getByRole('button', { name: 'Create wrapper' }).click();
  await expect.poll(() => contracts.wrapperContract.waitForWrap(name)).toBe(accounts[0]);
  await expect(dialog.getByRole('button', { name: 'Create wrapper' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Transfer to wrapper' }).click();
  await expect.poll(() => contracts.linageeContract.owner(name)).toBe(LNR.WRAPPER_ADDRESS);
  await expect(dialog.getByRole('button', { name: 'Unwrap name' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Wrap name', exact: true }).click();
  await expect.poll(async () => (await contracts.wrapperContract.nameToId(name)).gt(0)).toBe(true);
  const tokenId = await contracts.wrapperContract.nameToId(name);
  expect(await contracts.wrapperContract.ownerOf(tokenId)).toBe(accounts[0]);
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByRole('button', { name: 'Resolving' })).toBeDisabled();
  await expect(dialog.getByText('Only the resolver controller can edit resolution while this name is wrapped.', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Records' }).click();
  await expect(dialog.getByLabel('Record value')).toHaveAttribute('readonly', '');
  await dialog.getByRole('button', { name: 'Back' }).click();
  await dialog.getByRole('button', { name: 'Wrapping' }).click();
  await dialog.getByRole('button', { name: 'Unwrap name' }).click();
  await expect.poll(() => contracts.linageeContract.owner(name)).toBe(accounts[0]);

  await dialog.getByRole('button', { name: 'Back' }).click();
  await dialog.getByRole('button', { name: 'Resolving' }).click();
  await dialog.getByLabel('Controller address').fill(accounts[0]);
  await dialog.getByRole('button', { name: 'Set controller', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.controller(name)).toBe(accounts[0]);
  await dialog.getByRole('button', { name: 'Back' }).click();
  await dialog.getByRole('button', { name: 'Wrapping' }).click();
  for (const step of ['Create wrapper', 'Transfer to wrapper', 'Wrap name']) {
    await dialog.getByRole('button', { name: step, exact: true }).click();
  }
  await expect(dialog.getByRole('button', { name: 'Unwrap name' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog.getByRole('button', { name: 'Resolving' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Resolving' }).click();
  await dialog.getByRole('button', { name: 'Set primary name', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.primary(accounts[0])).toBe(name);
});

for (const wrapping of ['unwrapped', 'wrapped']) {
  for (const recipientType of ['address', '.og name', 'bare name']) {
    test(`transfers ${wrapping} names to an Ethereum ${recipientType} through the wallet UI`, async ({ page }) => {
      const label = freshName();
      const name = bytes(label);
      await (await contracts.linageeContract.reserve(name)).wait();

      let tokenId;
      if (wrapping === 'wrapped') {
        await (await contracts.wrapperContract.createWrapper(name)).wait();
        await (await contracts.linageeContract.transfer(name, LNR.WRAPPER_ADDRESS)).wait();
        await (await contracts.wrapperContract.wrap(name)).wait();
        tokenId = await contracts.wrapperContract.nameToId(name);
      }
      const readOwner = () => tokenId ? contracts.wrapperContract.ownerOf(tokenId) : contracts.linageeContract.owner(name);
      let recipient = accounts[1];
      if (recipientType !== 'address') {
        const label = freshName();
        const recipientContracts = new LNR(ethers, fork.provider.getSigner(1));
        await (await recipientContracts.linageeContract.reserve(bytes(label))).wait();
        await (await recipientContracts.resolverContract.setPrimary(bytes(label))).wait();
        recipient = recipientType === 'bare name' ? label : label + '.og';
      }

      await mockWallet(page);
      await page.goto('/name/' + name);
      await connect(page);

      const dialog = await openActions(page, label, 'Transfer');
      const input = dialog.getByLabel('Recipient address or .og name');
      const submit = dialog.getByRole('button', { name: 'Send transfer' });
      for (const invalid of [ethers.constants.AddressZero, LNR.WRAPPER_ADDRESS, freshName() + '.og', 'not.valid.og']) {
        await input.fill(invalid);
        await submit.click();
        await expect(page.getByText(/Enter a valid recipient address/).first()).toBeVisible();
        await expect(submit).toBeEnabled();
        expect(await readOwner()).toBe(accounts[0]);
      }
      await input.fill(recipient);
      await submit.click();
      await expect.poll(readOwner).toBe(accounts[1]);
      if (tokenId) expect(await contracts.linageeContract.owner(name)).toBe(LNR.WRAPPER_ADDRESS);
    });
  }
}

test('non-owners cannot manage, wrap or transfer a name through the UI', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();

  await mockWallet(page, 1);
  await page.goto('/name/' + name);
  await connect(page);
  await page.getByRole('button', { name: 'Name actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Name actions' });
  await expect(dialog.getByRole('button', { name: 'Transfer' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Wrapping' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Resolving' })).toBeDisabled();
  expect(await contracts.linageeContract.owner(name)).toBe(accounts[0]);
});

for (const wrapping of ['unwrapped', 'wrapped']) {
  test(`the controller of a ${wrapping} name can manage primary and text records without owner controls`, async ({ page }) => {
    const label = freshName();
    const name = bytes(label);
    await (await contracts.linageeContract.reserve(name)).wait();
    await (await contracts.resolverContract.setController(name, accounts[1])).wait();
    if (wrapping === 'wrapped') {
      await (await contracts.wrapperContract.createWrapper(name)).wait();
      await (await contracts.linageeContract.transfer(name, LNR.WRAPPER_ADDRESS)).wait();
      await (await contracts.wrapperContract.wrap(name)).wait();
    }

    await mockWallet(page, 1);
    await page.goto('/name/' + name);
    await connect(page);
    await page.getByRole('button', { name: 'Name actions' }).click();
    const dialog = page.getByRole('dialog', { name: 'Name actions' });
    await expect(dialog.getByRole('button', { name: 'Transfer' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Wrapping' })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Resolving' }).click();
    await expect(dialog.getByRole('button', { name: 'Set controller' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Set primary name', exact: true }).click();
    await expect.poll(() => contracts.resolverContract.primary(accounts[1])).toBe(name);
    await dialog.getByRole('button', { name: 'Unset primary name' }).click();
    await expect.poll(() => contracts.resolverContract.primary(accounts[1])).toBe(ethers.constants.HashZero);
    await dialog.getByRole('button', { name: 'Back' }).click();
    await dialog.getByRole('button', { name: 'Records' }).click();
    await dialog.getByLabel('Record key').fill('bio');
    await dialog.getByLabel('Record value').fill('Delegated text record');
    await dialog.getByRole('button', { name: 'Save record' }).click();
    await expect(dialog.getByText('Record saved.')).toBeVisible();
    const records = new ethers.Contract(LNR.RESOLVER_ADDRESS, [
      'function getTextRecord(bytes32,string) view returns (string)',
    ], fork.provider);
    expect(await records.getTextRecord(name, 'bio')).toBe('Delegated text record');
    await dialog.getByRole('button', { name: 'Delete record' }).click();
    await expect(dialog.getByText('Record deleted.')).toBeVisible();
    expect(await records.getTextRecord(name, 'bio')).toBe('');
  });
}

test('wallet UI edits primary name, controller and text records on the fork', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);

  let dialog = await openActions(page, label, 'Resolving');
  await dialog.getByRole('button', { name: 'Set primary name', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.primary(accounts[0])).toBe(name);
  await dialog.getByRole('button', { name: 'Unset primary name', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.primary(accounts[0])).toBe(ethers.constants.HashZero);

  await dialog.getByLabel('Controller address').fill(accounts[1]);
  await dialog.getByRole('button', { name: 'Set controller', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.controller(name)).toBe(accounts[1]);
  await dialog.getByRole('button', { name: 'Unset controller', exact: true }).click();
  await expect.poll(() => contracts.resolverContract.controller(name)).toBe(ethers.constants.AddressZero);

  dialog = await openActions(page, label, 'Records');
  await dialog.getByLabel('Record key').fill('bio');
  await dialog.getByLabel('Record value').fill('Browser-fork text record');
  await dialog.getByRole('button', { name: 'Save record' }).click();
  await expect(dialog.getByText('Record saved.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Read record' }).click();
  await expect(dialog.getByLabel('Record value')).toHaveValue('Browser-fork text record');
  await dialog.getByRole('button', { name: 'Delete record' }).click();
  await expect(dialog.getByText('Record deleted.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Read record' }).click();
  await expect(dialog.getByText('No record set.')).toBeVisible();
});

test('registering a name that changed owners after lookup stops before wallet submission', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  const recipient = new LNR(ethers, fork.provider.getSigner(1));
  await mockWallet(page);
  await page.goto('/reserve');
  await connect(page);
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(label);
  await page.getByRole('button', { name: 'Check availability' }).click();
  const register = page.getByRole('button', { name: 'Register', exact: true });
  await expect(register).toBeEnabled();
  await (await recipient.linageeContract.reserve(name)).wait();
  const signerNonce = await fork.provider.getTransactionCount(accounts[0]);
  await register.click();
  await expect(page.getByRole('status').filter({ hasText: 'Name is taken.' }).and(page.locator('form p'))).toBeVisible();
  expect(await contracts.linageeContract.owner(name)).toBe(accounts[1]);
  expect(await fork.provider.getTransactionCount(accounts[0])).toBe(signerNonce);
});

test('the new owner can replace an old wrapper claim left by an unwrapped transfer', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await (await contracts.wrapperContract.createWrapper(name)).wait();
  await (await contracts.linageeContract.transfer(name, accounts[1])).wait();
  expect(await contracts.wrapperContract.waitForWrap(name)).toBe(accounts[0]);

  await mockWallet(page, 1);
  await page.goto('/name/' + name);
  await connect(page);
  const dialog = await openActions(page, label, 'Wrapping');
  await dialog.getByRole('button', { name: 'Create wrapper' }).click();
  await expect.poll(() => contracts.wrapperContract.waitForWrap(name)).toBe(accounts[1]);
  await expect(dialog.getByRole('button', { name: 'Transfer to wrapper' })).toBeEnabled();
});

test('a name already in wrapper custody cannot use the regular transfer flow', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await (await contracts.wrapperContract.createWrapper(name)).wait();
  await (await contracts.linageeContract.transfer(name, LNR.WRAPPER_ADDRESS)).wait();

  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);
  const dialog = await openActions(page, label, 'Transfer');
  await dialog.getByLabel('Recipient address or .og name').fill(accounts[1]);
  const nonce = await fork.provider.getTransactionCount(accounts[0]);
  await dialog.getByRole('button', { name: 'Send transfer' }).click();
  await expect(page.getByText('Finalize wrapping before transferring this name.')).toBeVisible();
  expect(await contracts.linageeContract.owner(name)).toBe(LNR.WRAPPER_ADDRESS);
  expect(await fork.provider.getTransactionCount(accounts[0])).toBe(nonce);
});

test('transfer dismisses a stale owner action after another transaction moves the name', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();

  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);
  const dialog = await openActions(page, label, 'Transfer');
  await (await contracts.linageeContract.transfer(name, accounts[1])).wait();
  const nonce = await fork.provider.getTransactionCount(accounts[0]);
  await dialog.getByLabel('Recipient address or .og name').fill(accounts[2]);
  await dialog.getByRole('button', { name: 'Send transfer' }).click();
  await expect(page.getByText('You no longer own this name.')).toBeVisible();
  expect(await contracts.linageeContract.owner(name)).toBe(accounts[1]);
  expect(await fork.provider.getTransactionCount(accounts[0])).toBe(nonce);
});

test('owner controls report wrapping and resolver outages and recover when reopened', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  const wallet = await mockWallet(page);
  wallet.failRead('waitForWrap(bytes32)');
  wallet.failRead('primary(address)');
  await page.goto('/name/' + name);
  await connect(page);

  const dialog = await openActions(page, label, 'Wrapping');
  await expect(dialog.getByText('Could not load wrapping status.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Create wrapper' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Back' }).click();
  wallet.recoverRead('waitForWrap(bytes32)');
  await dialog.getByRole('button', { name: 'Wrapping' }).click();
  await expect(dialog.getByRole('button', { name: 'Create wrapper' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await dialog.getByRole('button', { name: 'Resolving' }).click();
  await expect(dialog.getByText('Could not check your primary name.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Set primary name' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Back' }).click();
  wallet.recoverRead('primary(address)');
  await dialog.getByRole('button', { name: 'Resolving' }).click();
  await expect(dialog.getByRole('button', { name: 'Set primary name' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Close name actions', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', { name: 'Name actions' }).click();
  await expect(dialog.getByRole('button', { name: 'Records', exact: true })).toBeVisible();
});

test('switching from an owner to a different wallet account clears action input and write access', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);

  const dialog = await openActions(page, label, 'Records');
  await dialog.getByLabel('Record key').fill('bio');
  await dialog.getByLabel('Record value').fill('Unsaved owner draft');
  await expect(dialog.getByRole('button', { name: 'Save record' })).toBeEnabled();
  await page.evaluate(address => window.forkWalletChangeAccount(address), accounts[1]);
  await expect(page.getByRole('link', { name: 'Your profile' })).toHaveAttribute('href', new RegExp(accounts[1], 'i'));
  await expect(dialog.getByRole('button', { name: 'Save record' })).toHaveCount(0);
  await expect(dialog.getByLabel('Record value')).toHaveValue('');
  await expect(dialog.getByLabel('Record value')).toHaveAttribute('readonly', '');
});

test('wrapping rechecks the current step before submitting a transaction', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);

  const dialog = await openActions(page, label, 'Wrapping');
  const create = dialog.getByRole('button', { name: 'Create wrapper' });
  await expect(create).toBeEnabled();
  await (await contracts.wrapperContract.createWrapper(name)).wait();
  const nonce = await fork.provider.getTransactionCount(accounts[0]);
  await create.click();
  await expect(page.getByText('Wrapping status changed. Refresh and try again.')).toBeVisible();
  expect(await fork.provider.getTransactionCount(accounts[0])).toBe(nonce);
  expect(await contracts.linageeContract.owner(name)).toBe(accounts[0]);
});

test('account changes withdraw each restricted name-action panel from the former owner', async ({ page }) => {
  const label = freshName();
  const name = bytes(label);
  await (await contracts.linageeContract.reserve(name)).wait();
  await mockWallet(page);
  await page.goto('/name/' + name);
  await connect(page);
  await page.getByRole('button', { name: 'Name actions' }).click();

  const dialog = page.getByRole('dialog', { name: 'Name actions' });
  for (const [action, control] of [
    ['Wrapping', dialog.getByRole('button', { name: 'Create wrapper' })],
    ['Transfer', dialog.getByLabel('Recipient address or .og name')],
    ['Resolving', dialog.getByLabel('Controller address')],
  ]) {
    await dialog.getByRole('button', { name: action, exact: true }).click();
    await expect(control).toBeVisible();
    await page.evaluate(address => window.forkWalletChangeAccount(address), accounts[1]);
    await expect(page.getByRole('link', { name: 'Your profile' })).toHaveAttribute('href', new RegExp(accounts[1], 'i'));
    await expect(control).toHaveCount(0);
    await page.evaluate(address => window.forkWalletChangeAccount(address), accounts[0]);
    await expect(control).toBeVisible();
    await dialog.getByRole('button', { name: 'Back' }).click();
  }
  expect(await contracts.linageeContract.owner(name)).toBe(accounts[0]);
});

async function mineBrowserWrite(wallet, button, signerAddress) {
  const index = wallet.transactions.length;
  await button.click();
  await expect.poll(() => wallet.transactions.length).toBe(index + 1);
  const receipt = await fork.provider.waitForTransaction(wallet.transactions[index]);
  expect(receipt.status).toBe(1);
  expect(receipt.from).toBe(signerAddress);
}

async function switchBrowserAccount(page, account) {
  await page.evaluate(address => window.forkWalletChangeAccount(address), account);
  await expect(page.getByRole('link', { name: 'Your profile' })).toHaveAttribute('href', new RegExp(account, 'i'));
}

async function registerInBrowser(page, wallet, label, account, connectWallet = false) {
  await page.goto('/reserve');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(label);
  await page.getByRole('button', { name: 'Check availability' }).click();
  const registrationStatus = page.locator('form').getByRole('status');
  await expect(registrationStatus).toHaveText('Name is available.');
  if (connectWallet) await connect(page, 'Connect wallet to register');
  await mineBrowserWrite(wallet, page.getByRole('button', { name: 'Register', exact: true }), account);
  await expect(registrationStatus).toHaveText(label + '.og registered.');
  expect(await contracts.linageeContract.owner(bytes(label))).toBe(account);
}

async function chooseNameAction(page, action) {
  await page.getByRole('button', { name: 'Name actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Name actions' });
  await dialog.getByRole('button', { name: action, exact: true }).click();
  return dialog;
}

async function closeNameAction(dialog) {
  await dialog.getByRole('button', { name: 'Close name actions' }).click();
  await expect(dialog).toBeHidden();
}

async function setPrimaryInBrowser(page, wallet, label, account) {
  const dialog = await chooseNameAction(page, 'Resolving');
  await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Set primary name', exact: true }), account);
  await expect(dialog.getByRole('button', { name: 'Unset primary name' })).toBeVisible();
  await closeNameAction(dialog);
  await verifyBrowserResolution(page, label, account);
}

async function verifyBrowserResolution(page, label, account) {
  expect(await contracts.resolverContract.primary(account)).toBe(bytes(label));
  expect(await contracts.resolverContract.resolve(label + '.og')).toBe(account);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Copy primary' })).toHaveAttribute('title', account);
}

async function checkPostTransfer(page, wallet, label, { sender, recipient, controller, wrapped }) {
  const name = bytes(label);
  const resolverAccount = wrapped ? controller : recipient;

  await test.step('Post-transfer access for former and new owners', async () => {
    const senderNonce = await fork.provider.getTransactionCount(sender);
    const dialog = page.getByRole('dialog', { name: 'Name actions' });
    await page.getByRole('button', { name: 'Name actions' }).click();
    for (const action of ['Wrapping', 'Transfer', 'Resolving']) {
      await expect(dialog.getByRole('button', { name: action, exact: true })).toBeDisabled();
    }
    await dialog.getByRole('button', { name: 'Records', exact: true }).click();
    await expect(dialog.getByLabel('Record value')).toHaveAttribute('readonly', '');
    await closeNameAction(dialog);
    expect(await fork.provider.getTransactionCount(sender)).toBe(senderNonce);

    await switchBrowserAccount(page, recipient);
    await page.getByRole('button', { name: 'Name actions' }).click();
    for (const action of ['Wrapping', 'Transfer']) {
      await expect(dialog.getByRole('button', { name: action, exact: true })).toBeEnabled();
    }
    const resolving = dialog.getByRole('button', { name: 'Resolving', exact: true });
    if (wrapped) {
      await expect(resolving).toBeDisabled();
    } else {
      const previousController = await contracts.resolverContract.controller(name);
      const nextController = previousController === controller ? sender : controller;
      await resolving.click();
      await dialog.getByLabel('Controller address').fill(nextController);
      await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Set controller', exact: true }), recipient);
      expect(await contracts.resolverContract.controller(name)).toBe(nextController);
      await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Unset controller', exact: true }), recipient);
      expect(await contracts.resolverContract.controller(name)).toBe(ethers.constants.AddressZero);
    }
    await closeNameAction(dialog);
  });

  if (wrapped) await switchBrowserAccount(page, controller);

  await test.step('Post-transfer forward and reverse resolution', async () => {
    const wasPrimary = await contracts.resolverContract.primary(resolverAccount) === name;
    if (wasPrimary) {
      await verifyBrowserResolution(page, label, resolverAccount);
    } else {
      await setPrimaryInBrowser(page, wallet, label, resolverAccount);
      const dialog = await chooseNameAction(page, 'Resolving');
      await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Unset primary name' }), resolverAccount);
      await expect(dialog.getByRole('button', { name: 'Set primary name', exact: true })).toBeVisible();
      expect(await contracts.resolverContract.primary(resolverAccount)).toBe(ethers.constants.HashZero);
      await closeNameAction(dialog);
    }
  });

  await test.step('Post-transfer text record create, read, update and delete', async () => {
    const dialog = await chooseNameAction(page, 'Records');
    const records = new ethers.Contract(LNR.RESOLVER_ADDRESS, [
      'function getTextRecord(bytes32,string) view returns (string)',
    ], fork.provider);
    await dialog.getByLabel('Record key').fill('bio');
    const value = dialog.getByLabel('Record value');
    for (const text of ['After transfer', 'Updated after transfer']) {
      await value.fill(text);
      await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Save record' }), resolverAccount);
      await value.fill('');
      await dialog.getByRole('button', { name: 'Read record' }).click();
      await expect(value).toHaveValue(text);
      expect(await records.getTextRecord(name, 'bio')).toBe(text);
    }
    await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Delete record' }), resolverAccount);
    await dialog.getByRole('button', { name: 'Read record' }).click();
    await expect(dialog.getByText('No record set.')).toBeVisible();
    expect(await records.getTextRecord(name, 'bio')).toBe('');
    await closeNameAction(dialog);
  });

  if (wrapped) await switchBrowserAccount(page, recipient);
}

// Insert transfer and resolution at every position while preserving wrap before unwrap.
function lifecycleOrders() {
  const orders = [];
  for (let transferIndex = 0; transferIndex < 3; transferIndex++) {
    const withTransfer = ['wrap', 'unwrap'];
    withTransfer.splice(transferIndex, 0, 'transfer');
    for (let resolveIndex = 0; resolveIndex < 4; resolveIndex++) {
      const order = [...withTransfer];
      order.splice(resolveIndex, 0, 'resolve');
      orders.push(order);
    }
  }
  return orders;
}

test.describe('browser name lifecycle', () => {
  test.describe.configure({ mode: 'parallel', timeout: 90_000 });

  for (const order of lifecycleOrders()) {
    for (const recipientType of ['address', '.og name', 'bare name']) {
      test(`register → ${order.join(' → ')} using ${recipientType}`, async ({ page }) => {
        const [originalOwner, recipient, controller] = accounts;
        const wallet = await mockWallet(page);
        const label = freshName();
        const name = bytes(label);
        let owner = originalOwner;
        let tokenId = null;
        let recipientInput = recipient;
        const needsDelegate = ['resolve', 'transfer'].some(action =>
          order.indexOf('wrap') < order.indexOf(action) && order.indexOf(action) < order.indexOf('unwrap'));

        await test.step('Register through the website', async () => {
          await registerInBrowser(page, wallet, label, originalOwner, true);
        });

        if (recipientType !== 'address') {
          await test.step('Register and configure the recipient name through the website', async () => {
            const recipientLabel = freshName();
            await switchBrowserAccount(page, recipient);
            await registerInBrowser(page, wallet, recipientLabel, recipient);
            await page.goto('/name/' + bytes(recipientLabel));
            await setPrimaryInBrowser(page, wallet, recipientLabel, recipient);
            recipientInput = recipientType === '.og name' ? recipientLabel + '.og' : recipientLabel;
            await switchBrowserAccount(page, originalOwner);
          });
        }

        await page.goto('/name/' + name);
        const assertOwner = async () => {
          if (tokenId) {
            expect(await contracts.linageeContract.owner(name)).toBe(LNR.WRAPPER_ADDRESS);
            expect(await contracts.wrapperContract.ownerOf(tokenId)).toBe(owner);
          } else {
            expect(await contracts.linageeContract.owner(name)).toBe(owner);
          }
          await expect(page.getByRole('button', { name: 'Copy owner' })).toHaveAttribute('title', owner);
          await expect(page.getByText(tokenId ? 'Wrapped' : 'Unwrapped', { exact: true })).toBeVisible();
        };
        await assertOwner();

        for (const action of order) {
          await test.step(action, async () => {
            switch (action) {
              case 'wrap': {
                if (needsDelegate) {
                  const resolving = await chooseNameAction(page, 'Resolving');
                  await resolving.getByLabel('Controller address').fill(controller);
                  await mineBrowserWrite(wallet, resolving.getByRole('button', { name: 'Set controller' }), owner);
                  await expect(resolving.getByRole('button', { name: 'Unset controller' })).toBeVisible();
                  expect(await contracts.resolverContract.controller(name)).toBe(controller);
                  await closeNameAction(resolving);
                }
                const dialog = await chooseNameAction(page, 'Wrapping');
                await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Create wrapper' }), owner);
                expect(await contracts.wrapperContract.waitForWrap(name)).toBe(owner);
                await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Transfer to wrapper' }), owner);
                expect(await contracts.linageeContract.owner(name)).toBe(LNR.WRAPPER_ADDRESS);
                await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Wrap name', exact: true }), owner);
                tokenId = await contracts.wrapperContract.nameToId(name);
                expect(tokenId.gt(0)).toBe(true);
                await closeNameAction(dialog);
                break;
              }
              case 'transfer': {
                const dialog = await chooseNameAction(page, 'Transfer');
                await dialog.getByLabel('Recipient address or .og name').fill(recipientInput);
                await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Send transfer' }), owner);
                await closeNameAction(dialog);
                await checkPostTransfer(page, wallet, label, { sender: owner, recipient, controller, wrapped: !!tokenId });
                owner = recipient;
                break;
              }
              case 'resolve': {
                const resolverAccount = tokenId ? controller : owner;
                if (tokenId) await switchBrowserAccount(page, resolverAccount);
                await setPrimaryInBrowser(page, wallet, label, resolverAccount);
                if (tokenId) await switchBrowserAccount(page, owner);
                break;
              }
              case 'unwrap': {
                const dialog = await chooseNameAction(page, 'Wrapping');
                await mineBrowserWrite(wallet, dialog.getByRole('button', { name: 'Unwrap name' }), owner);
                tokenId = null;
                await closeNameAction(dialog);
                break;
              }
            }
            await assertOwner();
          });
        }

        expect(await contracts.linageeContract.owner(name)).toBe(recipient);
      });
    }
  }
});
