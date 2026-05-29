export function AdminTable({ columns, rows, emptyText = "No records found." }) {
  if (!rows?.length) {
    return (
      <div className="rounded-[22px] border border-dashed border-slate-300 bg-white/75 px-5 py-10 text-center">
        <p className="font-semibold text-slate-950">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/80 text-xs uppercase tracking-[0.16em] text-slate-500">
            <tr>
              {columns.map((column) => (
                <th className="whitespace-nowrap px-4 py-3 font-semibold" key={column.key}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => (
              <tr className="align-top transition hover:bg-orange-50/35" key={row.id || index}>
                {columns.map((column) => (
                  <td className="px-4 py-3 text-slate-700" key={column.key}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
