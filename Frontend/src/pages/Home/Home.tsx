import Navbar from './sections/Navbar';
import Hero from './sections/Hero';
import CategoryTicker from './sections/CategoryTicker';
import Stats from './sections/Stats';
import Features from './sections/Features';
import ColorStory from './sections/ColorStory';
import HowItWorks from './sections/HowItWorks';
import SavingsSimulator from './sections/SavingsSimulator';
import Testimonials from './sections/Testimonials';
import CallToAction from './sections/CallToAction';
import Footer from './sections/Footer';
import './Home.css';

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <CategoryTicker />
        <Stats />
        <Features />
        <ColorStory />
        <HowItWorks />
        <SavingsSimulator />
        <Testimonials />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}
