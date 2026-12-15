export type Lang = 'en' | 'gu';
export const DICT: Record<Lang, Record<string, string>> = {
  en: {
    dash: 'Inventory & Profit Dashboard',
    grey: 'Grey Saree Purchase',
    printing: 'Digital Printing Job Work',
    products: 'Saree Designs & Costing',
    scanner: 'QR & Barcode Scanner',
    orders: 'Amazon Global Orders',
    finance: 'Ledger, Settlements & Ads',
    reports: 'ERP Reports & Export',
    settings: 'Company, Roles & Migration',
  },
  gu: {
    dash: 'ઇન્વેન્ટરી અને નફા ડેશબોર્ડ',
    grey: 'ગ્રે સાડી ખરીદી અને સ્ટોક',
    printing: 'ડિજિટલ પ્રિન્ટિંગ જોબ વર્ક',
    products: 'સાડી ડિઝાઇન અને કોસ્ટિંગ',
    scanner: 'QR અને બારકોડ સ્કેનર',
    orders: 'એમેઝોન ગ્લોબલ ઓર્ડર્સ',
    finance: 'ખાતાવહી, સેટલમેન્ટ અને જાહેરાત',
    reports: 'ERP રિપોર્ટ્સ અને એક્સપોર્ટ',
    settings: 'કંપની, યુઝર્સ અને ડેટા માઇગ્રેશન',
  }
};
