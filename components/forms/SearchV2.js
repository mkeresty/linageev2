'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ethers } from 'ethers';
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
    <div className="relative z-[300] w-full">
      <form onSubmit={search} className={`flex items-center rounded-xl bg-white dark:bg-gray-800 ${initialStyles || ''} ${styles || ''}`}>
        <label htmlFor={id} className="sr-only">Search</label>
        <input id={id} className="min-w-0 grow rounded-xl border-0 bg-transparent p-3"
          type="search" placeholder="Search" autoComplete="off" value={value}
          onChange={event => { setValue(event.target.value); setSuggestions(getSuggestions(event.target.value)); }}
          onKeyDown={event => { if (event.key === 'Escape') setSuggestions([]); }} />
        <button type="submit" aria-label="Search" className="p-3"><IoSearch /></button>
      </form>
      {suggestions.length > 0 && (
        <ul aria-label="Search suggestions" className={`absolute w-full rounded-b-xl bg-white shadow-lg dark:bg-gray-800 ${stylesList || ''}`}>
          {suggestions.map(word => (
            <li key={word}>
              <button type="button" className="w-full p-2 text-left"
                onClick={() => { setValue(word); setSuggestions([]); }}>{word}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
