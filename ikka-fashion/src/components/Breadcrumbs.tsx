import { ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const { navigate } = useStore();

  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B5F63]">
        <li>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hover:text-[#9D2948] transition-colors"
          >
            Home
          </button>
        </li>
        {items.map((item) => (
          <li key={item.label} className="inline-flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5 text-[#A5989C]" aria-hidden="true" />
            {item.to ? (
              <button
                type="button"
                onClick={() => navigate(item.to!)}
                className="hover:text-[#9D2948] transition-colors"
              >
                {item.label}
              </button>
            ) : (
              <span className="text-[#1C191A] font-medium">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
