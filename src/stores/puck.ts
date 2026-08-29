import { create } from 'zustand';

type Destination = 'chats' | 'bots' | 'activity' | 'settings';

interface PuckState {
  destination: Destination;
  setDestination: (d: Destination) => void;
}

export const usePuckStore = create<PuckState>(set => ({
  destination: 'chats',
  setDestination: destination => set({ destination }),
}));
