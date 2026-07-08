const COLORS = {
  'Aprovada':      'bg-green-100 text-green-800',
  'Em análise':    'bg-yellow-100 text-yellow-800',
  'Calcular CPM':  'bg-blue-100 text-blue-800',
  '-':             'bg-gray-100 text-gray-500',
}

export default function StatusBadge({ status }) {
  const cls = COLORS[status] ?? 'bg-gray-100 text-gray-500'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${cls}`}>
      {status || '—'}
    </span>
  )
}
