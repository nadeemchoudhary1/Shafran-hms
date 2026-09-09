export type Language = 'ru' | 'en' | 'tj';

export interface UIContent {
  nav: {
    home: string;
    about: string;
    services: string;
    doctors: string;
    laboratory: string;
    diagnostics: string;
    contacts: string;
    reviews: string;
  };
  buttons: {
    bookAppointment: string;
    callNow: string;
    learnMore: string;
    viewAllDoctors: string;
    viewAllServices: string;
    searchLaboratory: string;
    continueWhatsApp: string;
    close: string;
    cancel: string;
  };
  modal: {
    title: string;
    subtitle: string;
    patientName: string;
    phoneNumber: string;
    selectDoctor: string;
    selectDepartment: string;
    preferredDate: string;
    preferredTime: string;
    preferredLang: string;
    messageReason: string;
    submitNote: string;
    successTitle: string;
    successMessage: string;
  };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    servicesHeading: string;
    servicesSubheading: string;
    doctorsHeading: string;
    doctorsSubheading: string;
    labHeading: string;
    labSubheading: string;
    aboutHeading: string;
    contactHeading: string;
  };
  lab: {
    searchPlaceholder: string;
    allCategories: string;
    price: string;
    sampleType: string;
    turnaround: string;
    bookTest: string;
  };
  footer: {
    aboutText: string;
    quickLinks: string;
    medicalServices: string;
    contactsTitle: string;
    rights: string;
  };
}

