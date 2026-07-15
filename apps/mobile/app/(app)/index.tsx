import type { MemberSnapshot, TrailPoint } from '@nestward360/shared';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppMapView, MAP_AVAILABLE, MapCircle, Marker, Polyline } from '../../components/AppMap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button, Input, colors, timeAgo } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useCircles } from '../../lib/circles';

export default function MapScreen() {
  const { user } = useAuth();
  const { circles, activeId, active, activeSos, toasts, setActiveId, clearSosBanner } = useCircles();
  const mapRef = useRef<any>(null);
  const [selected, setSelected] = useState<MemberSnapshot | null>(null);
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const [sosCountdown, setSosCountdown] = useState<number | null>(null);
  const [activeSosId, setActiveSosId] = useState<string | null>(null);
  const [pinPrompt, setPinPrompt] = useState(false);
  const [pin, setPin] = useState('');

  const located = active?.members.filter((m) => m.lat != null && m.lng != null) ?? [];

  // Fit map to members when circle changes
  useEffect(() => {
    setSelected(null);
    setTrail([]);
    if (MAP_AVAILABLE && located.length > 0) {
      mapRef.current?.fitToCoordinates(
        located.map((m) => ({ latitude: m.lat!, longitude: m.lng! })),
        { edgePadding: { top: 120, bottom: 220, left: 80, right: 80 }, animated: true },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, located.length]);

  // SOS countdown timer
  useEffect(() => {
    if (sosCountdown == null) return;
    if (sosCountdown === 0) {
      setSosCountdown(null);
      api<{ id: string }>('/sos', 'POST')
        .then((e) => setActiveSosId(e.id))
        .catch((e) => Alert.alert('SOS failed', e.message));
      return;
    }
    const t = setTimeout(() => setSosCountdown((c) => (c == null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [sosCountdown]);

  const showTrail = async (m: MemberSnapshot) => {
    if (!activeId) return;
    try {
      setTrail(await api<TrailPoint[]>(`/circles/${activeId}/members/${m.userId}/trail`));
    } catch {
      setTrail([]);
    }
  };

  const cancelSos = async () => {
    if (!activeSosId) return;
    try {
      await api(`/sos/${activeSosId}/cancel`, 'POST', { pin });
      setActiveSosId(null);
      setPinPrompt(false);
      setPin('');
    } catch (e: any) {
      Alert.alert('Cannot cancel', e.message);
    }
  };

  const checkin = async () => {
    if (!activeId) return;
    try {
      await api('/checkin', 'POST', { circleId: activeId });
      Alert.alert('Checked in', 'Your circle has been notified. 👋');
    } catch (e: any) {
      Alert.alert('Check-in failed', e.message);
    }
  };

  return (
    <View style={s.wrap}>
      <AppMapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        showsUserLocation
        initialRegion={{ latitude: 37.7749, longitude: -122.4194, latitudeDelta: 0.3, longitudeDelta: 0.3 }}
      >
        {located.map((m) => (
          <Marker
            key={m.userId}
            coordinate={{ latitude: m.lat!, longitude: m.lng! }}
            onPress={() => {
              setSelected(m);
              showTrail(m);
            }}
          >
            <Avatar name={m.name} color={m.avatarColor} />
          </Marker>
        ))}
        {active?.places.map((p) => (
          <React.Fragment key={p.id}>
            <MapCircle
              center={{ latitude: p.lat, longitude: p.lng }}
              radius={p.radiusM}
              strokeColor="rgba(0,144,255,0.7)"
              fillColor="rgba(0,144,255,0.12)"
            />
            <Marker
              coordinate={{ latitude: p.lat, longitude: p.lng }}
              title={p.name}
              pinColor={colors.primary}
              opacity={0.85}
            />
          </React.Fragment>
        ))}
        {trail.length > 1 && (
          <Polyline
            coordinates={trail.map((t) => ({ latitude: t.lat, longitude: t.lng }))}
            strokeColor={colors.primary}
            strokeWidth={3}
            lineDashPattern={[6, 6]}
          />
        )}
      </AppMapView>

      <SafeAreaView style={s.overlay} pointerEvents="box-none">
        {/* Circle switcher */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chips}>
          {circles.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => setActiveId(c.id)}
              style={[s.chip, c.id === activeId && s.chipActive]}
            >
              <Text style={[s.chipText, c.id === activeId && { color: '#fff' }]}>
                {c.name} · {c.memberCount}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* SOS banner from another member */}
        {activeSos && (
          <Pressable style={s.sosBanner} onPress={clearSosBanner}>
            <Text style={s.sosBannerText}>
              🆘 {activeSos.userName} needs help — location on map. Tap to dismiss.
            </Text>
          </Pressable>
        )}

        {/* Toasts */}
        {toasts.map((t) => (
          <View key={t.id} style={[s.toast, t.kind === 'sos' && { backgroundColor: colors.danger }]}>
            <Text style={s.toastText}>{t.text}</Text>
          </View>
        ))}

        {/* Web preview: no map, so show live member cards instead */}
        {!MAP_AVAILABLE && (
          <ScrollView style={s.webList}>
            {(active?.members ?? []).map((m) => (
              <Pressable key={m.userId} style={s.webRow} onPress={() => { setSelected(m); showTrail(m); }}>
                <Avatar name={m.name} color={m.avatarColor} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={s.memberName}>{m.name}</Text>
                  <Text style={s.memberMeta}>
                    {m.paused
                      ? 'sharing paused'
                      : m.lat != null
                        ? `${timeAgo(m.recordedAt)} · ${m.lat.toFixed(4)}, ${m.lng!.toFixed(4)}`
                        : 'no location yet'}
                    {m.battery != null && !m.paused ? ` · 🔋${Math.round(m.battery * 100)}%` : ''}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={{ flex: 1 }} pointerEvents="box-none" />

        {/* Selected member card */}
        {selected && (
          <View style={s.memberCard}>
            <Avatar name={selected.name} color={selected.avatarColor} size={44} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.memberName}>{selected.name}</Text>
              <Text style={s.memberMeta}>
                {selected.paused ? 'sharing paused' : timeAgo(selected.recordedAt)}
                {selected.battery != null && ` · 🔋${Math.round(selected.battery * 100)}%`}
              </Text>
              <Text style={s.memberMeta}>{trail.length > 1 ? 'showing 48h trail' : ''}</Text>
            </View>
            <Pressable onPress={() => { setSelected(null); setTrail([]); }}>
              <Text style={{ fontSize: 18, color: colors.muted }}>✕</Text>
            </Pressable>
          </View>
        )}

        {/* Action row */}
        <View style={s.actions}>
          <Button title="👋 Check in" onPress={checkin} variant="ghost" style={s.actionBtn} />
          {activeSosId ? (
            <Button
              title="I'm safe — cancel SOS"
              variant="danger"
              onPress={() => (user?.hasSosPin ? setPinPrompt(true) : api(`/sos/${activeSosId}/resolve`, 'POST').then(() => setActiveSosId(null)))}
              style={s.actionBtn}
            />
          ) : (
            <Pressable
              onLongPress={() => setSosCountdown(5)}
              delayLongPress={600}
              style={s.sosButton}
            >
              <Text style={s.sosText}>SOS</Text>
              <Text style={s.sosHint}>hold</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>

      {/* SOS countdown modal */}
      <Modal transparent visible={sosCountdown != null} animationType="fade">
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={s.countdown}>{sosCountdown}</Text>
            <Text style={{ color: colors.muted, marginBottom: 16, textAlign: 'center' }}>
              Alerting all your circles…
            </Text>
            <Button title="Cancel" variant="ghost" onPress={() => setSosCountdown(null)} />
          </View>
        </View>
      </Modal>

      {/* PIN prompt to cancel SOS */}
      <Modal transparent visible={pinPrompt} animationType="fade">
        <View style={s.modalBg}>
          <View style={s.modalCard}>
            <Text style={{ fontWeight: '700', fontSize: 17, marginBottom: 12 }}>Enter SOS PIN</Text>
            <Input
              placeholder="PIN"
              secureTextEntry
              keyboardType="number-pad"
              value={pin}
              onChangeText={setPin}
              style={{ marginBottom: 12, width: 180, textAlign: 'center' }}
            />
            <Button title="Cancel SOS" variant="danger" onPress={cancelSos} />
            <Button title="Back" variant="ghost" onPress={() => setPinPrompt(false)} style={{ marginTop: 8 }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, padding: 12 },
  chips: { flexGrow: 0 },
  chip: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontWeight: '600', color: colors.text },
  sosBanner: { backgroundColor: colors.danger, borderRadius: 12, padding: 12, marginTop: 10 },
  sosBannerText: { color: '#fff', fontWeight: '700' },
  toast: {
    backgroundColor: '#1a2028ee',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    alignSelf: 'center',
  },
  toastText: { color: '#fff', fontWeight: '600' },
  webList: { marginTop: 10, maxHeight: 260, flexGrow: 0 },
  webRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  memberName: { fontWeight: '700', fontSize: 16, color: colors.text },
  memberMeta: { color: colors.muted, fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  actionBtn: { flex: 1, backgroundColor: '#fff' },
  sosButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.danger,
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  sosText: { color: '#fff', fontWeight: '800', fontSize: 18 },
  sosHint: { color: '#ffffffbb', fontSize: 10 },
  modalBg: { flex: 1, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center' },
  modalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 28, alignItems: 'center', minWidth: 260 },
  countdown: { fontSize: 64, fontWeight: '800', color: colors.danger },
});
