import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.growbro.crm',
  appName: 'GrowBro AI - Whatsapp Pro Max',
  webDir: 'public',
  server: {
    url: 'https://crm.growbro.ai/',
    cleartext: true,
    allowNavigation: [
      'crm.growbro.ai',
      'www.growbro.ai',
      'growbro.ai',
      'razorpay.com',
      'www.razorpay.com',
      'checkout.razorpay.com',
      'api.razorpay.com',
      'cdn.razorpay.com',
      'payments.razorpay.com'
    ]
  }
};

export default config;
