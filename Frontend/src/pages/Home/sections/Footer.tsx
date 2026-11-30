import { Link } from 'react-router-dom';
import Logo from '../../../components/Logo';

const stack = ['React', 'TypeScript', 'Node.js', 'Express.js', 'MongoDB'];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Logo light />
          <p>Track income, expenses, budgets and savings — all in one place.</p>
          <div className="footer__stack">
            {stack.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </div>

        <div className="footer__cols">
          <div>
            <h4>Product</h4>
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#simulator">Savings simulator</a>
          </div>
          <div>
            <h4>Account</h4>
            <Link to="/register">Sign up</Link>
            <Link to="/login">Log in</Link>
            <a href="#reviews">Reviews</a>
          </div>
          <div>
            <h4>Help</h4>
            <a href="#top">FAQ</a>
            <a href="#top">Privacy</a>
            <a href="#top">Contact</a>
          </div>
        </div>
      </div>
      <div className="container footer__bottom">
        <span>© {new Date().getFullYear()} MoneyMate. All rights reserved.</span>
        <span className="footer__colors">
          <i className="dot dot--red" /> money out <i className="dot dot--blue" /> money in
        </span>
      </div>
    </footer>
  );
}
