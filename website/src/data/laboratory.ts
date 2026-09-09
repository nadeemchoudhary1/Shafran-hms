export interface LabTestCategory {
  id: string;
  name: {
    ru: string;
    en: string;
    tj: string;
  };
  description: {
    ru: string;
    en: string;
    tj: string;
  };
}

export interface LabTestItem {
  id: string;
  categoryId: string;
  code: string;
  name: {
    ru: string;
    en: string;
    tj: string;
  };
  priceTJS: number;
  sampleType: {
    ru: string;
    en: string;
    tj: string;
  };
  turnaroundTime: {
    ru: string;
    en: string;
    tj: string;
  };
  description?: {
    ru: string;
    en: string;
    tj: string;
  };
}

export const LAB_CATEGORIES: LabTestCategory[] = [
  {
    id: 'clinical',
    name: {
      ru: 'Клинические исследования крови и мочи',
      en: 'Clinical Blood & Urine Analysis',
      tj: 'Таҳлилҳои клиникии хун ва пешоб'
    },
    description: {
      ru: 'Общий анализ крови с лейкоцитарной формулой, СОЭ, общий анализ мочи и кала.',
      en: 'Complete Blood Count (CBC) with differential, ESR, urinalysis, and stool tests.',
      tj: 'Таҳлили умумии хун ва пешоб.'
    }
  },
  {
    id: 'biochemical',
    name: {
      ru: 'Биохимические исследования крови',
      en: 'Biochemical Blood Studies',
      tj: 'Таҳлилҳои биохимии хун'
    },
    description: {
      ru: 'Печеночные пробы (АЛТ, АСТ, Билирубин), почечные показатели (Креатинин, Мочевина), глюкоза, липидный профиль.',
      en: 'Liver panel (ALT, AST, Bilirubin), renal panel (Creatinine, Urea), glucose, lipid profile.',
      tj: 'Нишондиҳандаҳои ҷигар ва гурда, глюкоза ва липидҳо.'
    }
  },
  {
    id: 'hormones',
    name: {
      ru: 'Гормональные исследования',
      en: 'Hormonal Studies',
      tj: 'Таҳлили гормонҳо'
    },
    description: {
      ru: 'Гормоны щитовидной железы (ТТГ, Т3, Т4), половые гормоны (Тестостерон, Пролактин, Эстроген, ФСГ, ЛГ).',
      en: 'Thyroid hormones (TSH, T3, T4), reproductive hormones (Testosterone, Prolactin, Estrogen, FSH, LH).',
      tj: 'Гормонҳои ғадуди сипаршакл ва гормонҳои ҷинсӣ.'
    }
  },
  {
    id: 'infections',
    name: {
      ru: 'Инфекционные маркеры и ИФА',
      en: 'Infectious Markers & ELISA',
      tj: 'Маркерҳои сироятӣ ва ИФА'
    },
    description: {
      ru: 'Маркеры гепатитов B и C, ВИЧ, сифилис, TORCH-инфекции, ПЦР-диагностика.',
      en: 'Hepatitis B & C markers, HIV, Syphilis, TORCH panel, and PCR testing.',
      tj: 'Маркерҳои гепатит, ВИЧ, сифилис ва ПЦР.'
    }
  },
  {
    id: 'tumor-markers',
    name: {
      ru: 'Онкомаркеры',
      en: 'Tumor Markers',
      tj: 'Онкомаркерҳо'
    },
    description: {
      ru: 'ПСА общий и свободный, СА-125, РЭА, АФП, СА 19-9.',
      en: 'PSA Total & Free, CA-125, CEA, AFP, CA 19-9.',
      tj: 'Онкомаркерҳои ПСА, СА-125 ва РЭА.'
    }
  },
  {
    id: 'coagulation',
    name: {
      ru: 'Коагулограмма (Свертывание крови)',
      en: 'Coagulation Profile (Hemostasis)',
      tj: 'Коагулограмма (Лахташавии хун)'
    },
    description: {
      ru: 'Протромбиновое время, МНО, Фибриноген, Д-димер, АЧТВ.',
      en: 'Prothrombin time, INR, Fibrinogen, D-Dimer, APTT.',
      tj: 'Вақти протромбинӣ, МНО ва фибриноген.'
    }
  }
];

