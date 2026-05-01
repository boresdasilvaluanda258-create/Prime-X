import { Currency, RegionalPricing } from '../types';

export interface ExchangeRates {
  USD: number;
  EUR: number;
  BRL: number;
  MZN: number;
  [key: string]: number;
}

const CACHE_KEY = 'primex_exchange_rates';
const CACHE_DURATION = 60 * 60 * 1000; // 1 hour

let currentRates: ExchangeRates = {
  USD: 1,
  EUR: 0.92,
  BRL: 5.10,
  MZN: 64
};

// Regional Pricing Rules
export const REGIONAL_RULES: Record<string, RegionalPricing> = {
  'MZ': { countryCode: 'MZ', adjustmentFactor: 0.9, currency: Currency.MZN, label: 'África (Moçambique)' },
  'BR': { countryCode: 'BR', adjustmentFactor: 1.0, currency: Currency.BRL, label: 'Brasil' },
  'US': { countryCode: 'US', adjustmentFactor: 1.2, currency: Currency.USD, label: 'Estados Unidos' },
  'DEFAULT': { countryCode: 'US', adjustmentFactor: 1.0, currency: Currency.USD, label: 'Global' }
};

export const fetchExchangeRates = async (): Promise<ExchangeRates> => {
  try {
    // Check cache
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      if (Date.now() - timestamp < CACHE_DURATION) {
        currentRates = data;
        return data;
      }
    }

    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error('Failed to fetch rates');
    
    const data = await res.json();
    const rates = data.rates;

    const newRates: ExchangeRates = {
      USD: 1,
      EUR: rates.EUR || 0.92,
      BRL: rates.BRL || 5.10,
      MZN: rates.MZN || 64
    };

    currentRates = newRates;

    // Save to cache
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      data: newRates,
      timestamp: Date.now()
    }));

    return newRates;
  } catch (error) {
    console.error('Error fetching exchange rates:', error);
    return currentRates;
  }
};

export const getExchangeRates = () => currentRates;

/**
 * Converts price from base (USD) to target currency
 */
export const convertPrice = (amountUSD: number, targetCurrency: Currency): number => {
  const rate = currentRates[targetCurrency];
  if (!rate) return amountUSD;
  return amountUSD * rate;
};

/**
 * Applies regional pricing adjustment
 */
export const applyRegionalPricing = (priceUSD: number, countryCode: string): number => {
  const rule = REGIONAL_RULES[countryCode] || REGIONAL_RULES['DEFAULT'];
  return priceUSD * rule.adjustmentFactor;
};

export const formatPrice = (amount: number, currency: Currency): string => {
  switch (currency) {
    case Currency.USD:
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    case Currency.BRL:
      return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
    case Currency.EUR:
      return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(amount);
    case Currency.MZN:
    default:
      return `${amount.toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MT`;
  }
};

export const getCurrencySymbol = (currency: Currency): string => {
  switch (currency) {
    case Currency.USD: return '$';
    case Currency.EUR: return '€';
    case Currency.BRL: return 'R$';
    case Currency.MZN: default: return 'MT';
  }
};
