'use client';

import { createContext, useContext, useMemo } from 'react';
import { ethers } from 'ethers';
import { useAccount, useWalletClient } from 'wagmi';
import { mainnet } from 'wagmi/chains';

const Web3Context = createContext(null);
const publicProvider = new ethers.providers.FallbackProvider([
  new ethers.providers.StaticJsonRpcProvider('https://ethereum-rpc.publicnode.com', 1),
  new ethers.providers.StaticJsonRpcProvider('https://eth.drpc.org', 1),
], 1);

export const useWeb3 = () => useContext(Web3Context);

export function Web3Provider({ children }) {
  const { address, chainId } = useAccount();
  const { data: client } = useWalletClient({ chainId: mainnet.id });
  const signer = useMemo(() => {
    if (chainId !== mainnet.id || !address || !client?.account ||
        address.toLowerCase() !== client.account.address.toLowerCase() || client.chain?.id !== mainnet.id) return null;
    const provider = new ethers.providers.Web3Provider(client.transport, mainnet.id);
    return provider.getSigner(client.account.address);
  }, [address, chainId, client]);

  return (
    <Web3Context.Provider value={{ signer, provider: publicProvider }}>
      {children}
    </Web3Context.Provider>
  );
}
