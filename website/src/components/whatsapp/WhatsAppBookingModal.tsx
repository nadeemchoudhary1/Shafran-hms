import React, { useState } from 'react';
import { X, MessageSquare, CheckCircle2, Calendar, Clock, User, Phone, Send, Info } from 'lucide-react';
import { CONTACT_DATA } from '../../data/contact';
import { DOCTORS } from '../../data/doctors';
import { SERVICES } from '../../data/services';
import { TRANSLATIONS, Language } from '../../data/translations';

interface WhatsAppBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: Language;
  preselectedDoctorId?: string;
  preselectedServiceId?: string;
}

export const WhatsAppBookingModal: React.FC<WhatsAppBookingModalProps> = ({
  isOpen,
  onClose,
  currentLang,
  preselectedDoctorId,
  preselectedServiceId
}) => {
  const t = TRANSLATIONS[currentLang].modal;
  const btnT = TRANSLATIONS[currentLang].buttons;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [doctorId, setDoctorId] = useState(preselectedDoctorId || '');
  const [departmentId, setDepartmentId] = useState(preselectedServiceId || '');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [prefLang, setPrefLang] = useState<Language>(currentLang);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError(currentLang === 'en' ? 'Please fill in required fields (Name and Phone).' : 'Пожалуйста, заполните имя и телефон.');
      return;
    }

    setError('');

    const selectedDoctorObj = DOCTORS.find(d => d.id === doctorId);
    const selectedDoctorName = selectedDoctorObj ? selectedDoctorObj.name[currentLang] : 'Любой свободный врач / Any available doctor';

    const selectedDeptObj = SERVICES.find(s => s.id === departmentId);
    const selectedDeptName = selectedDeptObj ? selectedDeptObj.title[currentLang] : 'Общая консультация / General Consultation';

    const langNameMap: Record<Language, string> = {
      ru: 'Русский',
      en: 'English',
      tj: 'Тоҷикӣ'
    };

    const formattedMsg = `Здравствуйте, Медицинский центр «Шафран»!

Я хочу записаться на прием.

Имя: ${name.trim()}
Телефон: ${phone.trim()}
Врач: ${selectedDoctorName}
Отделение: ${selectedDeptName}
Предпочитаемая дата: ${date || 'Ближайшая возможная'}
Предпочитаемое время: ${time || 'Удобное время клиники'}
Язык общения: ${langNameMap[prefLang]}

Сообщение / Причина визита:
${message.trim() || 'Запись на консультацию'}

Пожалуйста, подтвердите мою запись.`;

    const encodedText = encodeURIComponent(formattedMsg);
    const whatsappUrl = `https://wa.me/${CONTACT_DATA.whatsappNumber}?text=${encodedText}`;

    // Open WhatsApp URL in new window
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    setSubmitted(true);
  };

  const handleReset = () => {
    setName('');
    setPhone('');
    setDoctorId('');
    setDepartmentId('');
    setDate('');
    setTime('');
    setMessage('');
    setSubmitted(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-shafran-purple text-white p-5 flex items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <MessageSquare className="w-6 h-6 text-green-300" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">{t.title}</h3>
              <p className="text-xs text-purple-100 font-medium">Медицинский центр «Шафран» (Душанбе)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {submitted ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-2 animate-bounce">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h4 className="text-xl font-bold text-gray-900">{t.successTitle}</h4>
              <p className="text-sm text-gray-600 leading-relaxed bg-green-50 border border-green-200 p-4 rounded-xl text-left">
                {t.successMessage}
              </p>
              <div className="pt-4 flex justify-center">
                <button
                  onClick={handleReset}
                  className="bg-shafran-purple hover:bg-shafran-purple-dark text-white font-bold px-6 py-2.5 rounded-lg shadow transition"
                >
                  {btnT.close}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-gray-600 bg-purple-50 border border-purple-100 p-3 rounded-lg flex items-start gap-2">
                <Info className="w-4 h-4 text-shafran-purple shrink-0 mt-0.5" />
                <span>{t.subtitle}</span>
              </p>

              {error && (
                <div className="bg-red-50 text-red-600 text-xs font-semibold p-3 rounded-lg border border-red-200">
                  {error}
                </div>
              )}

              {/* Patient Name */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {t.patientName}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Например: Алишер Рахимов"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple focus:border-transparent outline-none"
                  />
                </div>
              </div>

              {/* Phone Number */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {t.phoneNumber}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="+992 900 00 00 00"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple focus:border-transparent outline-none"
                  />
                </div>
              </div>

              {/* Doctor & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.selectDepartment}
                  </label>
                  <select
                    value={departmentId}
                    onChange={e => setDepartmentId(e.target.value)}
                    className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple outline-none bg-white"
                  >
                    <option value="">-- {currentLang === 'en' ? 'Select Department' : 'Выберите отделение'} --</option>
                    {SERVICES.map(s => (
                      <option key={s.id} value={s.id}>{s.title[currentLang]}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.selectDoctor}
                  </label>
                  <select
                    value={doctorId}
                    onChange={e => setDoctorId(e.target.value)}
                    className="w-full p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple outline-none bg-white"
                  >
                    <option value="">-- {currentLang === 'en' ? 'Select Doctor' : 'Любой специалист'} --</option>
                    {DOCTORS.map(d => (
                      <option key={d.id} value={d.id}>{d.name[currentLang]}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.preferredDate}
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <input
                      type="date"
                      value={date}
                      onChange={e => setDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.preferredTime}
                  </label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                    <select
                      value={time}
                      onChange={e => setTime(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple outline-none bg-white"
                    >
                      <option value="">Утро (08:00 - 12:00)</option>
                      <option value="День (12:00 - 15:00)">День (12:00 - 15:00)</option>
                      <option value="Вечер (15:00 - 18:00)">Вечер (15:00 - 18:00)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Language */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {t.preferredLang}
                </label>
                <div className="flex gap-4 text-sm">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="prefLang"
                      checked={prefLang === 'ru'}
                      onChange={() => setPrefLang('ru')}
                      className="text-shafran-purple focus:ring-shafran-purple"
                    />
                    <span>Русский</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="prefLang"
                      checked={prefLang === 'en'}
                      onChange={() => setPrefLang('en')}
                      className="text-shafran-purple focus:ring-shafran-purple"
                    />
                    <span>English</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="prefLang"
                      checked={prefLang === 'tj'}
                      onChange={() => setPrefLang('tj')}
                      className="text-shafran-purple focus:ring-shafran-purple"
                    />
                    <span>Тоҷикӣ</span>
                  </label>
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {t.messageReason}
                </label>
                <textarea
                  rows={2}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Опишите ваши жалобы или вопрос для врача..."
                  className="w-full p-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-shafran-purple outline-none"
                />
              </div>

              <div className="text-[11px] text-gray-500 italic bg-gray-50 p-2 rounded">
                {t.submitNote}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition"
                >
                  {btnT.cancel}
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold px-5 py-2.5 rounded-lg shadow-md transition transform active:scale-95"
                >
                  <Send className="w-4 h-4" />
                  <span>{btnT.continueWhatsApp}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
