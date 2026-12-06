import { Icon } from './Icon';

const VARIANT_CLASS = {
  default: '',
  primary: 'primary',
  danger: 'danger',
  'danger-solid': 'danger solid',
  hold: 'hold',
  ghost: 'ghost',
};

// iconEnd: the icon after the label (in RTL, on its left), e.g. "הוספת אפשרות +"
export function Button({ variant = 'default', size = 'md', icon, iconEnd = false, loading = false, className = '', disabled, type = 'button', children, 'data-tip': tip, ...rest }) {
  const mark = icon ? (loading ? <span className="spin" aria-hidden="true" /> : <Icon name={icon} />) : null;
  const classes = ['btn', VARIANT_CLASS[variant], size === 'sm' ? 'sm' : '', className].filter(Boolean).join(' ');
  const button = (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} data-tip={disabled ? undefined : tip} {...rest}>
      {icon ? (
        iconEnd ? null : mark
      ) : (
        <span className="spin-slot" aria-hidden="true">
          <span className="spin" />
        </span>
      )}
      {children}
      {icon && iconEnd ? mark : null}
    </button>
  );
  return disabled && tip ? (
    <span className="btn-tip" data-tip={tip}>
      {button}
    </span>
  ) : (
    button
  );
}
