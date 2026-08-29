import { create } from 'zustand';

type PWAState = {
  updateAvailable: boolean;
  setUpdateAvailable: (v: boolean) => void;
  waitingWorker: ServiceWorker | null;
  setWaitingWorker: (w: ServiceWorker | null) => void;
};

export const usePWA = create<PWAState>(set => ({
  updateAvailable: false,
  setUpdateAvailable: updateAvailable => set({ updateAvailable }),
  waitingWorker: null,
  setWaitingWorker: waitingWorker => set({ waitingWorker }),
}));
