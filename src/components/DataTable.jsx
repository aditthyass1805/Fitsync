export default function DataTable({ columns, rows, emptyMessage = 'Nothing here yet.', rowKey = 'id' }) {
  if (!rows.length) return <div className="empty-state"><div className="empty-icon">↗</div><h3>No results found</h3><p>{emptyMessage}</p></div>
  return <div className="table-scroll"><table className="data-table"><thead><tr>{columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row[rowKey] || index}>{columns.map(column => <td key={column.key}>{column.render ? column.render(row) : row[column.key] || '—'}</td>)}</tr>)}</tbody>
  </table></div>
}
