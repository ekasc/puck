import { ActivityIndicator, type ActivityIndicatorProps } from 'react-native';

import { usePuckColors } from '@/styles/tokens';

export function Spinner(props: ActivityIndicatorProps) {
  const colors = usePuckColors();
  return <ActivityIndicator color={props.color ?? colors.accent} {...props} />;
}
