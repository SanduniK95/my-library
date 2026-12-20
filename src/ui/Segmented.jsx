import './Segmented.css';
// A choice between a few options side by side, like "✓ Read | Not read".

/** options: [value, text] pairs; label is what a screen reader calls the choice. */
export default function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={String(key)} type="button" className={key === value ? 'active' : ''} aria-pressed={key === value} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const ReadChoice = ({ read, onChange }) => (
  <Segmented
    label="Read status"
    options={[
      [true, '✓ Read'],
      [false, 'Not read'],
    ]}
    value={read}
    onChange={onChange}
  />
);
