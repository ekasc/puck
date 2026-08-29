import { create } from 'zustand';

type PaletteState = {
  open: boolean;
  query: string;
  setOpen: (open: boolean) => void;
  setQuery: (query: string) => void;
  toggle: () => void;
};

export const useCommandPalette = create<PaletteState>(set => ({
  open: false,
  query: '',
  setOpen: open => set({ open }),
  setQuery: query => set({ query }),
  toggle: () => set(s => ({ open: !s.open })),
}));
