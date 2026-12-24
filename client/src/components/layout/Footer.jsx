import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowUp,
  FiChevronDown,
  FiHeart,
  FiPackage,
  FiShield,
} from 'react-icons/fi';

const Footer = () => (
  <footer className="border-t border-white/10 bg-[#131a22]">
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="flex min-h-11 w-full items-center justify-center gap-2 bg-[#232f3e] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#2d3b4d]"
    >
      Back to top <FiArrowUp size={16} aria-hidden="true" />
    </button>
    <div className="mx-auto max-w-[1500px] px-4 pb-8 pt-7 sm:px-6 sm:py-12">
      <div className="grid gap-0 sm:grid-cols-2 sm:gap-10 lg:grid-cols-4">
        <div className="pb-6 sm:pb-0">
          <Link to="/" className="mb-4 inline-flex items-center gap-2">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-[#11150e]"
              style={{ background: 'var(--primary-500)' }}
            >
              SN
            </span>
            <span className="font-display text-lg font-bold text-white">
              Shop<span className="gradient-text">Nova</span>
            </span>
          </Link>
          <p className="max-w-xs text-sm leading-6 text-slate-300">
            Everyday essentials, carefully selected. Browse, save your
            favourites, and shop with confidence.
          </p>
        </div>

        <FooterSection title="Shop">
          <FooterLink to="/products">All products</FooterLink>
          <FooterLink to="/products?category=electronics">
            Electronics
          </FooterLink>
          <FooterLink to="/products?category=fashion">Fashion</FooterLink>
          <FooterLink to="/products?category=home-living">
            Home & living
          </FooterLink>
        </FooterSection>

        <FooterSection title="Your account">
          <FooterLink to="/login">Sign in</FooterLink>
          <FooterLink to="/register">Create account</FooterLink>
          <FooterLink to="/dashboard">Account dashboard</FooterLink>
          <FooterLink to="/wishlist">Wishlist</FooterLink>
        </FooterSection>

        <FooterSection title="Orders">
          <FooterLink to="/dashboard?tab=orders">
            Order history & tracking
          </FooterLink>
          <FooterLink to="/cart">Shopping cart</FooterLink>
          <li className="flex items-center gap-2 pt-2 text-xs text-slate-500">
            <FiPackage className="text-primary-400" /> Track purchases from your
            account
          </li>
        </FooterSection>
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-5 text-xs text-slate-300 sm:mt-10 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} ShopNova. All rights reserved.</p>
        <p className="flex items-center gap-2">
          <FiShield className="text-primary-400" />
          Secure online checkout via Razorpay. Cash on delivery is also
          available.
        </p>
        <p className="flex items-center gap-1">
          Made for modern shoppers <FiHeart className="text-rose-400" />
        </p>
      </div>
    </div>
  </footer>
);

const FooterSection = ({ title, children }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="border-t border-white/15 py-1 sm:border-0 sm:py-0">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex min-h-12 w-full items-center justify-between py-3 text-left text-sm font-semibold text-white sm:hidden"
      >
        {title}
        <FiChevronDown
          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <h2 className="mb-4 hidden text-sm font-semibold text-white sm:block">
        {title}
      </h2>
      <ul
        className={`${isOpen ? 'block' : 'hidden'} space-y-1 pb-3 text-sm sm:block sm:space-y-3 sm:pb-0`}
      >
        {children}
      </ul>
    </section>
  );
};

const FooterLink = ({ to, children }) => (
  <li>
    <Link
      to={to}
      className="block py-1.5 text-slate-300 transition-colors hover:text-white sm:py-0"
    >
      {children}
    </Link>
  </li>
);

export default Footer;
