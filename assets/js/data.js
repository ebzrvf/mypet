// MyPet Uzbekistan — Verified Regional Data, Species & Vaccines
// ============================================================
// UZBEKISTAN REGIONS & VERIFIED OFFICIAL VET HOTLINES (gov.uz)
// ============================================================
const REGIONS = [
  { id: 'tashkent_city', phone: '+998 71 250-03-75', email: 'tashkentcity@vetgov.uz', uz: 'Toshkent shahri', ru: 'г. Ташкент', en: 'Tashkent City' },
  { id: 'tashkent_reg', phone: '+998 55 900-60-46', email: 'tashkent@vetgov.uz', uz: 'Toshkent viloyati', ru: 'Ташкентская область', en: 'Tashkent Region' },
  { id: 'andijan', phone: '+998 74 228-32-00', email: 'andijan@vetgov.uz', uz: 'Andijon viloyati', ru: 'Андижанская область', en: 'Andijan Region' },
  { id: 'bukhara', phone: '+998 65 228-44-66', email: 'bukhara@vetgov.uz', uz: 'Buxoro viloyati', ru: 'Бухарская область', en: 'Bukhara Region' },
  { id: 'fergana', phone: '+998 73 226-07-94', email: 'fergana@vetgov.uz', uz: "Farg'ona viloyati", ru: 'Ферганская область', en: 'Fergana Region' },
  { id: 'jizzakh', phone: '+998 72 222-35-10', email: 'jizzax@vetgov.uz', uz: 'Jizzax viloyati', ru: 'Джизакская область', en: 'Jizzakh Region' },
  { id: 'kashkadarya', phone: '+998 75 224-10-27', email: 'karshi@vetgov.uz', uz: 'Qashqadaryo viloyati', ru: 'Кашкадарьинская область', en: 'Kashkadarya Region' },
  { id: 'khorezm', phone: '+998 62 228-27-18', email: 'khorezm@vetgov.uz', uz: 'Xorazm viloyati', ru: 'Хорезмская область', en: 'Khorezm Region' },
  { id: 'namangan', phone: '+998 69 233-21-48', email: 'namangan@vetgov.uz', uz: 'Namangan viloyati', ru: 'Наманганская область', en: 'Namangan Region' },
  { id: 'navoi', phone: '+998 79 221-02-84', email: 'navoiy@vetgov.uz', uz: 'Navoiy viloyati', ru: 'Навоийская область', en: 'Navoi Region' },
  { id: 'samarkand', phone: '+998 66 233-70-40', email: 'samarkand@vetgov.uz', uz: 'Samarqand viloyati', ru: 'Самаркандская область', en: 'Samarkand Region' },
  { id: 'syrdarya', phone: '+998 67 227-39-07', email: 'sirdaryo@vetgov.uz', uz: 'Sirdaryo viloyati', ru: 'Сырдарьинская область', en: 'Syrdarya Region' },
  { id: 'surkhandarya', phone: '+998 76 221-42-39', email: 'surxondaryo@vetgov.uz', uz: 'Surxondaryo viloyati', ru: 'Сурхандарьинская область', en: 'Surkhandarya Region' },
  { id: 'karakalpakstan', phone: '+998 61 224-06-36', email: 'kkr@vetgov.uz', uz: "Qoraqalpog'iston Resp.", ru: 'Респ. Каракалпакстан', en: 'Karakalpakstan' }
];

const HOUSE_TYPES = [
  { id: 'yard', emoji: '🏡', uz: 'Hovli', ru: 'Частный дом', en: 'Private Yard' },
  { id: 'apartment', emoji: '🏢', uz: 'Kvartira', ru: 'Квартира', en: 'Apartment' },
  { id: 'farm', emoji: '🌾', uz: 'Ferma / Dehqon', ru: 'Ферма / Подворье', en: 'Farm' },
  { id: 'dacha', emoji: '🌿', uz: 'Dala hovli (Dacha)', ru: 'Дача', en: 'Summer House' }
];

const SPECIES = [
  { id: 'dog', category: 'pet', emoji: '🐕', uz: 'It', ru: 'Собака', en: 'Dog', defaultVaccines: ['rabies', 'dhpp', 'deworm'] },
  { id: 'cat', category: 'pet', emoji: '🐈', uz: 'Mushuk', ru: 'Кошка', en: 'Cat', defaultVaccines: ['rabies', 'fvrcp', 'deworm'] },
  { id: 'cow', category: 'livestock', emoji: '🐄', uz: 'Sigir / Qoramol', ru: 'Корова / КРС', en: 'Cow / Cattle', defaultVaccines: ['anthrax', 'fmd', 'brucellosis', 'rabies'] },
  { id: 'sheep', category: 'livestock', emoji: '🐑', uz: "Qo'y", ru: 'Овца', en: 'Sheep', defaultVaccines: ['anthrax', 'fmd', 'brucellosis', 'deworm'] },
  { id: 'goat', category: 'livestock', emoji: '🐐', uz: 'Echki', ru: 'Коза', en: 'Goat', defaultVaccines: ['anthrax', 'fmd', 'brucellosis', 'deworm'] },
  { id: 'horse', category: 'livestock', emoji: '🐎', uz: 'Ot', ru: 'Лошадь', en: 'Horse', defaultVaccines: ['anthrax', 'rabies', 'deworm'] },
  { id: 'chicken', category: 'livestock', emoji: '🐓', uz: 'Tovuq / Parranda', ru: 'Куры / Птица', en: 'Poultry / Chicken', defaultVaccines: ['newcastle', 'avian_flu'] },
  { id: 'rabbit', category: 'pet', emoji: '🐇', uz: 'Quyon', ru: 'Кролик', en: 'Rabbit', defaultVaccines: ['rhd', 'deworm'] },
  { id: 'bird', category: 'pet', emoji: '🦜', uz: 'Qush', ru: 'Птица', en: 'Bird', defaultVaccines: ['newcastle'] }
];

const VACCINES = {
  rabies: { uz: 'Quturishga qarshi', ru: 'От бешенства', en: 'Rabies', badge: 'mandatory' },
  anthrax: { uz: 'Kuydirgiga qarshi', ru: 'Сибирская язва', en: 'Anthrax', badge: 'mandatory' },
  fmd: { uz: 'Oqsil (Yashur)', ru: 'Ящур', en: 'FMD (Foot-and-Mouth)', badge: 'mandatory' },
  brucellosis: { uz: 'Brutsellyozga qarshi', ru: 'Бруцеллёз', en: 'Brucellosis', badge: 'mandatory' },
  dhpp: { uz: 'Kompleks (DHPP)', ru: 'Комплексная (DHPP)', en: 'DHPP Complex', badge: 'recommended' },
  fvrcp: { uz: 'Kompleks (FVRCP)', ru: 'Комплексная (FVRCP)', en: 'FVRCP Complex', badge: 'recommended' },
  newcastle: { uz: 'Nyukasl kasalligi', ru: 'Болезнь Ньюкасла', en: 'Newcastle Disease', badge: 'mandatory' },
  avian_flu: { uz: 'Parranda grippi', ru: 'Птичий грипп', en: 'Avian Influenza', badge: 'recommended' },
  rhd: { uz: 'Gemorragik kasallik (VGBK)', ru: 'ВГБК (кролики)', en: 'RHDV (Rabbits)', badge: 'recommended' },
  deworm: { uz: 'Gelmintlarga qarshi', ru: 'Дегельминтизация', en: 'Deworming', badge: 'recommended' }
};
