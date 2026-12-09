const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { ethers } = require('ethers');

async function startFork(port, chainId = 31337) {
  const provider = new ethers.providers.StaticJsonRpcProvider('http://127.0.0.1:' + port, chainId);
  const source = process.env.MAINNET_FORK_RPC_URL || 'https://ethereum-rpc.publicnode.com';
  const args = ['--host', '127.0.0.1', '--port', String(port), '--fork-url', source, '--chain-id', String(chainId),
    '--accounts', '3', '--silent'];
  if (process.env.MAINNET_FORK_BLOCK) args.push('--fork-block-number', process.env.MAINNET_FORK_BLOCK);
  const node = spawn('anvil', args, { stdio: 'ignore' });
  const startError = new Promise((_, reject) => node.once('error', reject));

  async function stop() {
    if (node.pid && node.exitCode == null) {
      node.kill('SIGTERM');
      await once(node, 'exit');
    }
  }

  try {
    await Promise.race([startError, (async () => {
      for (let attempt = 0; attempt < 40; attempt++) {
        if (node.exitCode != null) throw new Error('Anvil exited before starting. Check the fork RPC and port.');
        try {
          const nodeInfo = await provider.send('anvil_nodeInfo', []);
          const accounts = await provider.listAccounts();
          if (accounts.length === 3 && Number(await provider.send('eth_chainId', [])) === chainId && nodeInfo) return;
        } catch {
          await delay(500);
        }
      }
      throw new Error('Could not start the localhost Anvil mainnet fork.');
    })()]);
    return { provider, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}

module.exports = { startFork };
