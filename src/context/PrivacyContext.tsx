import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

interface PrivacyContextValue {
  hidden: boolean;
  toggleHidden: () => void;
  mask: (formatted: string) => string;
}

const PrivacyContext = createContext<PrivacyContextValue | null>(null);

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem('catatuang-privacy') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('catatuang-privacy', hidden ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, [hidden]);

  const toggleHidden = useCallback(() => setHidden((prev) => !prev), []);

  const mask = useCallback(
    (formatted: string) => (hidden ? 'Rp ••••••' : formatted),
    [hidden]
  );

  return (
    <PrivacyContext.Provider value={{ hidden, toggleHidden, mask }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy() {
  const ctx = useContext(PrivacyContext);
  if (!ctx) throw new Error('usePrivacy must be used within PrivacyProvider');
  return ctx;
}
