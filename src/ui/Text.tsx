import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'caption' | 'label' | 'body' | 'bodyStrong' | 'heading' | 'title' | 'display' | 'mono';
type Tone = 'default' | 'muted' | 'accent' | 'danger' | 'success';

const variantClasses: Record<Variant, string> = {
  caption: 'text-caption text-foreground',
  label: 'text-label font-semibold tracking-wide text-foreground',
  body: 'text-body text-foreground',
  bodyStrong: 'text-body font-semibold text-foreground',
  heading: 'text-heading font-bold tracking-tight text-foreground',
  title: 'text-title font-extrabold tracking-tight text-foreground',
  display: 'text-display font-extrabold tracking-tight text-foreground',
  mono: 'text-body font-mono text-foreground',
};

const toneOverrides: Record<Tone, string> = {
  default: '',
  muted: 'text-foregroundMuted',
  accent: 'text-accent',
  danger: 'text-danger',
  success: 'text-success',
};

export function Text({
  variant = 'body',
  tone = 'default',
  className,
  ...props
}: TextProps & { variant?: Variant; tone?: Tone; className?: string }) {
  const base = variantClasses[variant];
  const toneClass = toneOverrides[tone];
  return <RNText className={[base, toneClass, className].filter(Boolean).join(' ')} {...props} />;
}
