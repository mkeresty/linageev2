'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FaUser, FaWallet } from 'react-icons/fa';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import { useAccount } from 'wagmi';
import ThemeChanger from '@/components/ThemeChanger';

const links = [
  { label: 'Names', href: '/names' },
  { label: 'Reserve', href: '/reserve' },
  { label: 'About', href: '/about' },
];

export default function NavbarExpandable() {
  const { address, chainId } = useAccount();
  const { open } = useWeb3Modal();
  const [menu, setMenu] = useState(false);

  return (
    <header className="fixed z-[501] w-full rounded-b-2xl bg-white dark:bg-gray-800">
      <nav aria-label="Main navigation" className="flex h-[50px] items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-3 text-xl font-semibold" onClick={() => setMenu(false)}>
          <img src="/lnr_icon_color.svg" className="h-6 sm:h-9" alt="" /> Linagee
        </Link>
        <div className="hidden gap-7 md:flex">
          {links.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </div>
        <div className="flex items-center gap-3">
          <ThemeChanger />
          <button type="button" aria-label={address ? 'Wallet account' : 'Connect wallet'}
            onClick={() => open()}><FaWallet /></button>
          {address && <Link aria-label="Your profile" href={'/profile/' + address}><FaUser /></Link>}
          <button type="button" aria-expanded={menu} aria-controls="mobile-navigation" className="md:hidden"
            onClick={() => setMenu(!menu)}>{menu ? 'Close menu' : 'Menu'}</button>
        </div>
      </nav>
      {address && chainId !== 1 && <p className="px-4 py-2 text-sm" role="status">Switch your wallet to Ethereum Mainnet to send transactions.</p>}
      {menu && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="flex flex-col px-4 pb-3 md:hidden">
          {links.map(link => <Link className="py-2" key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</Link>)}
        </nav>
      )}
    </header>
  );
}