export const LAB_TESTS: LabTestItem[] = [
  // Clinical
  {
    id: 'oak-expanded',
    categoryId: 'clinical',
    code: 'LAB-101',
    name: {
      ru: 'Общий анализ крови (ОАК) с подсчетом лейкоформулы и СОЭ',
      en: 'Complete Blood Count (CBC) with Leukocyte Formula & ESR',
      tj: 'Таҳлили умумии хун бо формулаи лейкотситарӣ ва СОЭ'
    },
    priceTJS: 45,
    sampleType: { ru: 'Венозная кровь', en: 'Venous Blood', tj: 'Хуни раг' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' },
    description: {
      ru: 'Базовое исследование состава крови для выявления анемии, воспалений и инфекций.',
      en: 'Fundamental blood test for detecting anemia, inflammation, and infection.',
      tj: 'Муоинаи асоси хун барои анемия ва шамолхӯрӣ.'
    }
  },
  {
    id: 'oam',
    categoryId: 'clinical',
    code: 'LAB-102',
    name: {
      ru: 'Общий анализ мочи (ОАМ) с микроскопией осадка',
      en: 'General Urinalysis (OAM) with Sediment Microscopy',
      tj: 'Таҳлили умумии пешоб бо микроскопия'
    },
    priceTJS: 30,
    sampleType: { ru: 'Моча', en: 'Urine', tj: 'Пешоб' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },
  {
    id: 'h-360-hematology',
    categoryId: 'clinical',
    code: 'LAB-103',
    name: {
      ru: 'Гематологическое исследование на анализаторе H-360 (22 параметра)',
      en: 'Hematology Analyzer Test H-360 (22 Parameters)',
      tj: 'Таҳлили гематологӣ дар анализатори H-360 (22 параметр)'
    },
    priceTJS: 60,
    sampleType: { ru: 'Венозная кровь', en: 'Venous Blood', tj: 'Хуни раг' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },

  // Biochemical
  {
    id: 'glucose',
    categoryId: 'biochemical',
    code: 'LAB-201',
    name: {
      ru: 'Глюкоза в сыворотке крови (натощак)',
      en: 'Fasting Serum Glucose',
      tj: 'Глюкоза дар хун (наҳорӣ)'
    },
    priceTJS: 25,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },
  {
    id: 'alt-ast',
    categoryId: 'biochemical',
    code: 'LAB-202',
    name: {
      ru: 'Печеночные ферменты (АЛТ + АСТ)',
      en: 'Liver Enzymes (ALT + AST)',
      tj: 'Ферментҳои ҷигар (АЛТ + АСТ)'
    },
    priceTJS: 45,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },
  {
    id: 'creatinine-urea',
    categoryId: 'biochemical',
    code: 'LAB-203',
    name: {
      ru: 'Почечные пробы (Креатинин + Мочевина)',
      en: 'Renal Panel (Creatinine + Urea)',
      tj: 'Нишондиҳандаҳои гурда (Креатинин + Мочевина)'
    },
    priceTJS: 50,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },
  {
    id: 'lipid-panel',
    categoryId: 'biochemical',
    code: 'LAB-204',
    name: {
      ru: 'Липидограмма (Холестерин общий, ЛПВП, ЛПНП, Триглицериды)',
      en: 'Lipid Profile (Total Cholesterol, HDL, LDL, Triglycerides)',
      tj: 'Липидограмма (Холестерин, ЛПВП, ЛПНП, Триглицеридҳо)'
    },
    priceTJS: 90,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },

  // Hormones
  {
    id: 'ttg-tsh',
    categoryId: 'hormones',
    code: 'LAB-301',
    name: {
      ru: 'Тиреотропный гормон (ТТГ / TSH)',
      en: 'Thyroid Stimulating Hormone (TSH)',
      tj: 'Гормони тиреотропӣ (ТТГ / TSH)'
    },
    priceTJS: 70,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1-2 дня', en: '1-2 days', tj: '1-2 рӯз' }
  },
  {
    id: 'ft4-free-t4',
    categoryId: 'hormones',
    code: 'LAB-302',
    name: {
      ru: 'Свободный тироксин (св. Т4 / Free T4)',
      en: 'Free Thyroxine (Free T4)',
      tj: 'Тироксини озод (св. Т4)'
    },
    priceTJS: 70,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1-2 дня', en: '1-2 days', tj: '1-2 рӯз' }
  },
  {
    id: 'testosterone',
    categoryId: 'hormones',
    code: 'LAB-303',
    name: {
      ru: 'Тестостерон общий (Total Testosterone)',
      en: 'Total Testosterone',
      tj: 'Тестостерони умумӣ'
    },
    priceTJS: 85,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1-2 дня', en: '1-2 days', tj: '1-2 рӯз' }
  },

  // Infections
  {
    id: 'hbsag',
    categoryId: 'infections',
    code: 'LAB-401',
    name: {
      ru: 'Поверхностный антиген гепатита B (HBsAg)',
      en: 'Hepatitis B Surface Antigen (HBsAg)',
      tj: 'Антигени гепатити B (HBsAg)'
    },
    priceTJS: 65,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },
  {
    id: 'anti-hcv',
    categoryId: 'infections',
    code: 'LAB-402',
    name: {
      ru: 'Антитела к вирусу гепатита C (Anti-HCV)',
      en: 'Hepatitis C Virus Antibodies (Anti-HCV)',
      tj: 'Антитела ба вируси гепатити C'
    },
    priceTJS: 70,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  },

  // Tumor Markers
  {
    id: 'psa-total',
    categoryId: 'tumor-markers',
    code: 'LAB-501',
    name: {
      ru: 'Простат-специфический антиген общий (ПСА общий / PSA Total)',
      en: 'Prostate-Specific Antigen Total (PSA Total)',
      tj: 'ПСА-и умумӣ (PSA Total)'
    },
    priceTJS: 95,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1-2 дня', en: '1-2 days', tj: '1-2 рӯз' }
  },
  {
    id: 'ca-125',
    categoryId: 'tumor-markers',
    code: 'LAB-502',
    name: {
      ru: 'Онкомаркер яичников (СА-125)',
      en: 'Ovarian Cancer Marker (CA-125)',
      tj: 'Онкомаркери тухмдон (СА-125)'
    },
    priceTJS: 110,
    sampleType: { ru: 'Сыворотка крови', en: 'Blood Serum', tj: 'Зардоби хун' },
    turnaroundTime: { ru: '1-2 дня', en: '1-2 days', tj: '1-2 рӯз' }
  },

  // Coagulation
  {
    id: 'coagulogram',
    categoryId: 'coagulation',
    code: 'LAB-601',
    name: {
      ru: 'Комплексная коагулограмма (ПТИ, МНО, Фибриноген, АЧТВ)',
      en: 'Comprehensive Coagulation Panel (PT, INR, Fibrinogen, APTT)',
      tj: 'Коагулограммаи мукаммал (ПТИ, МНО, Фибриноген)'
    },
    priceTJS: 120,
    sampleType: { ru: 'Плазма крови', en: 'Blood Plasma', tj: 'Плазмаи хун' },
    turnaroundTime: { ru: '1 день', en: '1 day', tj: '1 рӯз' }
  }
];