export const TRANSLATIONS: Record<Language, UIContent> = {
  ru: {
    nav: {
      home: 'Главная',
      about: 'О нас',
      services: 'Услуги',
      doctors: 'Доктора',
      laboratory: 'Анализы',
      diagnostics: 'Диагностика',
      contacts: 'Контакты',
      reviews: 'Отзывы'
    },
    buttons: {
      bookAppointment: 'Записаться на прием',
      callNow: 'Позвонить',
      learnMore: 'Подробнее',
      viewAllDoctors: 'Все врачи центра',
      viewAllServices: 'Все медицинские услуги',
      searchLaboratory: 'Поиск анализов',
      continueWhatsApp: 'Продолжить в WhatsApp',
      close: 'Закрыть',
      cancel: 'Отмена'
    },
    modal: {
      title: 'Запись на прием в WhatsApp',
      subtitle: 'Заполните форму, и мы сформируем готовое сообщение для отправки в медицинский центр «Шафран».',
      patientName: 'Имя и Фамилия пациента *',
      phoneNumber: 'Номер телефона *',
      selectDoctor: 'Выберите врача (необязательно)',
      selectDepartment: 'Специальность / Отделение',
      preferredDate: 'Желаемая дата',
      preferredTime: 'Удобное время',
      preferredLang: 'Предпочитаемый язык общения',
      messageReason: 'Причина обращения / Симптомы',
      submitNote: 'После нажатия откроется приложение WhatsApp с предзаполненным текстом.',
      successTitle: 'Заявка готова к отправке!',
      successMessage: 'Ваш запрос сформирован. Пожалуйста, отправьте сообщение в чате WhatsApp. Администратор медицинского центра «Шафран» свяжется с вами для подтверждения записи.'
    },
    home: {
      heroTitle: 'Медицинский центр «Шафран» в городе Душанбе',
      heroSubtitle: 'Высококвалифицированная медицинская помощь, передовая лабораторная диагностика и ведущие специалисты в Таджикистане.',
      servicesHeading: 'Наши медицинские направления',
      servicesSubheading: 'Полный комплекс амбулаторно-поликлинической и хирургической помощи.',
      doctorsHeading: 'Врачи медицинского центра',
      doctorsSubheading: 'Опытные специалисты высшей категории и приглашенные эксперты из Индии.',
      labHeading: 'Лабораторные анализы и цены',
      labSubheading: 'Более 200 видов анализов на автоматических анализаторах с высокой точностью.',
      aboutHeading: 'О медицинском центре «Шафран»',
      contactHeading: 'Контакты и местоположение'
    },
    lab: {
      searchPlaceholder: 'Поиск показателя или наименования анализа...',
      allCategories: 'Все категории анализов',
      price: 'Стоимость',
      sampleType: 'Материал',
      turnaround: 'Срок исполнения',
      bookTest: 'Заказать сдать анализ'
    },
    footer: {
      aboutText: 'Медицинский центр «Шафран» — современная клиника в Душанбе, предоставляющая полный спектр медицинских, диагностических и лабораторных услуг.',
      quickLinks: 'Быстрые ссылки',
      medicalServices: 'Направления',
      contactsTitle: 'Контакты клиники',
      rights: 'Все права защищены. Медицинский центр «Шафран».'
    }
  },
  en: {
    nav: {
      home: 'Home',
      about: 'About Us',
      services: 'Services',
      doctors: 'Doctors',
      laboratory: 'Laboratory Tests',
      diagnostics: 'Diagnostics',
      contacts: 'Contacts',
      reviews: 'Reviews'
    },
    buttons: {
      bookAppointment: 'Book an Appointment',
      callNow: 'Call Now',
      learnMore: 'Learn More',
      viewAllDoctors: 'View All Doctors',
      viewAllServices: 'View All Services',
      searchLaboratory: 'Search Tests',
      continueWhatsApp: 'Continue on WhatsApp',
      close: 'Close',
      cancel: 'Cancel'
    },
    modal: {
      title: 'Book Appointment via WhatsApp',
      subtitle: 'Fill in your details to create a pre-filled request to Shafran Medical Center.',
      patientName: 'Patient Full Name *',
      phoneNumber: 'Phone Number *',
      selectDoctor: 'Preferred Doctor (optional)',
      selectDepartment: 'Specialty / Department',
      preferredDate: 'Preferred Date',
      preferredTime: 'Preferred Time',
      preferredLang: 'Preferred Language',
      messageReason: 'Reason for Visit / Symptoms',
      submitNote: 'Clicking will open WhatsApp with your pre-formatted appointment request.',
      successTitle: 'Appointment request ready!',
      successMessage: 'Your message is prepared in WhatsApp. Please press Send in WhatsApp. Shafran Medical Center team will confirm your appointment shortly.'
    },
    home: {
      heroTitle: 'Shafran Medical Center in Dushanbe',
      heroSubtitle: 'High-quality medical care, advanced clinical laboratory, and leading specialists in Tajikistan.',
      servicesHeading: 'Medical Departments',
      servicesSubheading: 'Full spectrum of outpatient, diagnostic, and surgical services.',
      doctorsHeading: 'Our Medical Specialists',
      doctorsSubheading: 'Experienced Tajik specialists and visiting international experts from India.',
      labHeading: 'Laboratory Catalog & Pricing',
      labSubheading: 'Over 200 high-precision automated lab tests.',
      aboutHeading: 'About Shafran Medical Center',
      contactHeading: 'Contact & Location'
    },
    lab: {
      searchPlaceholder: 'Search test name or category...',
      allCategories: 'All Categories',
      price: 'Price',
      sampleType: 'Sample Type',
      turnaround: 'Turnaround Time',
      bookTest: 'Book Test'
    },
    footer: {
      aboutText: 'Shafran Medical Center is a modern clinic in Dushanbe providing complete healthcare, diagnostic, and laboratory services.',
      quickLinks: 'Quick Links',
      medicalServices: 'Departments',
      contactsTitle: 'Contact Info',
      rights: 'All rights reserved. Shafran Medical Center.'
    }
  },
  tj: {
    nav: {
      home: 'Асосӣ',
      about: 'Дар бораи мо',
      services: 'Хизматрасонӣ',
      doctors: 'Духтурон',
      laboratory: 'Таҳлилҳо',
      diagnostics: 'Ташхис',
      contacts: 'Тамос',
      reviews: 'Шарҳҳо'
    },
    buttons: {
      bookAppointment: 'Забти қабул',
      callNow: 'Занг занед',
      learnMore: 'Муфассал',
      viewAllDoctors: 'Ҳамаи духтурон',
      viewAllServices: 'Ҳамаи хизматрасониҳо',
      searchLaboratory: 'Ҷустуҷӯи таҳлилҳо',
      continueWhatsApp: 'Идома дар WhatsApp',
      close: 'Пӯшидан',
      cancel: 'Бекор кардан'
    },
    modal: {
      title: 'Забти қабул тавассути WhatsApp',
      subtitle: 'Формаро пур кунед, то паёми тайёр барои фиристодан ба Маркази тиббии «Шафран» омода шавад.',
      patientName: 'Ному насаби бемор *',
      phoneNumber: 'Рақами телефон *',
      selectDoctor: 'Духтури дилхоҳ',
      selectDepartment: 'Шуъба / Мутахассис',
      preferredDate: 'Санаи муносиб',
      preferredTime: 'Вақти муносиб',
      preferredLang: 'Забони муошират',
      messageReason: 'Сабаби муроҷиат',
      submitNote: 'Пас аз пахш кардани тугма, барномаи WhatsApp бо матни омодашуда кушода мешавад.',
      successTitle: 'Дархост омода аст!',
      successMessage: 'Паёми шумо омода шуд. Лутфан тугмаи фиристоданро дар WhatsApp пахш кунед. Кормандони клиника қабули шуморо тасдиқ мекунанд.'
    },
    home: {
      heroTitle: 'Маркази тиббии «Шафран» дар шаҳри Душанбе',
      heroSubtitle: 'Ёрии тиббии баландсифат, ташхиси муосири лаборатории ва мутахассисони ботаҷриба дар Тоҷикистон.',
      servicesHeading: 'Хизматрасониҳои тиббӣ',
      servicesSubheading: 'Маҷмӯи пурраи ёрӣ ва ҷарроҳии амбулаторӣ.',
      doctorsHeading: 'Духтурони клиника',
      doctorsSubheading: 'Мутахассисони дараҷаи олӣ ва духтурони даъватшуда аз Ҳиндустон.',
      labHeading: 'Каталоги таҳлилҳо ва нархҳо',
      labSubheading: 'Зиёда аз 200 намуди таҳлилҳо дар дастгоҳҳои муосири автоматикӣ.',
      aboutHeading: 'Дар бораи маркази тиббии «Шафран»',
      contactHeading: 'Тамос ва суроға'
    },
    lab: {
      searchPlaceholder: 'Ҷустуҷӯи номи таҳлил...',
      allCategories: 'Ҳамаи категорияҳо',
      price: 'Нарх',
      sampleType: 'Мавод',
      turnaround: 'Мӯҳлати иҷро',
      bookTest: 'Супоридани таҳлил'
    },
    footer: {
      aboutText: 'Маркази тиббии «Шафран» — клиникаи муосир дар ш. Душанбе, ки хизматрасониҳои тиббӣ ва лабораториро пешниҳод менамояд.',
      quickLinks: 'Интихоби тез',
      medicalServices: 'Шуъбаҳо',
      contactsTitle: 'Маълумот барои тамос',
      rights: 'Ҳамаи ҳуқуқҳо ҳифз карда шудаанд. Маркази тиббии «Шафран».'
    }
  }
};
