import { createContext, useContext, type ReactNode } from 'react';
import { useAutoJoin, type AutoJoinEntry } from '../hooks/useAutoJoin';

interface AutoJoinContextValue {
  nowMs: number;
  entries: Record<string, AutoJoinEntry>;
  scheduleAutoJoin: (
    courseId: string,
    sessionId: string,
    title: string,
    startsAtMs: number
  ) => void;
  cancelAutoJoin: (courseId: string, sessionId: string) => void;
}

const AutoJoinContext = createContext<AutoJoinContextValue | null>(null);

export function AutoJoinProvider({ children }: { children: ReactNode }) {
  const value = useAutoJoin();
  return <AutoJoinContext.Provider value={value}>{children}</AutoJoinContext.Provider>;
}

export function useAutoJoinContext(): AutoJoinContextValue {
  const ctx = useContext(AutoJoinContext);
  if (!ctx) {
    throw new Error('useAutoJoinContext must be used inside AutoJoinProvider');
  }
  return ctx;
}
