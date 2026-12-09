import Link from 'next/link';
import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { sections, topics } from './topics';

const markdownComponents = {
  table: ({ children }) => (
    <div role="region" aria-label="Reference table" tabIndex={0} className="my-6 overflow-x-auto rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
      <table className="!my-0 min-w-[34rem] [overflow-wrap:normal] [&_code]:[overflow-wrap:anywhere]">{children}</table>
    </div>
  ),
};

export function defineArticle(slug) {
  const topic = topics.find(entry => entry.slug === slug);
  return {
    metadata: { title: topic.title + ' | Linagee Docs', description: topic.description },
    Page: function Page() {
      return <Article topic={topic} />;
    },
  };
}

function Article({ topic }) {
  return (
    <main className="mx-auto mt-16 grid max-w-6xl gap-8 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <article className="min-w-0 lg:col-start-2 lg:row-start-1">
        <header className="mb-7 max-w-3xl border-b border-gray-200 pb-6 dark:border-gray-700">
          <BreadCrumbComponent paths={[{ name: 'Docs', link: '/docs' }, { name: topic.title }]} />
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50 sm:text-4xl">{topic.title}</h1>
          <p className="mt-3 leading-7 text-gray-600 dark:text-gray-300">{topic.description}</p>
        </header>
        <div className="prose prose-slate max-w-3xl [overflow-wrap:anywhere] prose-a:text-indigo-700 prose-code:before:content-none prose-code:after:content-none prose-pre:overflow-x-auto dark:prose-invert dark:prose-a:text-indigo-300">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>{topic.content}</ReactMarkdown>
        </div>
      </article>
      <nav aria-label="Documentation" className="border-t border-gray-200 pt-5 dark:border-gray-700 lg:col-start-1 lg:row-start-1 lg:border-t-0 lg:pt-0">
        {sections.map(section => (
          <div className="mb-4" key={section.title}>
            <h2 className="mb-1 px-2 text-sm font-semibold text-gray-900 dark:text-gray-50">{section.title}</h2>
            <ul>
              {section.topics.map(entry => (
                <li key={entry.slug}>
                  <Link href={'/docs/' + entry.slug} aria-current={entry.slug === topic.slug ? 'page' : undefined} className="flex min-h-9 items-center rounded px-2 py-1 text-sm text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-indigo-50 aria-[current=page]:font-semibold aria-[current=page]:text-indigo-800 dark:text-gray-300 dark:hover:bg-gray-800 dark:aria-[current=page]:bg-indigo-950 dark:aria-[current=page]:text-indigo-200">
                    {entry.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </main>
  );
}
