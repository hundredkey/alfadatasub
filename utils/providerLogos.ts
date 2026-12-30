export const PROVIDER_LOGOS: Record<string, any> = {
  // Telecom Networks
  mtn: require('../assets/images/networks/mtn.png'),
  glo: require('../assets/images/networks/glo.png'),
  airtel: require('../assets/images/networks/airtel.png'),
  '9mobile': require('../assets/images/networks/9mobile.png'),

  // Cable TV
  gotv: require('../assets/images/cable/gotv.png'),
  dstv: require('../assets/images/cable/dstv.png'),
  startimes: require('../assets/images/cable/startimes.png'),
  showmax: require('../assets/images/cable/showmax.png'),
  netflix: require('../assets/images/cable/netflix.png'),

  // Electricity
  ikeja: require('../assets/images/electricity/ikeja.jpg'),
  eko: require('../assets/images/electricity/eko.jpg'),
  ibadan: require('../assets/images/electricity/ibadan.jpg'),
  abuja: require('../assets/images/electricity/abuja.jpg'),
  phdc: require('../assets/images/electricity/phdc.jpg'),
  kaduna: require('../assets/images/electricity/kaduna.jpg'),
  jos: require('../assets/images/electricity/jos.jpg'),
  enugu: require('../assets/images/electricity/enugu.jpg'),
  benin: require('../assets/images/electricity/benin.jpg'),
  yola: require('../assets/images/electricity/yola.jpg'),
  aba: require('../assets/images/electricity/aba.jpg'),
  kano: require('../assets/images/electricity/kano.jpg'),

  // Exams
  waec: require('../assets/images/exams/waec.png'),
  neco: require('../assets/images/exams/neco.png'),
  nabteb: require('../assets/images/exams/nabteb.png'),
  jamb: require('../assets/images/exams/jamb.png'),
};

export interface ProviderResult {
  name: string;
  logo: any;
  category: 'network' | 'cable' | 'electricity' | 'exam' | 'other';
}

/**
 * Extracts the provider name and logo primarily by scanning `servicedesc`,
 * and falls back to other transaction fields like `servicename`, `type`, etc.
 */
export function getProviderInfo(
  ...sources: (string | undefined | null)[]
): ProviderResult | null {
  const text = sources
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .join(' ')
    .toLowerCase();

  if (!text) return null;

  // 1. Cable TV Providers (Check specific words first)
  if (text.includes('gotv') || text.includes('go tv') || text.includes('go-tv')) {
    return { name: 'GOtv', logo: PROVIDER_LOGOS.gotv, category: 'cable' };
  }
  if (text.includes('dstv') || text.includes('ds tv') || text.includes('ds-tv')) {
    return { name: 'DStv', logo: PROVIDER_LOGOS.dstv, category: 'cable' };
  }
  if (text.includes('startimes') || text.includes('star times') || text.includes('startime')) {
    return { name: 'Startimes', logo: PROVIDER_LOGOS.startimes, category: 'cable' };
  }
  if (text.includes('showmax') || text.includes('show max')) {
    return { name: 'Showmax', logo: PROVIDER_LOGOS.showmax, category: 'cable' };
  }
  if (text.includes('netflix')) {
    return { name: 'Netflix', logo: PROVIDER_LOGOS.netflix, category: 'cable' };
  }

  // 2. Telecom Networks
  if (text.includes('mtn')) {
    return { name: 'MTN', logo: PROVIDER_LOGOS.mtn, category: 'network' };
  }
  if (text.includes('glo') || text.includes('gloworld')) {
    return { name: 'Glo', logo: PROVIDER_LOGOS.glo, category: 'network' };
  }
  if (text.includes('airtel')) {
    return { name: 'Airtel', logo: PROVIDER_LOGOS.airtel, category: 'network' };
  }
  if (
    text.includes('9mobile') ||
    text.includes('9 mobile') ||
    text.includes('9-mobile') ||
    text.includes('etisalat')
  ) {
    return { name: '9mobile', logo: PROVIDER_LOGOS['9mobile'], category: 'network' };
  }

  // 3. Electricity Billers
  if (text.includes('ikeja') || text.includes('ikedc')) {
    return { name: 'Ikeja Electric (IKEDC)', logo: PROVIDER_LOGOS.ikeja, category: 'electricity' };
  }
  if (text.includes('eko') || text.includes('ekedc')) {
    return { name: 'Eko Electric (EKEDC)', logo: PROVIDER_LOGOS.eko, category: 'electricity' };
  }
  if (text.includes('abuja') || text.includes('aedc')) {
    return { name: 'Abuja Electric (AEDC)', logo: PROVIDER_LOGOS.abuja, category: 'electricity' };
  }
  if (text.includes('ibadan') || text.includes('ibedc')) {
    return { name: 'Ibadan Electric (IBEDC)', logo: PROVIDER_LOGOS.ibadan, category: 'electricity' };
  }
  if (text.includes('enugu') || text.includes('eedc')) {
    return { name: 'Enugu Electric (EEDC)', logo: PROVIDER_LOGOS.enugu, category: 'electricity' };
  }
  if (text.includes('kano') || text.includes('kedco')) {
    return { name: 'Kano Electric (KEDCO)', logo: PROVIDER_LOGOS.kano, category: 'electricity' };
  }
  if (text.includes('port harcourt') || text.includes('phed') || text.includes('phdc')) {
    return { name: 'Port Harcourt Electric (PHED)', logo: PROVIDER_LOGOS.phdc, category: 'electricity' };
  }
  if (text.includes('jos') || text.includes('jed')) {
    return { name: 'Jos Electric (JED)', logo: PROVIDER_LOGOS.jos, category: 'electricity' };
  }
  if (text.includes('kaduna') || text.includes('kaedco')) {
    return { name: 'Kaduna Electric (KAEDCO)', logo: PROVIDER_LOGOS.kaduna, category: 'electricity' };
  }
  if (text.includes('benin') || text.includes('bedc')) {
    return { name: 'Benin Electric (BEDC)', logo: PROVIDER_LOGOS.benin, category: 'electricity' };
  }
  if (text.includes('yola') || text.includes('yedc')) {
    return { name: 'Yola Electric (YEDC)', logo: PROVIDER_LOGOS.yola, category: 'electricity' };
  }
  if (text.includes('aba') || text.includes('aple')) {
    return { name: 'Aba Electric (APLE)', logo: PROVIDER_LOGOS.aba, category: 'electricity' };
  }

  // 4. Exam Pin Providers
  if (text.includes('waec')) {
    return { name: 'WAEC', logo: PROVIDER_LOGOS.waec, category: 'exam' };
  }
  if (text.includes('neco')) {
    return { name: 'NECO', logo: PROVIDER_LOGOS.neco, category: 'exam' };
  }
  if (text.includes('nabteb')) {
    return { name: 'NABTEB', logo: PROVIDER_LOGOS.nabteb, category: 'exam' };
  }
  if (text.includes('jamb')) {
    return { name: 'JAMB', logo: PROVIDER_LOGOS.jamb, category: 'exam' };
  }

  return null;
}

export function getProviderLogo(...sources: (string | undefined | null)[]): any {
  return getProviderInfo(...sources)?.logo || null;
}

export function getProviderName(...sources: (string | undefined | null)[]): string | null {
  return getProviderInfo(...sources)?.name || null;
}
