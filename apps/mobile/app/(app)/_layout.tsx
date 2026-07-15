import { Redirect, Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { Text } from 'react-native';
import { colors } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { CirclesProvider } from '../../lib/circles';
import { startTracking } from '../../lib/location';

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.45 }}>{glyph}</Text>;
}

export default function AppLayout() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (user) startTracking().catch(() => {});
  }, [user]);

  if (loading) return null;
  if (!user) return <Redirect href="/(auth)/login" />;

  return (
    <CirclesProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Map', tabBarIcon: (p) => <TabIcon glyph="🗺️" focused={p.focused} /> }}
        />
        <Tabs.Screen
          name="circles"
          options={{ title: 'Circles', tabBarIcon: (p) => <TabIcon glyph="👥" focused={p.focused} /> }}
        />
        <Tabs.Screen
          name="settings"
          options={{ title: 'Settings', tabBarIcon: (p) => <TabIcon glyph="⚙️" focused={p.focused} /> }}
        />
        <Tabs.Screen name="circle/[id]" options={{ href: null, title: 'Circle' }} />
      </Tabs>
    </CirclesProvider>
  );
}
