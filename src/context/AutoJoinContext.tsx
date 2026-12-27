import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useAutoJoin, type AutoJoinEntry } from '../hooks/useAutoJoin';
import type { ClassSession } from '../types/lms';

interface AutoJoinContextValue {
  nowMs: number;
  entries: Record<string, AutoJoinEntry>;
  liveSessions: ClassSession[];
  setLiveSessions: (sessions: ClassSession[]) => void;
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
  const autoJoin = useAutoJoin();
  const [liveSessions, setLiveSessionsState] = useState<ClassSession[]>([]);

  const setLiveSessions = useCallback((sessions: ClassSession[]) => {
    setLiveSessionsState(sessions.filter((s) => s.status === 'live'));
  }, []);

  return (
    <AutoJoinContext.Provider
      value={{
        ...autoJoin,
        liveSessions,
        setLiveSessions,
      }}
    >
      {children}
    </AutoJoinContext.Provider>
  );
}

export function useAutoJoinContext(): AutoJoinContextValue {
  const ctx = useContext(AutoJoinContext);
  if (!ctx) {
    throw new Error('useAutoJoinContext must be used inside AutoJoinProvider');
  }
  return ctx;
}
