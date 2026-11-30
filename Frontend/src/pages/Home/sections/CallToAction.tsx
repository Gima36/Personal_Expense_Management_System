import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Reveal from '../../../components/Reveal';

export default function CallToAction() {
  return (
    <section className="cta" id="join">
      <div className="container">
        <Reveal className="cta__box">
          <div className="cta__rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <h2>Ready to meet your new money mate?</h2>
          <p>Join for free and see your whole financial picture in minutes.</p>
          <div className="cta__actions">
            <Link to="/register" className="btn btn--white btn--lg">
              Create free account <ArrowRight size={18} />
            </Link>
            <Link to="/login" className="btn btn--outline-white btn--lg">
              I already have one
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
