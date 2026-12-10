import { ShippingCarrier } from '../types';

export const DEFAULT_SHIPPING_CARRIERS: ShippingCarrier[] = [
  {
    id: 'SMSA',
    nameAr: 'سمسا إكسبريس (SMSA)',
    nameEn: 'SMSA Express',
    trackingUrlTemplate: 'https://www.smsaexpress.com/sa/en/trackingdetails?tracknumbers={tracking}',
    isActive: true
  },
  {
    id: 'Aramex',
    nameAr: 'أرامكس (Aramex)',
    nameEn: 'Aramex',
    trackingUrlTemplate: 'https://www.aramex.com/sa/ar/track/results?ShipmentNumber={tracking}',
    isActive: true
  },
  {
    id: 'SPL',
    nameAr: 'سبل البريد السعودي (SPL)',
    nameEn: 'Saudi Post SPL',
    trackingUrlTemplate: 'https://splonline.com.sa/ar/track/?track={tracking}',
    isActive: true
  },
  {
    id: 'JT',
    nameAr: 'جي آند تي إكسبريس (J&T)',
    nameEn: 'J&T Express KSA',
    trackingUrlTemplate: 'https://www.jtexpress-sa.com/trajectoryQuery?bills={tracking}',
    isActive: true
  },
  {
    id: 'RedBox',
    nameAr: 'ريد بوكس (RedBox)',
    nameEn: 'RedBox KSA',
    trackingUrlTemplate: 'https://redboxsa.com/track/{tracking}',
    isActive: true
  },
  {
    id: 'Fastlo',
    nameAr: 'فاستلو (Fastlo)',
    nameEn: 'Fastlo',
    trackingUrlTemplate: 'https://fastlo.com/track/{tracking}',
    isActive: true
  }
];
