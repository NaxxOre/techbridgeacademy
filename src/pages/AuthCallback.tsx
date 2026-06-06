// src/pages/AuthCallback.tsx
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export default function AuthCallback() {
  const [msg, setMsg] = useState('Finishing sign-in...');

  useEffect(() => {
    (async () => {
      // if the link contains a code, this will create the session
      const { error } = await supabase.auth.exchangeCodeForSession(window.location.href);
      setMsg(error ? `Error: ${error.message}` : 'You are signed in. Redirecting...');
      if (!error) {
        setTimeout(() => { window.location.href = '/courses'; }, 800);
      }
    })();
  }, []);

  return <div className="p-6 text-center">{msg}</div>;
}
