import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import Constants from 'expo-constants';
import { MessageCircle } from 'lucide-react-native';
import { useColors, spacing, radius, fonts } from '@/constants/theme';

type ToastProps = {
  message: string;
  type?: 'error' | 'success' | 'info' | 'chat';
  visible: boolean;
  onHide: () => void;
  onPress?: () => void;
  duration?: number;
};

export default function Toast({ message, type = 'info', visible, onHide, onPress, duration = 4000 }: ToastProps) {
  const colors = useColors();
  const [show, setShow] = useState(false);
  const translateY = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    if (visible) {
      setShow(true);
      // Slide in from top
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 6,
        speed: 14,
      }).start();

      const timer = setTimeout(() => {
        // Slide out
        Animated.timing(translateY, {
          toValue: -100,
          duration: 250,
          useNativeDriver: true,
        }).start(() => {
          setShow(false);
          onHide();
        });
      }, duration);
      return () => clearTimeout(timer);
    } else {
      Animated.timing(translateY, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }).start(() => setShow(false));
    }
  }, [visible]);

  if (!show) return null;

  const bgColor = type === 'chat' ? colors.primaryLight : type === 'error' ? colors.error + '15' : '#E8F5EE';
  const textColor = type === 'chat' ? colors.primary : type === 'error' ? colors.error : colors.primary;
  const borderColor = type === 'chat' ? colors.primary : type === 'error' ? colors.error : colors.primary;

  const content = (
    <View style={[styles.container, { backgroundColor: bgColor, borderColor }]}>  
      <MessageCircle size={18} color={textColor} />
      <Text style={[styles.message, { color: textColor }]} numberOfLines={2}>{message}</Text>
    </View>
  );

  if (onPress) {
    return (
      <Animated.View style={[styles.wrapper, { transform: [{ translateY }] }]}>
        <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
          {content}
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.wrapper, { transform: [{ translateY }] }]}>
      {content}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: Constants.statusBarHeight + 10,
    left: 0,
    right: 0,
    zIndex: 99999,
    elevation: 99999,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 10,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontFamily: fonts.medium,
  },
});
