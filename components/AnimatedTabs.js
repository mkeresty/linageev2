'use client';

import { Tabs, Tab } from '@nextui-org/react';

const tabs = [
  { id: 'names', label: 'Names' },
  { id: 'nfts', label: 'Nfts' },
];

export default function AnimatedTabs({ selected, onSelectionChange }) {
  return (
    <Tabs aria-label="Profile collections" variant="light" selectedKey={selected} onSelectionChange={onSelectionChange}
      classNames={{
        tab: 'min-h-10 px-4',
        tabContent: 'group-data-[selected=true]:text-gray-950 dark:group-data-[selected=true]:text-gray-50',
        cursor: 'bg-gray-200 shadow-none dark:bg-gray-700',
      }}>
      {tabs.map(tab => <Tab key={tab.id} title={tab.label} />)}
    </Tabs>
  );
}
