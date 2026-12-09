export default function Skeleton({ label, className }) {
  return (
    <div role="status" aria-label={label} className={`rounded-xl bg-gray-200 motion-safe:animate-pulse dark:bg-gray-700 ${className}`} />
  );
}
