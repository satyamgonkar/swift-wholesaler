import { useEffect, useState } from 'react';
import { Agentation } from 'agentation';

const ENDPOINT = 'http://localhost:4747';

export default function AgentationOverlay() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      setEnabled(true);
    }
  }, []);

  if (!enabled) return null;
  return <Agentation endpoint={ENDPOINT} />;
}
