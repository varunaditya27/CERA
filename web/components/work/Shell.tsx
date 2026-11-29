'use client';

import { useCallback, useEffect, useState } from 'react';
import { API } from '@/lib/api';

export default function Shell({ children }: { children: React.ReactNode }) {
  const [up, setUp] = useState<boolean | null>(null);
  const check = useCallback(() => { fetch(`${API}/api/health`).then((r) => setUp(r.ok)).catch(() => setUp(false)); }, []);
  useEffect(() => { check(); const t = setInterval(check, 8000); return () => clearInterval(t); }, [check]);
  return (
    <div className="w-shell">
      {up === false && (
        <div className="w-offline" role="alert">
          The backend is not answering. Start it with <code>make up</code>.
          <button className="w-btn quiet small" onClick={check}>Check again</button>
        </div>
      )}
      <main id="main" className="w-main">{children}</main>
    </div>
  );
}
