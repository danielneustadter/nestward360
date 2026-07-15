import type { CircleDetail } from '@nestward360/shared';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Card, Input, colors, timeAgo } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/auth';
import { useCircles } from '../../../lib/circles';
import { syncRooms } from '../../../lib/socket';

export default function CircleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { reloadCircles, reloadActive } = useCircles();
  const [detail, setDetail] = useState<CircleDetail | null>(null);
  const [placeName, setPlaceName] = useState('');
  const [placeRadius, setPlaceRadius] = useState('200');

  const load = useCallback(async () => {
    try {
      setDetail(await api<CircleDetail>(`/circles/${id}`));
    } catch (e: any) {
      Alert.alert('Error', e.message);
      router.back();
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!detail) return <SafeAreaView style={s.wrap} />;

  const isAdmin = detail.role === 'admin';
  const myMembership = detail.members.find((m) => m.userId === user?.id);

  const setPaused = async (paused: boolean) => {
    await api(`/circles/${id}/pause`, 'POST', { paused });
    await Promise.all([load(), reloadActive()]);
  };

  const regenerate = async () => {
    setDetail(await api(`/circles/${id}/regenerate-code`, 'POST'));
  };

  const removeMember = (userId: string, name: string) => {
    const leaving = userId === user?.id;
    Alert.alert(
      leaving ? 'Leave circle?' : `Remove ${name}?`,
      leaving
        ? 'You will stop sharing with this circle immediately.'
        : 'They will stop seeing this circle immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: leaving ? 'Leave' : 'Remove',
          style: 'destructive',
          onPress: async () => {
            await api(`/circles/${id}/members/${userId}`, 'DELETE');
            await reloadCircles();
            syncRooms();
            if (leaving) router.back();
            else load();
          },
        },
      ],
    );
  };

  const addPlace = async () => {
    const me = detail.members.find((m) => m.userId === user?.id);
    if (!me?.lat) {
      Alert.alert('No location yet', 'Places are created at your current location. Wait for a GPS fix.');
      return;
    }
    if (!placeName.trim()) return;
    try {
      await api(`/circles/${id}/places`, 'POST', {
        name: placeName.trim(),
        lat: me.lat,
        lng: me.lng,
        radiusM: Math.min(5000, Math.max(50, Number(placeRadius) || 200)),
      });
      setPlaceName('');
      await Promise.all([load(), reloadActive()]);
    } catch (e: any) {
      Alert.alert('Could not add place', e.message);
    }
  };

  const deletePlace = async (placeId: string) => {
    await api(`/circles/${id}/places/${placeId}`, 'DELETE');
    await Promise.all([load(), reloadActive()]);
  };

  return (
    <SafeAreaView style={s.wrap}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={s.headerRow}>
          <Pressable onPress={() => router.back()}>
            <Text style={s.back}>‹ Back</Text>
          </Pressable>
          <Text style={s.title}>{detail.name}</Text>
          <View style={{ width: 50 }} />
        </View>

        {isAdmin && detail.inviteCode && (
          <Card style={{ marginBottom: 12 }}>
            <Text style={s.section}>Invite code</Text>
            <Text style={s.code}>{detail.inviteCode}</Text>
            <Text style={s.meta}>
              Expires {timeAgo(detail.inviteCodeExpiresAt).includes('ago') ? 'soon' : ''}
              {new Date(detail.inviteCodeExpiresAt!) > new Date()
                ? `in ${Math.max(1, Math.round((new Date(detail.inviteCodeExpiresAt!).getTime() - Date.now()) / 3_600_000))}h`
                : ' — expired, regenerate below'}
              . Share it only with people you trust.
            </Text>
            <Button title="Regenerate code" variant="ghost" onPress={regenerate} style={{ marginTop: 10 }} />
          </Card>
        )}

        <Card style={{ marginBottom: 12 }}>
          <View style={s.pauseRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.section}>Share my location here</Text>
              <Text style={s.meta}>
                {myMembership?.paused
                  ? 'Paused — members see you as "paused", never stale data.'
                  : 'Members of this circle can see your live location.'}
              </Text>
            </View>
            <Switch value={!myMembership?.paused} onValueChange={(v) => setPaused(!v)} />
          </View>
        </Card>

        <Card style={{ marginBottom: 12 }}>
          <Text style={s.section}>Members</Text>
          {detail.members.map((m) => (
            <View key={m.userId} style={s.memberRow}>
              <Avatar name={m.name} color={m.avatarColor} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={s.memberName}>
                  {m.name} {m.userId === user?.id ? '(you)' : ''} {m.role === 'admin' ? '· admin' : ''}
                </Text>
                <Text style={s.meta}>
                  {m.paused ? 'sharing paused' : timeAgo(m.recordedAt)}
                  {m.battery != null && !m.paused ? ` · 🔋${Math.round(m.battery * 100)}%` : ''}
                </Text>
              </View>
              {(m.userId === user?.id || isAdmin) && (
                <Pressable onPress={() => removeMember(m.userId, m.name)}>
                  <Text style={{ color: colors.danger, fontWeight: '600' }}>
                    {m.userId === user?.id ? 'Leave' : 'Remove'}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}
        </Card>

        <Card>
          <Text style={s.section}>Places (arrive/leave alerts)</Text>
          {detail.places.map((p) => (
            <View key={p.id} style={s.memberRow}>
              <Text style={{ fontSize: 20 }}>📍</Text>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={s.memberName}>{p.name}</Text>
                <Text style={s.meta}>{Math.round(p.radiusM)}m radius</Text>
              </View>
              {isAdmin && (
                <Pressable onPress={() => deletePlace(p.id)}>
                  <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete</Text>
                </Pressable>
              )}
            </View>
          ))}
          {detail.places.length === 0 && (
            <Text style={s.meta}>No places yet{isAdmin ? ' — add one below.' : '.'}</Text>
          )}
          {isAdmin && (
            <View style={{ marginTop: 12 }}>
              <Input placeholder="Place name (e.g. Home)" value={placeName} onChangeText={setPlaceName} />
              <Input
                placeholder="Radius in meters"
                keyboardType="number-pad"
                value={placeRadius}
                onChangeText={setPlaceRadius}
                style={{ marginTop: 8 }}
              />
              <Button title="Add place at my current location" onPress={addPlace} style={{ marginTop: 10 }} />
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  back: { color: colors.primary, fontSize: 17, fontWeight: '600', width: 50 },
  title: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: colors.text },
  section: { fontWeight: '700', fontSize: 16, color: colors.text, marginBottom: 6 },
  code: { fontSize: 32, fontWeight: '800', letterSpacing: 6, color: colors.primary, textAlign: 'center', marginVertical: 6 },
  meta: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  pauseRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  memberName: { fontWeight: '600', color: colors.text },
});
