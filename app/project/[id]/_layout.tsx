import { createContext, useContext, useRef } from 'react';
import { View, PanResponder } from 'react-native';
import { Tabs, useLocalSearchParams, useRouter } from 'expo-router';
import { List, Bot, MessageCircle } from 'lucide-react-native';
import { useColors } from '@/constants/theme';
import { useChatStore } from '@/store/chatStore';

// Create context for project ID
const ProjectIdContext = createContext<string | null>(null);

export function useProjectId() {
  return useContext(ProjectIdContext);
}

export default function ProjectLayout() {
  const { id } = useLocalSearchParams();
  const colors = useColors();
  const router = useRouter();
  const { hasUnread, clearUnread } = useChatStore();

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Aktivera bara vid horisontell swipe från vänsterkanten
        return gestureState.dx > 20 && Math.abs(gestureState.dy) < 30 && gestureState.moveX < 50;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 100) {
          router.replace('/(tabs)' as any);
        }
      },
    })
  ).current;

  return (
    <ProjectIdContext.Provider value={typeof id === 'string' ? id : null}>
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: {
            backgroundColor: colors.white,
            borderTopWidth: 0,
            elevation: 0,
            height: 60,
            paddingBottom: 8,
            paddingTop: 8,
          },
          headerShown: false,
          tabBarShowLabel: false,
          tabBarHideOnKeyboard: true,
          tabBarIconStyle: {
            marginTop: 0,
          },
          sceneStyle: { backgroundColor: colors.white },
        }}
      >
        <Tabs.Screen
          name="overview"
          options={{
            tabBarIcon: ({ color }) => <List size={24} color={color} />,
          }}
        />
        <Tabs.Screen
          name="ai"
          options={{
            tabBarIcon: ({ color }) => <Bot size={24} color={color} />,
          }}
        />
        <Tabs.Screen
          name="chat"
          options={{
            tabBarIcon: ({ color }) => (
              <View style={{ position: 'relative' }}>
                <MessageCircle size={24} color={color} />
                {hasUnread && (
                  <View style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.error,
                  }} />
                )}
              </View>
            ),
          }}
          listeners={{
            tabPress: () => clearUnread(),
          }}
        />
      </Tabs>
      </View>
    </ProjectIdContext.Provider>
  );
}
