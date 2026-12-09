import BreadCrumbComponent from '@/components/BreadCrumbComponent';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import content from '@/public/terms.md';

export default function Terms() {
  return (
    <main className="mx-auto mt-16 max-w-3xl px-4 py-8 sm:px-8">
      <BreadCrumbComponent paths={[{ name: "Terms" }]} />
      <h1 className="mb-5 text-3xl font-bold">Terms</h1>
      <article className="prose prose-slate max-w-none rounded-2xl border border-gray-200 bg-white p-5 [overflow-wrap:anywhere] dark:prose-invert dark:border-gray-700 dark:bg-gray-900 sm:p-8">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </article>
    </main>
  );
}
