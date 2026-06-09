import { View, Text, StyleSheet } from 'react-native';
import { useColors, fonts } from '@/constants/theme';

type AvatarProps = {
  name: string;
  size?: number;
};

export default function Avatar({ name, size = 32 }: AvatarProps) {
  const colors = useColors();
  const initials = name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '?';
  const fontSize = size * 0.4;

  return (
    <View style={[styles.container, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary }]}>
      <Text style={[styles.text, { fontSize, color: colors.buttonText }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontFamily: fonts.bold,
  },
});
