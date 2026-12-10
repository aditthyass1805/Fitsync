import { Search } from 'lucide-react'
export default function SearchBar({ value, onChange, placeholder = 'Search...', onKeyDown }) {
  return <label className="search-field"><Search size={17} /><input value={value} onChange={event => onChange(event.target.value)} onKeyDown={onKeyDown} placeholder={placeholder} aria-label={placeholder} /></label>
}
