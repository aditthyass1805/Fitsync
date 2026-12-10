export function FormInput({ label, id, type = 'text', value, onChange, required, placeholder, options, min, ...props }) {
  return <label className="field" htmlFor={id}>
    <span>{label}{required && <b className="required-mark"> *</b>}</span>
    {options ? <select id={id} value={value} onChange={onChange} required={required} {...props}>
      {options.map(option => <option key={typeof option === 'string' ? option : option.value} value={typeof option === 'string' ? option : option.value}>{typeof option === 'string' ? option : option.label}</option>)}
    </select> : <input id={id} type={type} value={value} onChange={onChange} required={required} placeholder={placeholder} min={min} {...props} />}
  </label>
}
