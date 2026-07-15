import type {
  CheckinEvent,
  CircleDetail,
  CircleSummary,
  LocationUpdateEvent,
  PlaceTransitionEvent,
  SOCKET_EVENTS as EventsType,
  SosEventPayload,
} from '@nestward360/shared';
import { SOCKET_EVENTS } from '@nestward360/shared';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { connectSocket, syncRooms } from './socket';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'sos';
}

interface CirclesCtx {
  circles: CircleSummary[];
  activeId: string | null;
  active: CircleDetail | null;
  activeSos: SosEventPayload | null;
  toasts: Toast[];
  setActiveId(id: string | null): void;
  reloadCircles(): Promise<void>;
  reloadActive(): Promise<void>;
  dismissToast(id: number): void;
  clearSosBanner(): void;
}

const Ctx = createContext<CirclesCtx>(null as any);
export const useCircles = () => useContext(Ctx);

let toastSeq = 1;

export function CirclesProvider({ children }: { children: React.ReactNode }) {
  const [circles, setCircles] = useState<CircleSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [active, setActive] = useState<CircleDetail | null>(null);
  const [activeSos, setActiveSos] = useState<SosEventPayload | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;

  const pushToast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = toastSeq++;
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const reloadCircles = useCallback(async () => {
    const list = await api<CircleSummary[]>('/circles');
    setCircles(list);
    setActiveId((cur) => cur ?? list[0]?.id ?? null);
    syncRooms();
  }, []);

  const reloadActive = useCallback(async () => {
    const id = activeIdRef.current;
    setActive(id ? await api<CircleDetail>(`/circles/${id}`) : null);
  }, []);

  useEffect(() => {
    reloadActive();
  }, [activeId, reloadActive]);

  // Socket wiring: live member positions + event toasts.
  useEffect(() => {
    let disposed = false;
    (async () => {
      const socket = await connectSocket();
      if (disposed) return;

      socket.on(SOCKET_EVENTS.locationUpdate, (e: LocationUpdateEvent) => {
        if (e.circleId !== activeIdRef.current) return;
        setActive((cur) =>
          cur && {
            ...cur,
            members: cur.members.map((m) =>
              m.userId === e.userId
                ? { ...m, lat: e.lat, lng: e.lng, accuracy: e.accuracy, battery: e.battery, recordedAt: e.recordedAt, paused: e.paused }
                : m,
            ),
          },
        );
      });
      socket.on(SOCKET_EVENTS.placeEvent, (e: PlaceTransitionEvent) => {
        pushToast(`${e.userName} ${e.type === 'arrive' ? 'arrived at' : 'left'} ${e.placeName}`);
      });
      socket.on(SOCKET_EVENTS.sosStarted, (e: SosEventPayload) => {
        setActiveSos(e);
        pushToast(`🆘 ${e.userName} triggered SOS`, 'sos');
      });
      socket.on(SOCKET_EVENTS.sosEnded, (e: SosEventPayload) => {
        setActiveSos((cur) => (cur?.sosId === e.sosId ? null : cur));
        pushToast(`SOS from ${e.userName} ended`);
      });
      socket.on(SOCKET_EVENTS.checkin, (e: CheckinEvent) => {
        pushToast(`👋 ${e.userName} checked in`);
      });
      socket.on(SOCKET_EVENTS.memberChanged, () => {
        reloadActive();
        reloadCircles();
      });
    })();
    return () => {
      disposed = true;
    };
  }, [pushToast, reloadActive, reloadCircles]);

  useEffect(() => {
    reloadCircles().catch(() => {});
  }, [reloadCircles]);

  return (
    <Ctx.Provider
      value={{
        circles,
        activeId,
        active,
        activeSos,
        toasts,
        setActiveId,
        reloadCircles,
        reloadActive,
        dismissToast: (id) => setToasts((t) => t.filter((x) => x.id !== id)),
        clearSosBanner: () => setActiveSos(null),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
