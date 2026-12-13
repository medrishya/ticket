'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

interface UserContextValue {
  userId: string;
  setUserId: (id: string) => void;
  regenerateUserId: () => void;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);
const STORAGE_KEY = 'ticket_app_user_id';

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserIdState] = useState<string>('');

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setUserIdState(stored);
    } else {
      const generated = crypto.randomUUID();
      localStorage.setItem(STORAGE_KEY, generated);
      setUserIdState(generated);
    }
  }, []);

  const setUserId = (id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    setUserIdState(id);
  };

  const regenerateUserId = () => {
    setUserId(crypto.randomUUID());
  };

  return (
    <UserContext.Provider value={{ userId, setUserId, regenerateUserId }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within a UserProvider');
  return ctx;
}
