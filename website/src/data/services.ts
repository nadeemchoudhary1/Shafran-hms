export interface MedicalService {
  id: string;
  iconName: string;
  title: {
    ru: string;
    en: string;
    tj: string;
  };
  slug: {
    ru: string;
    en: string;
    tj: string;
  };
  shortDescription: {
    ru: string;
    en: string;
    tj: string;
  };
  fullDescription: {
    ru: string;
    en: string;
    tj: string;
  };
  features: {
    ru: string[];
    en: string[];
    tj: string[];
  };
}

export const SERVICES: MedicalService[] = [
  {
    id: 'urology',
    iconName: 'Activity',
    title: {
      ru: 'Урология и Андрология',
      en: 'Urology & Andrology',
      tj: 'Урология ва Андрология'
    },
    slug: {
      ru: 'urolog',
      en: 'urologist',
      tj: 'urolog-2'
    },
    shortDescription: {
      ru: 'Комплексная диагностика и лечение заболеваний почек, мочевого пузыря, предстательной железы и мужского бесплодия.',
      en: 'Comprehensive diagnostics and treatment of kidney, bladder, prostate conditions and male infertility.',
      tj: 'Ташхис ва табобати бемориҳои гурда, масона, простата ва бенаслии мардона.'
    },
    fullDescription: {
      ru: 'Отделение урологии медицинского центра «Шафран» оснащено современным эндоскопическим и ультразвуковым оборудованием экспертного класса. Наш главный врач-уролог проводит малоинвазивные операции, дробление камней в почках (литотрипсия) и лечит воспалительные заболевания.',
      en: 'The Urology Department at Shafran Medical Center is equipped with advanced endoscopic and ultrasound technology. Our urology team performs minimally invasive procedures, lithotripsy for kidney stones, and complex urinary care.',
      tj: 'Шуъбаи урологияи маркази тиббии «Шафран» бо дастгоҳҳои муосири эндоскопӣ ва ултрасадоӣ муҷаҳҳаз гардидааст.'
    },
    features: {
      ru: ['Консультация уролога-андролога', 'УЗИ почек и мочевого пузыря', 'Лечение мочекаменной болезни', 'Эндоскопическая урохирургия'],
      en: ['Urologist & Andrologist consultation', 'Kidney & Bladder Ultrasound', 'Kidney stone lithotripsy', 'Endoscopic urosurgery'],
      tj: ['Машварати уролог-андролог', 'УЗИ-и гурда ва масона', 'Табобати санги гурда', 'Ҷарроҳии эндоскопӣ']
    }
  },
  {
    id: 'gynecology',
    iconName: 'HeartPulse',
    title: {
      ru: 'Гинекология',
      en: 'Gynecology',
      tj: 'Гинекология'
    },
    slug: {
      ru: 'ginekolog',
      en: 'gynecologist',
      tj: 'ginekolog-2'
    },
    shortDescription: {
      ru: 'Женское здоровье, ведение беременности, кольпоскопия, гормональная терапия и гинекологическая хирургия.',
      en: 'Women health, prenatal care, colposcopy, hormonal therapy, and gynecological surgery.',
      tj: 'Саломатии занон, пайгирии ҳомиладорӣ, кольпоскопия ва ҷарроҳии гинекологӣ.'
    },
    fullDescription: {
      ru: 'Отделение гинекологии предлагает полный спектр услуг по сохранению женского здоровья. Мы проводим профилактические осмотры, кольпоскопию, ультразвуковую диагностику органов малого таза, а также лечение женского бесплодия.',
      en: 'Our Gynecology Department offers comprehensive care for women of all ages, including routine checkups, colposcopy, pelvic ultrasound, and infertility management.',
      tj: 'Шуъбаи гинекология маҷмӯи пурраи хизматрасониҳоро барои ҳифзи саломатии занон пешниҳод менамояд.'
    },
    features: {
      ru: ['Прием акушера-гинеколога', 'Кольпоскопия шейки матки', 'УЗИ органов малого таза', 'Планирование и ведение беременности'],
      en: ['Obstetrician-Gynecologist consultation', 'Cervical colposcopy', 'Pelvic ultrasound', 'Pregnancy planning & care'],
      tj: ['Машварати гинеколог', 'Кольпоскопия', 'УЗИ-и аъзои коси хурд', 'Пайгирии ҳомиладорӣ']
    }
  },
  {
    id: 'traumatology',
    iconName: 'Bone',
    title: {
      ru: 'Травматология и Ортопедия',
      en: 'Traumatology & Orthopedics',
      tj: 'Травматология ва Ортопедия'
    },
    slug: {
      ru: 'travmatolog-ortoped',
      en: 'traumatologist-orthopedist',
      tj: 'travmatolog-ortoped-tj'
    },
    shortDescription: {
      ru: 'Лечение переломов, вывихов, артрозов, патологий позвоночника и суставов.',
      en: 'Treatment of fractures, dislocations, osteoarthritis, and joint diseases.',
      tj: 'Табобати шикастани устухонҳо, баромадани буғумҳо ва остеоартроз.'
    },
    fullDescription: {
      ru: 'Специалисты отделения травматологии и ортопедии оказывают неотложную и плановую помощь при повреждениях опорно-двигательного аппарата, проводят эндопротезирование и артроскопию.',
      en: 'Our traumatologists and orthopedic surgeons provide urgent and elective care for musculoskeletal injuries, joint pain, arthroscopy, and rehabilitation.',
      tj: 'Мутахассисони шуъбаи травматология ва ортопедия ба захмҳо ва бемориҳои устухону буғумҳо ёрӣ мерасонанд.'
    },
    features: {
      ru: ['Вправление вывихов и репозиция переломов', 'Лечение артрозов и артритов', 'Внутрисуставные инъекции', 'Консультации специалистов из Индии'],
      en: ['Fracture reduction & immobilization', 'Osteoarthritis & Joint therapy', 'Intra-articular injections', 'Visiting Indian specialist consultations'],
      tj: ['Гузоштани шина ва гипсование', 'Табобати артроз ва артрит', 'Машварати мутахассисони хориҷӣ']
    }
  },
  {
    id: 'pediatrics',
    iconName: 'Baby',
    title: {
      ru: 'Педиатрия',
      en: 'Pediatrics',
      tj: 'Педиатрия'
    },
    slug: {
      ru: 'pediatr',
      en: 'pediatrician',
      tj: 'pediatr-2'
    },
    shortDescription: {
      ru: 'Забота о здоровье детей с рождения до 18 лет, плановые осмотры, вакцинация и лечение детских инфекций.',
      en: 'Child healthcare from newborn to 18 years, growth monitoring, vaccinations, and pediatric consultations.',
      tj: 'Ғамхорӣ дар бораи саломатии кӯдакон аз таваллуд то 18-солагӣ.'
    },
    fullDescription: {
      ru: 'В центре «Шафран» работают опытные педиатры, создающие добрую и комфортную атмосферу для каждого ребенка. Мы проводим детальные осмотры и составляем индивидуальные планы лечения.',
      en: 'At Shafran, our pediatricians offer compassionate medical care for infants, children, and teens, helping parents safeguard their child health and development.',
      tj: 'Дар маркази «Шафран» педиатрҳои ботаҷриба кор мекунанд, ки барои ҳар як кӯдак муҳити бароҳат эҷод мекунанд.'
    },
    features: {
      ru: ['Плановый осмотр педиатра', 'Лечение ОРВИ и детских инфекций', 'Мониторинг развития младенцев', 'Консультации неонатолога'],
      en: ['Pediatric check-up', 'Child infection treatment', 'Infant growth tracking', 'Neonatal consultation'],
      tj: ['Муоинаи педиатр', 'Табобати бемориҳои кӯдакона', 'Назорати афзоиши тифлон']
    }
  },
  {
    id: 'ent',
    iconName: 'Stethoscope',
    title: {
      ru: 'Оториноларингология (ЛОР)',
      en: 'Otolaryngology (ENT)',
      tj: 'Оториноларингология (ЛОР)'
    },
    slug: {
      ru: 'lor',
      en: 'ent',
      tj: 'lor-2'
    },
    shortDescription: {
      ru: 'Диагностика и лечение заболеваний уха, горла, носа, гайморитов, отитов и тонзиллитов.',
      en: 'Diagnostics and treatment of ear, nose, and throat diseases, sinusitis, otitis, and tonsillitis.',
      tj: 'Ташхис ва табобати бемориҳои гӯш, бинӣ ва ҳалқ.'
    },
    fullDescription: {
      ru: 'ЛОР-отделение проводит процедурное и хирургическое лечение заболеваний ЛОР-органов с использованием видеоэндоскопии.',
      en: 'The ENT Department offers endoscopic evaluations, sinus treatments, tonsil care, and hearing assessments.',
      tj: 'Шуъбаи ЛОР бо истифода аз видеоэндоскопия бемориҳои гӯш, бинӣ ва ҳалқро табобат мекунад.'
    },
    features: {
      ru: ['Видеоэндоскопия ЛОР-органов', 'Промывание миндалин и пазух носа', 'Лечение отитов и гайморитов', 'Удаление полипов и аденоидов'],
      en: ['ENT Video endoscopy', 'Sinus and tonsil lavage', 'Otitis & Sinusitis management', 'Polyp & Adenoid consultation'],
      tj: ['Видеоэндоскопияи аъзои ЛОР', 'Шустани муғҷаҳо ва ҷавфҳои бинӣ', 'Табобати отит ва гайморит']
    }
  },
  {
    id: 'general-surgery',
    iconName: 'Syringe',
    title: {
      ru: 'Общая и Пластическая Хирургия',
      en: 'General & Plastic Surgery',
      tj: 'Ҷарроҳии умумӣ ва пластикӣ'
    },
    slug: {
      ru: 'obshhij-hirurg',
      en: 'general-surgeon',
      tj: 'jarrohi-umumi'
    },
    shortDescription: {
      ru: 'Малоинвазивная хирургия, грыжесечение, удаление новообразований кожи и пластические операции.',
      en: 'Minimally invasive surgery, hernia repair, skin lesion removal, and cosmetic surgical procedures.',
      tj: 'Ҷарроҳии камтарини таҷовузкорӣ, бартараф кардани грыжа ва ҷарроҳии пластикӣ.'
    },
    fullDescription: {
      ru: 'Наши хирурги используют современные антисептические и лапароскопические методики для быстрой реабилитации пациентов.',
      en: 'Our surgical team performs abdominal surgeries, skin lesion removals, and aesthetic plastic procedures with high precision.',
      tj: 'Ҷарроҳони мо усулҳои муосири лапароскопиро барои шифоёбии тезтари беморон истифода мебаранд.'
    },
    features: {
      ru: ['Амбулаторная хирургия', 'Лечение грыж передней брюшной стенки', 'Удаление атером, липом', 'Пластическая хирургия'],
      en: ['Outpatient surgery', 'Hernia repair surgery', 'Skin lesion & lipoma removal', 'Plastic & aesthetic surgery'],
      tj: ['Ҷарроҳии амбулаторӣ', 'Табобати грыжа', 'Ҷарроҳии пластикӣ']
    }
  },
  {
    id: 'cardiology',
    iconName: 'Heart',
    title: {
      ru: 'Кардиология и Функциональная Диагностика',
      en: 'Cardiology & Functional Diagnostics',
      tj: 'Кардиология ва Ташхиси функсионалӣ'
    },
    slug: {
      ru: 'kardiolog',
      en: 'cardiologist',
      tj: 'kardiolog-2'
    },
    shortDescription: {
      ru: 'Диагностика гипертонии, аритмии, ишемической болезни сердца, проведение ЭКГ и ЭЭГ.',
      en: 'Diagnosis of hypertension, arrhythmia, ischemic heart disease, ECG, and EEG studies.',
      tj: 'Ташхиси гипертония, аритмия, бемории ишемиявии дил, ЭКГ ва ЭЭГ.'
    },
    fullDescription: {
      ru: 'Отделение кардиологии обеспечивает комплексную оценку сердечно-сосудистой системы с помощью ЭКГ, холтеровского мониторирования и УЗИ сердца.',
      en: 'The Cardiology Department evaluates cardiovascular health using state-of-the-art ECG, Echocardiography, and Holter monitoring.',
      tj: 'Шуъбаи кардиология арзёбии пӯрраи системаи дилу рагҳоро тавассути ЭКГ ва УЗИ-и дил анҷом медиҳад.'
    },
    features: {
      ru: ['Электрокардиография (ЭКГ)', 'Электроэнцефалография (ЭЭГ)', 'УЗИ сердца (ЭхоКГ)', 'Лечение гипертонии и аритмии'],
      en: ['Electrocardiogram (ECG)', 'Electroencephalogram (EEG)', 'Echocardiography (EchoCG)', 'Hypertension & Arrhythmia care'],
      tj: ['Электрокардиография (ЭКГ)', 'Электроэнцефалография (ЭЭГ)', 'УЗИ-и дил', 'Табобати гипертония']
    }
  },
  {
    id: 'ultrasound',
    iconName: 'Scan',
    title: {
      ru: 'УЗИ Диагностика',
      en: 'Ultrasound Diagnostics (UZI)',
      tj: 'Ташхиси УЗИ'
    },
    slug: {
      ru: 'usluga-uzi',
      en: 'ultrasound-service',
      tj: 'hizmatrasonii-uzi'
    },
    shortDescription: {
      ru: 'Ультразвуковое исследование органов брюшной полости, почек, щитовидной железы, сосудов и органов малого таза.',
      en: 'Ultrasound scans of abdominal organs, kidneys, thyroid gland, blood vessels, and pelvis.',
      tj: 'Муоинаи ултрасадоии аъзои шикам, гурдаҳо, ғадуди сипаршакл ва рагҳо.'
    },
    fullDescription: {
      ru: 'Ультразвуковая диагностика экспертного уровня на современном сканере с допплерографией.',
      en: 'High-resolution ultrasound imaging with Doppler flow studies for comprehensive organ evaluations.',
      tj: 'Ташхиси ултрасадоии дараҷаи экспертӣ дар дастгоҳи муосир.'
    },
    features: {
      ru: ['УЗИ органов брюшной полости', 'Допплерография сосудов (УЗДГ)', 'УЗИ щитовидной и молочных желез', 'УЗИ в акушерстве и гинекологии'],
      en: ['Abdominal ultrasound', 'Vascular Doppler ultrasound', 'Thyroid & Breast scan', 'OB/GYN Ultrasound'],
      tj: ['УЗИ-и аъзои шикам', 'Допплерографияи рагҳо', 'УЗИ-и ғадуди сипаршакл']
    }
  }
];
