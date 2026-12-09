'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ethers } from 'ethers';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { IoSearch } from 'react-icons/io5';
import Trie from '@/utils/trie';
import dictionary from '@/utils/dictionary.json';

let trie;

function getSuggestions(value) {
  if (!value || /\s|\./.test(value) || value.startsWith('0x')) return [];
  if (!trie) {
    trie = new Trie();
    dictionary.commonWords.forEach(word => trie.insert(word));
  }
  return trie.find(value.toLowerCase()).sort((a, b) => a.length - b.length).filter(word => word !== value).slice(0, 5);
}

export default function SearchV2({ initialValue = '', initialStyles, styles, stylesList }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const id = useId();
  const [value, setValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState([]);

  function search(event) {
    event.preventDefault();
    const input = value.trim();
    setSuggestions([]);
    if (ethers.utils.isAddress(input)) {
      router.push('/profile/' + input);
      return;
    }
    const label = input.replace(/\.og$/i, '');
    if (label) router.push('/names?' + new URLSearchParams({ search: label }));
  }

  return (
    <div className="search-shell relative z-[300] w-full">
      <form onSubmit={search} className={`search-field flex items-center rounded-xl bg-white focus-within:ring-2 focus-within:ring-inset focus-within:ring-indigo-500 dark:bg-gray-800 ${initialStyles || ''} ${styles || ''}`}>
        <label htmlFor={id} className="sr-only">Search</label>
        <input id={id} className="min-w-0 grow border-0 bg-transparent p-3 focus:outline-none focus:ring-0"
          type="search" placeholder="Search" autoComplete="off" value={value}
          onChange={event => { setValue(event.target.value); setSuggestions(getSuggestions(event.target.value)); }}
          onKeyDown={event => { if (event.key === 'Escape') setSuggestions([]); }} />
        <button type="submit" aria-label="Search" className="p-3"><IoSearch /></button>
      </form>
      <AnimatePresence>
        {suggestions.length > 0 && (
        <motion.ul aria-label="Search suggestions" className={`search-suggestions absolute inset-x-0 top-full origin-top overflow-hidden rounded-b-xl bg-white shadow-lg dark:bg-gray-800 ${stylesList || ''}`}
          initial={{ opacity: 0, scaleY: 0.94 }} animate={{ opacity: 1, scaleY: 1 }} exit={{ opacity: 0, scaleY: 0.94 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}>
          {suggestions.map(word => (
            <li key={word}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-gray-100 focus-visible:bg-indigo-50 dark:hover:bg-gray-700 dark:focus-visible:bg-gray-700"
                onClick={() => { setValue(word); setSuggestions([]); }}>{word}</button>
            </li>
          ))}
        </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
