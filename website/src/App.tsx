import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { MobileStickyCTA } from './components/layout/MobileStickyCTA';
import { WhatsAppBookingModal } from './components/whatsapp/WhatsAppBookingModal';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ServicesPage } from './pages/ServicesPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { LaboratoryPage } from './pages/LaboratoryPage';
import { ContactPage } from './pages/ContactPage';
import { PostDetailPage } from './pages/PostDetailPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { Language } from './data/translations';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const AppContent: React.FC = () => {
  const location = useLocation();
  const [currentLang, setCurrentLang] = useState<Language>('ru');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | undefined>();
  const [selectedServiceId, setSelectedServiceId] = useState<string | undefined>();

  // Determine active language from route
  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/en')) {
      setCurrentLang('en');
    } else if (path.startsWith('/tj')) {
      setCurrentLang('tj');
    } else {
      setCurrentLang('ru');
    }
  }, [location.pathname]);

  const handleOpenBooking = () => {
    setBookingModalOpen(true);
  };

  const handleCloseBooking = () => {
    setBookingModalOpen(false);
    setSelectedDoctorId(undefined);
    setSelectedServiceId(undefined);
  };

  const handleSelectDoctor = (docId: string) => {
    setSelectedDoctorId(docId);
  };

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceId(serviceId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-shafran-dark">
      <ScrollToTop />

      <Header
        currentLang={currentLang}
        onLanguageChange={(lang) => setCurrentLang(lang)}
        onOpenBooking={handleOpenBooking}
      />

      <main className="flex-1">
        <Routes>
          {/* Main Russian Home & Static Routes */}
          <Route path="/" element={<HomePage currentLang="ru" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} onSelectService={handleSelectService} />} />
          <Route path="/o-nas/" element={<AboutPage currentLang="ru" onOpenBooking={handleOpenBooking} />} />
          <Route path="/uslugi/" element={<ServicesPage currentLang="ru" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/doktora/" element={<DoctorsPage currentLang="ru" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} />} />
          <Route path="/analizy/" element={<LaboratoryPage currentLang="ru" onOpenBooking={handleOpenBooking} />} />
          <Route path="/diagnostika/" element={<ServicesPage currentLang="ru" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/kontakty/" element={<ContactPage currentLang="ru" onOpenBooking={handleOpenBooking} />} />

          {/* Main English Home & Static Routes */}
          <Route path="/en/" element={<HomePage currentLang="en" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} onSelectService={handleSelectService} />} />
          <Route path="/en/shafran-english/" element={<AboutPage currentLang="en" onOpenBooking={handleOpenBooking} />} />
          <Route path="/en/services/" element={<ServicesPage currentLang="en" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/en/doctors/" element={<DoctorsPage currentLang="en" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} />} />
          <Route path="/en/laboratory-tests/" element={<LaboratoryPage currentLang="en" onOpenBooking={handleOpenBooking} />} />
          <Route path="/en/diagnostics/" element={<ServicesPage currentLang="en" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/en/contacts/" element={<ContactPage currentLang="en" onOpenBooking={handleOpenBooking} />} />

          {/* Main Tajik Home & Static Routes */}
          <Route path="/tj/" element={<HomePage currentLang="tj" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} onSelectService={handleSelectService} />} />
          <Route path="/tj/dar-borai-mo/" element={<AboutPage currentLang="tj" onOpenBooking={handleOpenBooking} />} />
          <Route path="/tj/hizmatrasoni/" element={<ServicesPage currentLang="tj" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/tj/duhturon/" element={<DoctorsPage currentLang="tj" onOpenBooking={handleOpenBooking} onSelectDoctor={handleSelectDoctor} />} />
          <Route path="/tj/tahlilho/" element={<LaboratoryPage currentLang="tj" onOpenBooking={handleOpenBooking} />} />
          <Route path="/tj/tashhis/" element={<ServicesPage currentLang="tj" onOpenBooking={handleOpenBooking} onSelectService={handleSelectService} />} />
          <Route path="/tj/tamos/" element={<ContactPage currentLang="tj" onOpenBooking={handleOpenBooking} />} />

          {/* Dynamic Post/Page Detail Routes */}
          <Route path="/en/:slug/" element={<PostDetailPage currentLang="en" onOpenBooking={handleOpenBooking} />} />
          <Route path="/tj/:slug/" element={<PostDetailPage currentLang="tj" onOpenBooking={handleOpenBooking} />} />
          <Route path="/:slug/" element={<PostDetailPage currentLang={currentLang} onOpenBooking={handleOpenBooking} />} />
          <Route path="/:slug" element={<PostDetailPage currentLang={currentLang} onOpenBooking={handleOpenBooking} />} />

          {/* Fallback 404 */}
          <Route path="*" element={<NotFoundPage currentLang={currentLang} />} />
        </Routes>
      </main>

      <Footer currentLang={currentLang} onOpenBooking={handleOpenBooking} />
      <MobileStickyCTA currentLang={currentLang} onOpenBooking={handleOpenBooking} />

      <WhatsAppBookingModal
        isOpen={bookingModalOpen}
        onClose={handleCloseBooking}
        currentLang={currentLang}
        preselectedDoctorId={selectedDoctorId}
        preselectedServiceId={selectedServiceId}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
};

export default App;
