import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Input, colors } from '../../components/ui';
import { api } from '../../lib/api';
import { useCircles } from '../../lib/circles';
import { syncRooms } from '../../lib/socket';

export default function CirclesScreen() {
  const { circles, activeId, setActiveId, reloadCircles } = useCircles();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const c = await api('/circles', 'POST', { name: name.trim() });
      setName('');
      await reloadCircles();
      setActiveId(c.id);
      syncRooms();
    } catch (e: any) {
      Alert.alert('Could not create circle', e.message);
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (code.trim().length !== 6) {
      Alert.alert('Invite code', 'Codes are 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const c = await api('/circles/join', 'POST', { code: code.trim().toUpperCase() });
      setCode('');
      await reloadCircles();
      setActiveId(c.id);
      syncRooms();
      Alert.alert('Joined!', `You're now in "${c.name}". Members can now see your location; pause anytime in Settings.`);
    } catch (e: any) {
      Alert.alert('Could not join', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.wrap}>
      <Text style={s.title}>Circles</Text>
      <FlatList
        data={circles}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/(app)/circle/${item.id}`)}>
            <Card style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowName}>{item.name}</Text>
                <Text style={s.rowMeta}>
                  {item.memberCount} member{item.memberCount === 1 ? '' : 's'} · you are {item.role}
                </Text>
              </View>
              {item.id === activeId ? (
                <Text style={s.activeTag}>on map</Text>
              ) : (
                <Button title="Show" variant="ghost" onPress={() => setActiveId(item.id)} />
              )}
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={s.empty}>No circles yet — create one or join with an invite code.</Text>
        }
        ListFooterComponent={
          <View>
            <Card style={{ marginTop: 12 }}>
              <Text style={s.section}>Create a circle</Text>
              <Input placeholder="Circle name (e.g. Family)" value={name} onChangeText={setName} />
              <Button title="Create" onPress={create} loading={busy} style={{ marginTop: 10 }} />
            </Card>
            <Card style={{ marginTop: 12 }}>
              <Text style={s.section}>Join with invite code</Text>
              <Input
                placeholder="6-character code"
                autoCapitalize="characters"
                value={code}
                onChangeText={setCode}
                maxLength={6}
              />
              <Button title="Join" onPress={join} loading={busy} style={{ marginTop: 10 }} />
            </Card>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, padding: 16 },
  title: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  rowName: { fontSize: 17, fontWeight: '700', color: colors.text },
  rowMeta: { color: colors.muted, marginTop: 2 },
  activeTag: { color: colors.primary, fontWeight: '700' },
  section: { fontWeight: '700', fontSize: 16, marginBottom: 10, color: colors.text },
  empty: { color: colors.muted, textAlign: 'center', marginVertical: 20 },
});
