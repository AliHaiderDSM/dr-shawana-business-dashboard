import { RealtimeClient } from '@supabase/realtime-js';
import { useEffect } from 'react';
import { baseApi } from '@redux/api/baseApi';
import { useAppDispatch } from '@redux/hooks';
import { STAFF_PING_TAGS, useGetStaffRealtimeConfigQuery } from './index';
import { setStaffRealtimeLive } from './live';

const PING_WAIT_MS = 3000;

function coalesced(run: () => void) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waitingForTab = false;
  const fire = () => {
    timer = null;
    if (document.hidden) {
      waitingForTab = true;
      return;
    }
    run();
  };
  const onVisible = () => {
    if (document.hidden || !waitingForTab) return;
    waitingForTab = false;
    run();
  };
  document.addEventListener('visibilitychange', onVisible);
  return {
    ping: () => {
      if (timer === null) timer = setTimeout(fire, PING_WAIT_MS);
    },
    stop: () => {
      if (timer !== null) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}

export function useStaffRealtime(enabled: boolean) {
  const dispatch = useAppDispatch();
  const config = useGetStaffRealtimeConfigQuery(undefined, { skip: !enabled }).data;

  useEffect(() => {
    if (!enabled || !config) return;
    const refresh = coalesced(() => dispatch(baseApi.util.invalidateTags(STAFF_PING_TAGS)));
    let joined = false;
    const client = new RealtimeClient(`${config.url}/realtime/v1`, {
      params: { apikey: config.key, eventsPerSecond: 5 },
    });
    const channel = client
      .channel(config.topic)
      .on('broadcast', { event: 'badges' }, refresh.ping)
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') {
          setStaffRealtimeLive(false);
          return;
        }
        setStaffRealtimeLive(true);
        if (joined) refresh.ping();
        joined = true;
      });
    return () => {
      refresh.stop();
      setStaffRealtimeLive(false);
      void client.removeChannel(channel);
      client.disconnect();
    };
  }, [enabled, config, dispatch]);
}
