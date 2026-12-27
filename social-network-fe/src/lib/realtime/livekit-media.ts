import type { Track } from 'livekit-client';

export function resolveLiveKitUrl(rawUrl: string): string {
  if (typeof window === 'undefined') return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    const isLocalTarget =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const currentHost = window.location.hostname;
    const isLocalPage =
      currentHost === 'localhost' || currentHost === '127.0.0.1';
    if (isLocalTarget && !isLocalPage) {
      parsed.hostname = currentHost;
      return parsed.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function attachLiveKitTrack(
  host: HTMLDivElement,
  track: Track,
  options: { isLocal: boolean; isScreenShare: boolean; label: string }
): boolean {
  if (track.kind !== 'audio' && track.kind !== 'video') return false;
  // Never attach local microphone audio to DOM (prevents self-echo)
  if (options.isLocal && track.kind === 'audio') return false;

  const sid = track.sid || `${options.isLocal ? 'local' : 'remote'}-${track.source}`;
  if (host.querySelector(`[data-track-sid="${sid}"]`)) {
    return track.kind === 'video';
  }

  const el = track.attach() as HTMLMediaElement;
  el.setAttribute('playsinline', 'true');
  el.autoplay = true;

  if (track.kind === 'audio') {
    el.dataset.trackSid = sid;
    host.appendChild(el);
    return false;
  }

  if (options.isLocal) {
    el.muted = true;
  }

  const wrapper = document.createElement('div');
  wrapper.dataset.trackSid = sid;
  wrapper.dataset.trackKind = 'video';
  wrapper.dataset.trackScreen = options.isScreenShare ? '1' : '0';
  wrapper.className = options.isScreenShare
    ? 'relative min-h-0 overflow-hidden rounded-2xl bg-black/90 ring-1 ring-white/10 shadow-xl sm:col-span-2'
    : 'relative min-h-0 overflow-hidden rounded-2xl bg-black/90 ring-1 ring-white/10 shadow-lg';

  el.className = options.isScreenShare
    ? 'h-full w-full bg-black object-contain'
    : 'h-full w-full bg-black object-cover';

  const badge = document.createElement('span');
  badge.className =
    'pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md ring-1 ring-white/10';
  badge.textContent = options.label;

  wrapper.appendChild(el);
  wrapper.appendChild(badge);
  host.appendChild(wrapper);
  return true;
}

export function detachLiveKitTrack(
  host: HTMLDivElement | null,
  track: Track
): { hasVideo: boolean; hasScreenShare: boolean } {
  track.detach().forEach((el) => {
    const wrapper = el.closest('[data-track-sid]');
    if (wrapper && wrapper.parentElement === host) {
      wrapper.remove();
    } else {
      el.remove();
    }
  });
  if (track.sid && host) {
    host.querySelector(`[data-track-sid="${track.sid}"]`)?.remove();
  }
  return countHostVideoState(host);
}

export function countHostVideoState(host: HTMLDivElement | null): {
  hasVideo: boolean;
  hasScreenShare: boolean;
} {
  if (!host) return { hasVideo: false, hasScreenShare: false };
  const videos = host.querySelectorAll('[data-track-kind="video"]');
  const screens = host.querySelectorAll('[data-track-screen="1"]');
  return { hasVideo: videos.length > 0, hasScreenShare: screens.length > 0 };
}
