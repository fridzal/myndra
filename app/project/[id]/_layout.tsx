import { createContext, useContext, useState, useEffect } from 'react';
import { View } from 'react-native';
import { Tabs, useLocalSearchParams, useNavigation } from 'expo-router';
import { Grid2x2, ListChecks, MessageCircle } from 'lucide-react-native';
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
  const { hasUnread, clearUnread } = useChatStore();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('overview');

  // Dynamiskt inaktivera swipe-back när chatten är aktiv
  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: activeTab !== 'chat',
    });
  }, [activeTab, navigation]);

  return (
    <ProjectIdContext.Provider value={typeof id === 'string' ? id : null}>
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
            tabBarIcon: ({ color }) => <Grid2x2 size={24} color={color} />,
          }}
          listeners={{
            tabPress: () => setActiveTab('overview'),
            focus: () => setActiveTab('overview'),
          }}
        />
        <Tabs.Screen
          name="ai"
          options={{
            tabBarIcon: ({ color }) => <ListChecks size={24} color={color} />,
          }}
          listeners={{
            tabPress: () => setActiveTab('ai'),
            focus: () => setActiveTab('ai'),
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
            tabPress: () => { setActiveTab('chat'); clearUnread(); },
            focus: () => setActiveTab('chat'),
          }}
        />
      </Tabs>
    </ProjectIdContext.Provider>
  );
}
