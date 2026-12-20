import './Button.css';
// The app's standard buttons. One-off buttons (the parcels, a book's cover, the menus) have
// their own styles and stay plain <button>s.

const KINDS = {
  primary: 'primary', // the main thing to do: filled green
  destructive: 'primary destructive', // the main thing, when it can't be undone: filled red
  ghost: 'ghost', // anything else: outlined
  danger: 'danger', // leads to something that can't be undone: red text
  link: 'link', // small and underlined
};

export default function Button({ kind = 'ghost', className = '', type = 'button', ...rest }) {
  return <button type={type} className={`${KINDS[kind]} ${className}`.trim()} {...rest} />;
}
