import { LucideIcon } from 'lucide-react-native';
import { StyleProp, ViewStyle } from 'react-native';

type IconProps = {
  icon: LucideIcon;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export default function Icon({ icon: LucideIconComponent, size = 16, color = 'black', style }: IconProps) {
  return <LucideIconComponent size={size} color={color} style={style as any} />;
}
