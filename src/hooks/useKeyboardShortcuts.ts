import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useCommandPalette } from '@/stores/commandPalette';
import { useRouter } from 'expo-router';
import { useConnection } from '@/core/hermes/connection';

export function useKeyboardShortcuts() {
  const toggle = useCommandPalette(s => s.toggle);
  const setOpen = useCommandPalette(s => s.setOpen);
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handler = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        toggle();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n' && !editing) {
        e.preventDefault();
        const url = useConnection.getState().baseUrl;
        const token = useConnection.getState().token;
        if (!url) {
          router.push('/');
          return;
        }
        const { gateway } = await import('@/core/hermes/gateway');
        if (gateway.connectionState !== 'open') await gateway.connect(url, token);
        const res = (await gateway.request('session.create', {})) as { session_id: string };
        router.push({ pathname: '/chat/[id]', params: { id: res.session_id } });
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        document.getElementById('composer-input')?.focus();
        return;
      }
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [toggle, setOpen, router]);
}
