import Link from 'next/link';
import { FiChevronRight, FiHome } from 'react-icons/fi';

export default function BreadCrumbComponent({ paths }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 mt-4 w-full text-sm text-gray-600 dark:text-gray-300 sm:mt-0">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <li><Link href="/" className="inline-flex min-h-11 items-center gap-1.5 hover:underline"><FiHome aria-hidden="true" /> Home</Link></li>
        {paths.map(({ name, link }, index) => (
          <li key={name} className="flex min-w-0 items-center gap-2">
            <FiChevronRight aria-hidden="true" className="shrink-0" />
            {index === paths.length - 1
              ? <span aria-current="page" className="break-all font-medium text-gray-900 dark:text-white">{name}</span>
              : <Link href={link} className="inline-flex min-h-11 items-center hover:underline">{name}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
