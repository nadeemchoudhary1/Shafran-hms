export interface NewsItem {
  id: string;
  slug: {
    ru: string;
    en: string;
    tj: string;
  };
  title: {
    ru: string;
    en: string;
    tj: string;
  };
  date: string;
  category: {
    ru: string;
    en: string;
    tj: string;
  };
  image: string;
  summary: {
    ru: string;
    en: string;
    tj: string;
  };
  content: {
    ru: string;
    en: string;
    tj: string;
  };
}

export const NEWS_ITEMS: NewsItem[] = [
  {
    id: 'visiting-doctors-india-2025',
    slug: {
      ru: 'doktora-iz-indii',
      en: 'outstanding-doctors-from-india',
      tj: 'duhturoni-purtajriba-az-hinduston-sanai-29-umi-oktyabr-ba-markazi-tibbii-shafran-meoyand'
    },
    title: {
      ru: 'Прием ведущих специалистов и трансплантологов из Индии в Душанбе',
      en: 'Consultation & Surgery by Leading Doctors & Transplantologists from India',
      tj: 'Қабули мутахассисон ва трансплантологҳои пешқадами Ҳиндустон дар Душанбе'
    },
    date: '2025-01-15',
    category: {
      ru: 'Специальные гости',
      en: 'Visiting Specialists',
      tj: 'Меҳмонони махсус'
    },
    image: 'https://shafran.tj/wp-content/uploads/2025/01/rakesh-nav-100.jpg',
    summary: {
      ru: 'Медицинский центр «Шафран» регулярно организует визиты высококвалифицированных индийских профессоров, нефрологов и трансплантологов.',
      en: 'Shafran Medical Center regularly organizes visits from top Indian professors, nephrologists, and kidney transplant surgeons.',
      tj: 'Маркази тиббии «Шафран» мунтазам ташрифи профессорон ва трансплантологҳои маруфи Ҳиндустонро ташкил менамояд.'
    },
    content: {
      ru: 'В рамках программы международного медицинского сотрудничества в медицинском центре «Шафран» проводятся консультационные приемы пациентов с тяжелыми заболеваниями почек, печени, органов ЖКТ и опорно-двигательного аппарата. Приемы осуществляются по предварительной записи через службу поддержки и WhatsApp.',
      en: 'As part of our international medical collaboration program, Shafran Medical Center conducts specialized consultation clinics for patients with complex renal, hepatic, gastrointestinal, and orthopedic conditions.',
      tj: 'Дар доираи барномаи ҳамкории байналмилалии тиббӣ дар маркази тиббии «Шафран» қабули беморони дорои бемориҳои вазнин гузаронида мешавад.'
    }
  },
  {
    id: 'dermatology-department-launch',
    slug: {
      ru: 'opytnyj-dermatolog-fajziev-jehson',
      en: 'use-the-service-of-our-new-doctor-dermatologist',
      tj: 'tabibi-botajribai-bemorihoi-pust-va-zuhurshavi-fajziev-jehson'
    },
    title: {
      ru: 'Прием квалифицированного врача-дерматолога Файзиева Жэхсона',
      en: 'Consultation with Experienced Dermatologist Dr. Fayziev Jehson',
      tj: 'Қабули табиби ботаҷрибаи бемориҳои пӯст Файзиев Жэҳсон'
    },
    date: '2024-10-20',
    category: {
      ru: 'Новые услуги',
      en: 'New Services',
      tj: 'Хизматрасониҳои нав'
    },
    image: 'https://shafran.tj/wp-content/uploads/2024/10/nevrolog.jpg',
    summary: {
      ru: 'В центре «Шафран» ведет прием доктор Файзиев Жэхсон по лечению аллергических и воспалительных дерматозов.',
      en: 'Dr. Fayziev Jehson provides consultation and dermatoscopy for skin allergies, eczema, and psoriasis.',
      tj: 'Дар маркази «Шафран» табиб Файзиев Жэҳсон бемориҳои пӯстро табобат менамояд.'
    },
    content: {
      ru: 'Кожные заболевания требуют своевременной и глубокой диагностики. Наш специалист использует современный метод дерматоскопии для исследования новообразований кожи, выявления индивидуальных аллергенов и назначения схемы системного лечения.',
      en: 'Skin conditions require timely and deep diagnostic evaluation. Our dermatologist utilizes state-of-the-art dermatoscopy to examine skin lesions, evaluate allergies, and structure therapy.',
      tj: 'Бемориҳои пӯст ташхиси саривақтиро талаб мекунанд. Мутахассиси мо дерматоскопияи муосирро истифода мебарад.'
    }
  },
  {
    id: 'hematology-analyzer-h360',
    slug: {
      ru: 'ustrojstva-gematologicheskij-analizator-22-parametra-h-360',
      en: 'devices-hematology-analyzer-22-parameters-h-360',
      tj: 'dastgohi-tahlilgari-analizator-gematologii-22-parametrai-h-360'
    },
    title: {
      ru: 'Обновление лаборатории: Внедрение анализатора H-360 (22 параметра)',
      en: 'Laboratory Upgrade: Launching the H-360 22-Parameter Hematology Analyzer',
      tj: 'Навсозии лаборатория: Дастгоҳи анализатори H-360 (22 параметр)'
    },
    date: '2024-06-12',
    category: {
      ru: 'Оборудование',
      en: 'Equipment',
      tj: 'Таҷҳизот'
    },
    image: 'https://shafran.tj/wp-content/uploads/2024/06/skoro-v-medicinskij-centr.jpg',
    summary: {
      ru: 'Лаборатория медицинского центра пополнилась высокоточным гематологическим анализатором нового поколения H-360.',
      en: 'Shafran Medical Center laboratory introduces the high-precision H-360 hematology analyzer for fast automated blood counts.',
      tj: 'Лабораторияи маркази тиббӣ бо дастгоҳи нави гематологии H-360 бой гардонида шуд.'
    },
    content: {
      ru: 'Автоматический гематологический анализатор H-360 позволяет определять 22 параметра крови всего за несколько минут с высокой точностью. Это существенно сокращает время получения результатов анализов для наших пациентов.',
      en: 'The H-360 automated analyzer quantifies 22 hematological parameters within minutes with exceptional clinical accuracy, ensuring rapid turnaround time.',
      tj: 'Анализатори автоматии H-360 имкон медиҳад, ки 22 параметри хунро дар чанд дақиқа бо дақиқияти баланд муайян кунад.'
    }
  }
];
