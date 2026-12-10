export default function StatusBadge({ children, status }) {
  const value = status || children
  return <span className={`status-badge status-${String(value).toLowerCase().replace(/\s+/g, '-')}`}>{value}</span>
}
