export default function ChartCard({ title, subtitle, children, action }) {
  return <section className="panel chart-card"><header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>
}
