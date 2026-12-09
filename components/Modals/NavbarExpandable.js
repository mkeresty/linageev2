'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FiCreditCard, FiMenu, FiUser, FiX } from 'react-icons/fi';
import { useWeb3Modal } from '@web3modal/wagmi/react';
import { useAccount } from 'wagmi';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import ThemeChanger from '@/components/ThemeChanger';

const links = [
  { label: 'Names', href: '/names' },
  { label: 'Reserve', href: '/reserve' },
  { label: 'Docs', href: '/docs' },
];

export default function NavbarExpandable() {
  const { address, chainId } = useAccount();
  const { open } = useWeb3Modal();
  const [menu, setMenu] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <header className="fixed z-[501] w-full rounded-b-2xl bg-white dark:bg-gray-800">
      <nav aria-label="Main navigation" className="grid h-[50px] grid-cols-[1fr_auto] items-center gap-2 px-3 md:grid-cols-[1fr_auto_1fr] md:px-4">
        <Link href="/" className="flex w-fit items-center gap-2 text-lg font-semibold md:text-xl" onClick={() => setMenu(false)}>
          <img src="/lnr_icon_color.svg" className="h-5 w-5 object-contain" alt="" /> Linagee
        </Link>
        <div className="hidden gap-7 md:flex">
          {links.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </div>
        <div className="flex items-center justify-self-end">
          <ThemeChanger />
          <button type="button" aria-label={address ? 'Wallet account' : 'Connect wallet'} className="nav-icon"
            onClick={() => open()}><FiCreditCard aria-hidden="true" size={20} /></button>
          {address && <Link className="nav-icon" aria-label="Your profile" href={'/profile/' + address}><FiUser aria-hidden="true" size={20} /></Link>}
          <button type="button" aria-label={menu ? 'Close menu' : 'Menu'} aria-expanded={menu} aria-controls="mobile-navigation" className="nav-icon md:hidden"
            onClick={() => setMenu(!menu)}>{menu ? <FiX aria-hidden="true" size={20} /> : <FiMenu aria-hidden="true" size={20} />}</button>
        </div>
      </nav>
      {address && chainId !== 1 && <p className="px-4 py-2 text-sm" role="status">Switch your wallet to Ethereum Mainnet to send transactions.</p>}
      <AnimatePresence>
        {menu && (
          <motion.nav id="mobile-navigation" aria-label="Mobile navigation" className="flex origin-top flex-col px-4 pb-3 md:hidden"
            initial={{ opacity: 0, scaleY: 0.94 }} animate={{ opacity: 1, scaleY: 1 }} exit={{ opacity: 0, scaleY: 0.94 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}>
            {links.map(link => <Link className="py-2" key={link.href} href={link.href} onClick={() => setMenu(false)}>{link.label}</Link>)}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
