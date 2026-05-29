import { Search } from "lucide-react";

export function AdminFilters({ search, onSearchChange, children }) {
  return (
    <div className="rounded-[24px] border border-white/80 bg-white/86 p-4 shadow-[0_16px_38px_rgba(15,23,42,0.05)]">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <label className="app-search-field">
          <Search className="h-4 w-4 text-slate-400" />
          <input onChange={(event) => onSearchChange(event.target.value)} placeholder="Search..." type="search" value={search} />
        </label>
        {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
      </div>
    </div>
  );
}
