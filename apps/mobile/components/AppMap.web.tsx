// Web fallback: react-native-maps is native-only. Renders a placeholder panel;
// markers/overlays are no-ops. The map screen shows the member list on top.
import React from 'react';
import { Text, View } from 'react-native';

export const MAP_AVAILABLE = false;

export function AppMapView({ style, children }: any) {
  return (
    <View
      style={[
        style,
        { backgroundColor: '#dde7ef', alignItems: 'center', justifyContent: 'center' },
      ]}
    >
      <Text style={{ fontSize: 40 }}>🗺️</Text>
      <Text style={{ color: '#6b7684', marginTop: 8, textAlign: 'center', paddingHorizontal: 30 }}>
        The live map renders on iOS/Android (Expo Go).{'\n'}Web preview shows member cards instead.
      </Text>
      {children}
    </View>
  );
}

export function Marker(_props: any) {
  return null;
}
export function MapCircle(_props: any) {
  return null;
}
export function Polyline(_props: any) {
  return null;
}
