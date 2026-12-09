import Link from 'next/link';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import { sections } from './topics';

export const metadata = {
  title: 'Documentation | Linagee',
  description: 'Learn about Linagee names, Ethereum contracts, JavaScript packages, and EtherWeb.',
};

export default function DocsIndex() {
  return (
    <main className="mx-auto mt-16 max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      <BreadCrumbComponent paths={[{ name: "Docs" }]} />
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">
          Linagee documentation
        </h1>
        <p className="mt-3 text-base leading-7 text-gray-600 dark:text-gray-300">
          Find and manage an Ethereum name, integrate the registrar in an app, or learn how EtherWeb serves on-chain sites.
        </p>
      </header>
      {sections.map(section => (
        <section key={section.title} className="mt-9">
          <h2 className="mb-4 text-xl font-semibold text-gray-900 dark:text-gray-50">{section.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {section.topics.map(topic => (
              <li key={topic.slug} className="min-w-0">
                <Link href={'/docs/' + topic.slug} className="block h-full rounded-lg border border-gray-200 bg-white p-4 hover:border-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-indigo-400">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-50">{topic.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-gray-600 dark:text-gray-300">{topic.description}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
