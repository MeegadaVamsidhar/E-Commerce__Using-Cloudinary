import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiShoppingCart,
  FiUser,
  FiSearch,
  FiMenu,
  FiX,
  FiBarChart2,
  FiHeart,
  FiPackage,
  FiLogOut,
  FiChevronDown,
  FiHome,
  FiShoppingBag,
} from 'react-icons/fi';
import { MdAdminPanelSettings } from 'react-icons/md';
import useScrollPosition from '../../hooks/useScrollPosition';
import toast from 'react-hot-toast';
import { logout } from '../../redux/slices/authSlice';

const Navbar = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { cart } = useSelector((state) => state.cart);
  const { ids: compareIds } = useSelector((state) => state.compare);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const { isScrolled } = useScrollPosition();
  const dropdownRef = useRef(null);
  const cartItemCount = cart?.totalItems || 0;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      toast.error('Please enter a search term');
      return;
    }
    navigate(`/products?keyword=${encodeURIComponent(searchQuery.trim())}`);
    setSearchQuery('');
    setIsMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setIsUserDropdownOpen(false);
    setIsMobileMenuOpen(false);
    dispatch(logout());
    navigate('/');
    toast.success('Signed out successfully.');
  };

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-500"
      style={{
        background: isScrolled
          ? 'rgba(19, 25, 33, 0.99)'
          : 'rgba(19, 25, 33, 0.98)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: isScrolled ? '0 4px 14px rgba(0, 0, 0, 0.2)' : 'none',
      }}
    >
      <div className="mx-auto max-w-[1500px] px-3 sm:px-5 lg:px-6">
        <div className="flex h-14 items-center justify-between gap-2 md:h-[66px]">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group flex-shrink-0">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-md text-sm font-bold text-[#111] transition-transform group-hover:scale-105"
              style={{ background: '#febd69' }}
            >
              SN
            </div>
            <span className="hidden font-display text-lg font-bold text-white min-[480px]:block sm:text-xl">
              ShopNova
            </span>
          </Link>

          {/* Mobile Search */}
          <form
            onSubmit={handleSearch}
            className="mx-1 flex min-w-0 flex-1 md:hidden"
          >
            <div className="relative w-full">
              <input
                type="search"
                aria-label="Search products"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-white bg-white py-2 pl-2.5 pr-9 text-xs text-slate-900 outline-none placeholder:text-slate-500 focus:border-[#febd69] focus:ring-2 focus:ring-[#febd69]"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-md text-slate-900"
                style={{ background: '#febd69' }}
              >
                <FiSearch size={16} />
              </button>
            </div>
          </form>

          {/* Desktop Search */}
          <form
            onSubmit={handleSearch}
            className="mx-3 hidden min-w-0 max-w-3xl flex-1 items-center md:flex"
          >
            <div className="group relative w-full">
              <FiSearch
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-slate-800"
                size={17}
              />
              <input
                type="text"
                aria-label="Search products"
                placeholder="Search ShopNova"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-white bg-white py-2.5 pl-10 pr-12 text-sm text-slate-900 outline-none placeholder:text-slate-500 focus:border-[#febd69] focus:ring-2 focus:ring-[#febd69]"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-slate-900"
                style={{ background: '#febd69' }}
              >
                <FiSearch size={18} />
              </button>
            </div>
          </form>

          {/* Desktop Navigation */}
          <div className="flex flex-shrink-0 items-center gap-1 md:gap-2">
            <div className="hidden items-center gap-1 mr-2 lg:flex">
              <NavLink
                to="/"
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                <FiHome size={16} className="inline mr-1" /> Home
              </NavLink>
              <NavLink
                to="/products"
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                Shop
              </NavLink>
            </div>

            {/* Wishlist Button */}
            {user && (
              <Link
                to="/wishlist"
                className="btn-ghost relative rounded-md p-2 text-white transition-colors hover:bg-white/10 hover:text-rose-300"
                title="Wishlist"
                aria-label="Wishlist"
              >
                <FiHeart size={20} />
              </Link>
            )}

            {/* Cart Button */}
            <Link
              to="/compare"
              className="btn-ghost relative hidden rounded-md p-2 text-white transition-colors hover:bg-white/10 sm:flex"
              title="Compare products"
              aria-label={`Compare products${compareIds.length ? `, ${compareIds.length} selected` : ''}`}
            >
              <FiBarChart2 size={20} />
              {compareIds.length > 0 && (
                <span className="cart-badge">{compareIds.length}</span>
              )}
            </Link>

            <Link
              to="/cart"
              className="btn-ghost relative rounded-md p-2 text-white transition-colors hover:bg-white/10"
              title="Shopping Cart"
              aria-label={`Shopping cart${cartItemCount ? `, ${cartItemCount} items` : ''}`}
            >
              <FiShoppingCart size={21} />
              {cartItemCount > 0 && (
                <span className="cart-badge animate-scale-in">
                  {cartItemCount}
                </span>
              )}
            </Link>

            {/* User Menu / Auth Buttons */}
            {user ? (
              <div className="relative ml-1" ref={dropdownRef}>
                <button
                  onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                  className="flex items-center gap-2 rounded-md px-2 py-2 transition-colors hover:bg-white/10"
                  aria-label="User menu"
                  aria-expanded={isUserDropdownOpen}
                >
                  <img
                    src={
                      user.avatar?.url ||
                      `https://ui-avatars.com/api/?name=${user.name}&background=6366f1&color=fff&size=36`
                    }
                    alt={user.name}
                    className="h-8 w-8 rounded-full border border-white/30"
                  />
                  <span className="hidden text-sm font-medium text-white xl:block">
                    {user.name.split(' ')[0]}
                  </span>
                  <FiChevronDown
                    size={14}
                    className={`hidden text-slate-300 transition-transform xl:block ${isUserDropdownOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {isUserDropdownOpen && (
                  <div
                    className="absolute right-0 top-full z-50 mt-2 w-60 animate-slide-down rounded-lg py-2 shadow-2xl"
                    style={{ background: '#fff', border: '1px solid #d5d9d9' }}
                  >
                    <div className="border-b border-slate-200 px-4 py-3">
                      <p className="text-sm font-semibold text-slate-900">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.email}
                      </p>
                    </div>
                    <div className="space-y-1 py-2">
                      <DropdownItem
                        to="/dashboard"
                        icon={<FiUser size={16} />}
                        label="Profile & Settings"
                        onClick={() => setIsUserDropdownOpen(false)}
                      />
                      <DropdownItem
                        to="/dashboard?tab=orders"
                        icon={<FiPackage size={16} />}
                        label="My Orders"
                        onClick={() => setIsUserDropdownOpen(false)}
                      />
                    </div>
                    {['admin', 'sales_admin'].includes(user.role) && (
                      <>
                        <div className="my-2 h-px bg-slate-200" />
                        <div className="py-2">
                          <DropdownItem
                            to="/admin"
                            icon={<MdAdminPanelSettings size={16} />}
                            label={
                              user.isMasterAdmin
                                ? 'Owner Dashboard'
                                : 'Sales Dashboard'
                            }
                            accent
                            onClick={() => setIsUserDropdownOpen(false)}
                          />
                        </div>
                      </>
                    )}
                    <div className="my-2 h-px bg-slate-200" />
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 transition-colors hover:bg-slate-100"
                    >
                      <FiLogOut size={16} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="hidden rounded px-2 py-2 text-xs text-amber-200 sm:block"
              >
                Account unavailable · Sign out
              </button>
            ) : (
              <>
                <div className="hidden items-center gap-1 sm:flex">
                  <Link
                    to="/login"
                    className="rounded px-2 py-2 text-sm text-white hover:bg-white/10"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className="hidden rounded-md px-3 py-2 text-sm font-semibold text-slate-900 sm:block"
                    style={{ background: '#febd69' }}
                  >
                    Sign up
                  </Link>
                </div>
              </>
            )}

            {/* Mobile Menu Toggle */}
            <button
              className="rounded-md p-2 text-white transition-colors hover:bg-white/10 md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <FiX size={21} /> : <FiMenu size={21} />}
            </button>
          </div>
        </div>
      </div>

      <div className="nav-shortcuts hidden h-9 items-center gap-5 overflow-x-auto px-3 text-xs font-medium text-white md:flex md:px-6">
        <NavLink
          to="/products"
          className="flex h-full flex-shrink-0 items-center gap-1 border-b-2 border-transparent hover:border-[#febd69]"
        >
          <FiMenu size={15} /> All
        </NavLink>
        <NavLink
          to="/"
          className="flex h-full flex-shrink-0 items-center border-b-2 border-transparent hover:border-[#febd69]"
        >
          Home
        </NavLink>
        <NavLink
          to="/products?category=electronics"
          className="flex h-full flex-shrink-0 items-center border-b-2 border-transparent hover:border-[#febd69]"
        >
          Electronics
        </NavLink>
        <NavLink
          to="/products?category=fashion"
          className="flex h-full flex-shrink-0 items-center border-b-2 border-transparent hover:border-[#febd69]"
        >
          Fashion
        </NavLink>
        <NavLink
          to="/products?category=home-living"
          className="flex h-full flex-shrink-0 items-center border-b-2 border-transparent hover:border-[#febd69]"
        >
          Home & living
        </NavLink>
        <NavLink
          to="/products"
          className="hidden h-full flex-shrink-0 items-center border-b-2 border-transparent hover:border-[#febd69] sm:flex"
        >
          Shop all
        </NavLink>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div
          className="absolute left-0 right-0 top-full z-50 border-t border-white/15 md:hidden"
          style={{ background: '#232f3e' }}
        >
          <div className="max-h-[75vh] space-y-3 overflow-y-auto px-4 py-4">
            <Link
              to="/products"
              className="flex items-center gap-3 rounded px-3 py-2.5 text-slate-100 hover:bg-white/10"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <FiShoppingBag size={18} /> Shop all products
            </Link>
            <Link
              to="/compare"
              className="flex items-center gap-3 rounded px-3 py-2.5 text-slate-100 hover:bg-white/10"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <FiBarChart2 size={18} /> Compare products{' '}
              {compareIds.length > 0 ? `(${compareIds.length})` : ''}
            </Link>
            {user && (
              <Link
                to="/wishlist"
                className="flex items-center gap-3 rounded px-3 py-2.5 text-slate-100 hover:bg-white/10"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <FiHeart size={18} /> Wishlist
              </Link>
            )}
            <div className="h-px bg-white/15" />
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="flex items-center gap-3 rounded px-3 py-2.5 text-slate-100 hover:bg-white/10"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <FiUser size={18} /> Dashboard
                </Link>
                {['admin', 'sales_admin'].includes(user.role) && (
                  <Link
                    to="/admin"
                    className="flex items-center gap-3 rounded px-3 py-2.5 text-[#febd69] hover:bg-white/10"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <MdAdminPanelSettings size={18} />{' '}
                    {user.isMasterAdmin ? 'Owner Panel' : 'Sales Dashboard'}
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left text-red-300 hover:bg-white/10"
                >
                  <FiLogOut size={18} /> Sign Out
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-1">
                <Link
                  to="/login"
                  className="flex-1 rounded border border-white/30 py-2.5 text-center text-sm text-white"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="flex-1 rounded-md py-2.5 text-center text-sm font-semibold text-slate-900"
                  style={{ background: '#febd69' }}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

const DropdownSection = ({ children }) => (
  <div className="space-y-1">{children}</div>
);

const DropdownItem = ({ to, icon, label, onClick, accent = false }) => (
  <Link
    to={to}
    onClick={onClick}
    className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
      accent
        ? 'text-amber-700 hover:bg-amber-50'
        : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
    }`}
  >
    {icon} <span>{label}</span>
  </Link>
);

export default Navbar;
