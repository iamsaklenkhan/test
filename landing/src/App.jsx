import { MotionConfig } from 'framer-motion';

import Footer from './components/Footer.jsx';
import Hero from './components/Hero.jsx';
import Navbar from './components/Navbar.jsx';
import Faq from './components/Faq.jsx';
import Showcase from './components/Showcase.jsx';
import Walkthrough from './components/Walkthrough.jsx';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#features"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:text-white"
      >
        Skip to content
      </a>
      <Navbar />
      <main>
        <Hero />
        <Walkthrough />
        <Showcase />
        <Faq />
      </main>
      <Footer />
    </MotionConfig>
  );
}
