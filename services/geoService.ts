import { Currency } from '../types';

interface GeoData {
  country_code: string;
  currency: string;
  country_name: string;
}

const CACHE_KEY = 'primex_geo_data';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

export const detectUserCurrency = async (): Promise<{ currency: Currency; countryName: string; countryCode: string } | null> => {
  try {
    // Check cache
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      if (Date.now() - timestamp < CACHE_DURATION) {
        return data;
      }
    }

    const res = await fetch('https://ipapi.co/json/');
    if (!res.ok) throw new Error('Failed to fetch geo data');
    
    const data: GeoData = await res.json();
    
    let currency = Currency.USD;
    if (data.country_code === 'MZ') currency = Currency.MZN;
    else if (data.country_code === 'BR') currency = Currency.BRL;
    else if (data.country_code === 'US') currency = Currency.USD;
    else if (['PT', 'DE', 'FR', 'ES', 'IT'].includes(data.country_code)) currency = Currency.EUR;

    const result = { currency, countryName: data.country_name, countryCode: data.country_code };

    // Save to cache
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      data: result,
      timestamp: Date.now()
    }));

    return result;
  } catch (error) {
    console.error('Error detecting location:', error);
    return null;
  }
};
