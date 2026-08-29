import { TextInput, type TextInputProps } from 'react-native';

import { usePuckColors } from '@/styles/tokens';

export function Input(props: TextInputProps) {
  const colors = usePuckColors();
  return (
    <TextInput
      placeholderTextColor={colors.foregroundMuted}
      className="min-h-11 w-full rounded-lg border border-border bg-surfaceRaised px-md py-sm text-body text-foreground focus:border-accent"
      {...props}
    />
  );
}

export function TextArea(props: TextInputProps) {
  const colors = usePuckColors();
  return (
    <TextInput
      multiline
      placeholderTextColor={colors.foregroundMuted}
      className="min-h-24 w-full rounded-lg border border-border bg-surfaceRaised px-md py-sm text-body text-foreground focus:border-accent"
      {...props}
    />
  );
}
