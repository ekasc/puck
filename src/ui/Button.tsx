import { Pressable, Text, type PressableProps } from 'react-native';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variantClasses: Record<Variant, string> = {
  primary: 'bg-foreground border-foreground active:bg-accent active:border-accent',
  secondary: 'bg-surfaceRaised border-border active:border-borderStrong',
  ghost: 'bg-transparent border-transparent active:bg-surfaceMuted',
  danger: 'bg-danger border-danger',
};

const textClasses: Record<Variant, string> = {
  primary: 'text-background',
  secondary: 'text-foreground',
  ghost: 'text-foregroundMuted',
  danger: 'text-background',
};

export function Button({
  variant = 'secondary',
  children,
  disabled,
  className,
  ...props
}: PressableProps & { variant?: Variant; children: string }) {
  return (
    <Pressable
      disabled={disabled}
      className={[
        'min-h-11 flex-row items-center justify-center gap-sm rounded-full border px-lg py-sm',
        variantClasses[variant],
        disabled ? 'opacity-50' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}>
      <Text className={['text-label font-bold', textClasses[variant]].join(' ')}>{children}</Text>
    </Pressable>
  );
}
