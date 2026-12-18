import React from 'react';

const base = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-offset-1';

const Icon = ({ d }: { d: string }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export function EditBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${base} bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-600 hover:text-white hover:border-blue-600 focus:ring-blue-300`}>
      <Icon d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /> Edit
    </button>
  );
}

export function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${base} bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-600 hover:text-white hover:border-rose-600 focus:ring-rose-300`}>
      <Icon d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /> Delete
    </button>
  );
}

export function PrintLink({ href, label = 'Print' }: { href: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`${base} bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 focus:ring-emerald-300`}>
      <Icon d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M6 14h12v7H6Z" /> {label}
    </a>
  );
}

export function RestoreBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${base} bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 focus:ring-emerald-300`}>
      <Icon d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /> Restore
    </button>
  );
}

export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}
