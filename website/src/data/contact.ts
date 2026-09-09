export interface ContactInfo {
  clinicName: {
    ru: string;
    en: string;
    tj: string;
  };
  address: {
    ru: string;
    en: string;
    tj: string;
  };
  city: {
    ru: string;
    en: string;
    tj: string;
  };
  landmark: {
    ru: string;
    en: string;
    tj: string;
  };
  phones: string[];
  displayPhones: string[];
  whatsappNumber: string;
  whatsappDisplay: string;
  email: string;
  workingHours: {
    ru: string;
    en: string;
    tj: string;
  };
  socialLinks: {
    facebook?: string;
    instagram?: string;
    telegram?: string;
    youtube?: string;
    whatsapp?: string;
  };
  mapCoordinates: {
    lat: number;
    lng: number;
  };
}

export const CONTACT_DATA: ContactInfo = {
  clinicName: {
    ru: 'Медицинский центр «Шафран»',
    en: 'Shafran Medical Center',
    tj: 'Маркази тиббии «Шафран»'
  },
  address: {
    ru: 'ул. Шерализода, №2',
    en: 'Sheralizoda St, #2',
    tj: 'кӯчаи Шералӣзода, №2'
  },
  city: {
    ru: 'г. Душанбе, Республика Таджикистан',
    en: 'Dushanbe, Republic of Tajikistan',
    tj: 'ш. Душанбе, Ҷумҳурии Тоҷикистон'
  },
  landmark: {
    ru: 'рядом с мясным рынком «Ёвар»',
    en: 'next to "Yovar" meat market',
    tj: 'назди бозори гӯштии «Ёвар»'
  },
  phones: ['+992372500101', '+992900003838', '+992900003939'],
  displayPhones: ['+992 (37) 250 01 01', '+992 900 00 38 38', '+992 900 00 39 39'],
  whatsappNumber: '992900003838',
  whatsappDisplay: '+992 900 00 38 38',
  email: 'info@shafran.tj',
  workingHours: {
    ru: 'Пн - Сб: 08:00 - 18:00 (Воскресенье: дежурный прием)',
    en: 'Mon - Sat: 08:00 - 18:00 (Sunday: duty service)',
    tj: 'Дш - Шн: 08:00 - 18:00 (Якшанбе: қабули навбатдорӣ)'
  },
  socialLinks: {
    facebook: 'https://facebook.com/shafran.tj',
    instagram: 'https://instagram.com/shafran.tj',
    telegram: 'https://t.me/shafrantj',
    whatsapp: 'https://wa.me/992900003838',
    youtube: 'https://youtube.com'
  },
  mapCoordinates: {
    lat: 38.563,
    lng: 68.775
  }
};
