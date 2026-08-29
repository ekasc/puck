import { Pressable, type PressableProps } from 'react-native';

export function IconButton({ className, ...props }: PressableProps & { className?: string }) {
  return (
    <Pressable
      className={[
        'h-11 w-11 items-center justify-center rounded-full border border-border bg-surfaceRaised active:border-borderStrong',
        className ?? '',
      ].join(' ')}
      {...props}
    />
  );
}
