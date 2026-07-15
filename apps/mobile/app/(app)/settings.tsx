import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Input, colors } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { API_URL } from '../../lib/config';
import { stopTracking } from '../../lib/location';
import { disconnectSocket } from '../../lib/socket';

export default function Settings() {
  const { user, logout, refreshMe } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [pin, setPin] = useState('');

  const saveName = async () => {
    await api('/users/me', 'PATCH', { name });
    await refreshMe();
    Alert.alert('Saved');
  };

  const savePin = async () => {
    if (pin.length < 4) {
      Alert.alert('PIN too short', 'Use 4-8 digits.');
      return;
    }
    await api('/users/me', 'PATCH', { sosPin: pin });
    setPin('');
    await refreshMe();
    Alert.alert('SOS PIN set', 'Canceling an SOS now requires this PIN.');
  };

  const signOut = async () => {
    await stopTracking();
    disconnectSocket();
    await logout();
    router.replace('/(auth)/login');
  };

  const deleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account and ALL your location data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: async () => {
            await api('/users/me', 'DELETE');
            await signOut();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={s.wrap}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={s.title}>Settings</Text>

        <Card style={s.card}>
          <Avatar name={user?.name ?? '?'} color={user?.avatarColor ?? colors.primary} size={56} />
          <Text style={s.email}>{user?.email}</Text>
          <Input value={name} onChangeText={setName} placeholder="Display name" style={{ marginTop: 12 }} />
          <Button title="Save name" variant="ghost" onPress={saveName} style={{ marginTop: 10 }} />
        </Card>

        <Card style={s.card}>
          <Text style={s.section}>SOS PIN {user?.hasSosPin ? '(set)' : '(not set)'}</Text>
          <Text style={s.meta}>
            Required to cancel an active SOS — so nobody who grabs your phone can silence your alert.
          </Text>
          <Input
            placeholder="4-8 digits"
            keyboardType="number-pad"
            secureTextEntry
            value={pin}
            onChangeText={setPin}
            maxLength={8}
            style={{ marginTop: 10 }}
          />
          <Button title={user?.hasSosPin ? 'Change PIN' : 'Set PIN'} onPress={savePin} style={{ marginTop: 10 }} />
        </Card>

        <Card style={s.card}>
          <Text style={s.section}>Privacy</Text>
          <Text style={s.meta}>
            • Your location is shared only with circles you joined yourself.{'\n'}
            • Pause sharing per circle anytime (Circles → circle → toggle); others always see the paused state.{'\n'}
            • Location history is kept for 48 hours, then deleted permanently.{'\n'}
            • Deleting your account purges all your data.
          </Text>
        </Card>

        <Button title="Sign out" variant="ghost" onPress={signOut} style={{ marginTop: 4 }} />
        <Button title="Delete account & all data" variant="danger" onPress={deleteAccount} style={{ marginTop: 10 }} />
        <Text style={s.api}>API: {API_URL}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 14 },
  card: { marginBottom: 12, alignItems: 'stretch' },
  email: { color: colors.muted, marginTop: 8 },
  section: { fontWeight: '700', fontSize: 16, color: colors.text, marginBottom: 6 },
  meta: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  api: { color: colors.muted, textAlign: 'center', marginTop: 18, fontSize: 12 },
});
