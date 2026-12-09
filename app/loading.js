import Skeleton from '@/components/Skeleton';

export default function Loading() {
  return (
    <div className="mx-auto mt-16 max-w-6xl px-4 py-8">
      <Skeleton label="Loading page" className="h-8 w-40" />
      <div className="mt-6 rounded-2xl border border-gray-200 p-6 dark:border-gray-700" aria-hidden="true">
        <div className="h-5 w-2/5 rounded bg-gray-200 dark:bg-gray-700" />
        <div className="mt-5 h-32 rounded-xl bg-gray-100 dark:bg-gray-800" />
      </div>
    </div>
  );
}
