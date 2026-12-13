import { useCallback, useEffect, useState } from 'react';

export function useExchangeRate() {
  const [state, setState] = useState({ status: 'loading', rate: null, updated: '' });

  const load = useCallback(async () => {
    setState({ status: 'loading', rate: null, updated: '' });
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!response.ok) throw new Error('The rate service returned an error.');
      const data = await response.json();
      if (data.result !== 'success' || !data.rates || !data.rates.INR) throw new Error('The exchange rate is unavailable.');
      setState({
        status: 'ready',
        rate: Number(data.rates.INR),
        updated: new Date(data.time_last_update_utc).toLocaleDateString('en-IN'),
      });
    } catch {
      setState({ status: 'error', rate: null, updated: '' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, retry: load };
}
