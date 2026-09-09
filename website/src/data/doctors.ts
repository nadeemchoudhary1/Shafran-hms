export interface Doctor {
  id: string;
  name: {
    ru: string;
    en: string;
    tj: string;
  };
  specialty: {
    ru: string;
    en: string;
    tj: string;
  };
  slug: {
    ru: string;
    en: string;
    tj: string;
  };
  experienceYears?: number;
  image: string;
  bio: {
    ru: string;
    en: string;
    tj: string;
  };
  qualifications: {
    ru: string[];
    en: string[];
    tj: string[];
  };
  isVisitingDoctor?: boolean;
  country?: string;
  phone?: string;
}

export const DOCTORS: Doctor[] = [
  {
    id: 'solihov-dilshod',
    name: {
      ru: 'Д-р Солихов Дилшод Нигматович',
      en: 'Dr. Solihov Dilshod Nigmatovich',
      tj: 'Д-р Солиҳов Дилшод Нигматович'
    },
    specialty: {
      ru: 'Уролог-андролог, Главный врач',
      en: 'Urologist-Andrologist, Chief Physician',
      tj: 'Уролог-андролог, Табиби асосӣ'
    },
    slug: {
      ru: 'solihov-dilshod-nigmatovich',
      en: 'urologist',
      tj: 'urolog-2'
    },
    experienceYears: 18,
    image: '/assets/doctors/dr-solihov-director.jpg',
    bio: {
      ru: 'Высококвалифицированный специалист по лечению заболеваний мочеполовой системы, эндоскопической и малоинвазивной урохирургии в Душанбе.',
      en: 'Highly qualified specialist in genitourinary treatment, endoscopic and minimally invasive urosurgery in Dushanbe.',
      tj: 'Мутахассиси баландихтисос оид ба табобати бемориҳои системаи пешобу таносул ва ҷарроҳии эндоскопии урологӣ.'
    },
    qualifications: {
      ru: ['Высшая квалификационная категория', 'Член Ассоциации урологов Таджикистана', 'Стажировки в ведущих клиниках СНГ'],
      en: ['Highest qualification category', 'Member of the Association of Urologists of Tajikistan', 'Internships in leading CIS clinics'],
      tj: ['Дараҷаи олии касбӣ', 'Аъзои Ассотсиатсияи урологҳои Тоҷикистон']
    }
  },
  {
    id: 'fajziev-jehson',
    name: {
      ru: 'Д-р Файзиев Жэхсон',
      en: 'Dr. Fayziev Jehson',
      tj: 'Д-р Файзиев Жэҳсон'
    },
    specialty: {
      ru: 'Дерматолог, Венеролог',
      en: 'Dermatologist, Venereologist',
      tj: 'Дерматолог, Врачи бемориҳои пӯст'
    },
    slug: {
      ru: 'opytnyj-dermatolog-fajziev-jehson',
      en: 'use-the-service-of-our-new-doctor-dermatologist',
      tj: 'tabibi-botajribai-bemorihoi-pust-va-zuhurshavi-fajziev-jehson'
    },
    experienceYears: 12,
    image: '/assets/doctors/dr-nevrolog.jpg',
    bio: {
      ru: 'Опытный дерматолог по диагностике и лечению острых и хронических заболеваний кожи, дерматитов, аллергических реакций.',
      en: 'Experienced dermatologist specializing in diagnosing and treating acute and chronic skin conditions and allergies.',
      tj: 'Табиби ботаҷрибаи бемориҳои пӯст ва зуҳуршавии аллергӣ.'
    },
    qualifications: {
      ru: ['Специалист по дерматоскопии', 'Лечение хронических дерматозов'],
      en: ['Dermatoscopy specialist', 'Treatment of chronic dermatoses'],
      tj: ['Мутахассиси дерматоскопия', 'Табобати бемориҳои пӯст']
    }
  },
  {
    id: 'dr-rakesh-india',
    name: {
      ru: 'Д-р Ракеш Рай (Индия)',
      en: 'Dr. Rakesh Rai (India)',
      tj: 'Д-р Ракеш Рай (Ҳиндустон)'
    },
    specialty: {
      ru: 'Трансплантолог, Уролог-хирург',
      en: 'Transplantologist, Urologist Surgeon',
      tj: 'Трансплантолог, Ҷарроҳи уролог'
    },
    slug: {
      ru: 'nefrolog-i-transplantolog-pochek-iz-indii-v-dushanbe-tadzhikistan',
      en: 'outstanding-doctors-from-india',
      tj: 'duhturoni-purtajriba-az-hinduston-sanai-29-umi-oktyabr-ba-markazi-tibbii-shafran-meoyand'
    },
    experienceYears: 20,
    isVisitingDoctor: true,
    country: 'Индия / India',
    image: '/assets/doctors/dr-rakesh-rai.jpg',
    bio: {
      ru: 'Ведущий индийский трансплантолог почек и уролог. Приезжает в медицинский центр «Шафран» для консультирования и операций.',
      en: 'Leading Indian kidney transplant surgeon and urologist visiting Shafran Medical Center for consultations and complex surgeries.',
      tj: 'Ҷарроҳ-трансплантолог ва урологи шинохтаи Ҳиндустон.'
    },
    qualifications: {
      ru: ['Более 1500 успешных трансплантаций почек', 'Профессор хирургии'],
      en: ['Over 1,500 successful kidney transplants', 'Professor of Surgery'],
      tj: ['Зиёда аз 1500 пайвандсозии муваффақонаи гурда']
    }
  },
  {
    id: 'dr-anand-ratan',
    name: {
      ru: 'Д-р Ананд Ратан (Индия)',
      en: 'Dr. Anand Ratan (India)',
      tj: 'Д-р Ананд Ратан (Ҳиндустон)'
    },
    specialty: {
      ru: 'Гастроэнтеролог, Гепатолог',
      en: 'Gastroenterologist, Hepatologist',
      tj: 'Гастроэнтеролог, Гепатолог'
    },
    slug: {
      ru: 'gastrojenterolog',
      en: 'gastrojenterolog-2',
      tj: 'gastrojenterolog-tj'
    },
    experienceYears: 15,
    isVisitingDoctor: true,
    country: 'Индия / India',
    image: '/assets/doctors/dr-anand-ratan.jpg',
    bio: {
      ru: 'Специалист по диагностике и лечению сложных заболеваний ЖКТ, печени и поджелудочной железы.',
      en: 'Specialist in complex GI, liver, and pancreatic diseases.',
      tj: 'Мутахассиси табобати бемориҳои узвҳои ҳозима ва ҷигар.'
    },
    qualifications: {
      ru: ['Экспертная эндоскопия', 'Лечение гепатитов и циррозов'],
      en: ['Expert endoscopy', 'Hepatitis & cirrhosis management'],
      tj: ['Мутахассиси эндоскопияи муосир']
    }
  },
  {
    id: 'dr-shweta-agarwal',
    name: {
      ru: 'Д-р Швета Агарвал (Индия)',
      en: 'Dr. Shweta Agarwal (India)',
      tj: 'Д-р Швета Агарвал (Ҳиндустон)'
    },
    specialty: {
      ru: 'Педиатр, Неонатолог',
      en: 'Pediatrician, Neonatologist',
      tj: 'Педиатр, Неонатолог'
    },
    slug: {
      ru: 'pediatr',
      en: 'pediatrician',
      tj: 'pediatr-2'
    },
    experienceYears: 14,
    isVisitingDoctor: true,
    country: 'Индия / India',
    image: '/assets/doctors/dr-india-specialists.jpg',
    bio: {
      ru: 'Эксперт в области детского здоровья, раннего развития и профилактики детских патологий.',
      en: 'Expert in pediatric health, infant monitoring, and childhood disease prevention.',
      tj: 'Мутахассиси ботаҷрибаи бемориҳои кӯдакона.'
    },
    qualifications: {
      ru: ['Международная квалификация по педиатрии', 'Консультант по неонатологии'],
      en: ['International pediatric board certified', 'Neonatology consultant'],
      tj: ['Шаҳодатномаи байналмилалии педиатрия']
    }
  },
  {
    id: 'dr-sidhart-india',
    name: {
      ru: 'Д-р Сидхарт (Индия)',
      en: 'Dr. Sidhart (India)',
      tj: 'Д-р Сидҳарт (Ҳиндустон)'
    },
    specialty: {
      ru: 'Оториноларинголог (ЛОР-хирург)',
      en: 'Otolaryngologist (ENT Surgeon)',
      tj: 'Оториноларинголог (ЛОР-ҷарроҳ)'
    },
    slug: {
      ru: 'lor',
      en: 'ent',
      tj: 'lor-2'
    },
    experienceYears: 16,
    isVisitingDoctor: true,
    country: 'Индия / India',
    image: '/assets/doctors/dr-sidhart-ent.jpg',
    bio: {
      ru: 'Высококлассный ЛОР-врач по эндоскопическим операциям на носу, горле и ушах.',
      en: 'High-caliber ENT surgeon specializing in endoscopic sinus and throat procedures.',
      tj: 'Ҷарроҳи ЛОР барои амалиётҳои эндоскопии гӯш, бинӣ ва ҳалқ.'
    },
    qualifications: {
      ru: ['Микрохирургия уха и гортани', 'Эндоскопия околоносовых пазух'],
      en: ['Ear and larynx microsurgery', 'Sinus endoscopy specialist'],
      tj: ['Мутахассиси микроҷарроҳии гӯш ва бинӣ']
    }
  }
];
