import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiArrowRight, FiShield, FiTruck, FiRefreshCw } from 'react-icons/fi';
import { fetchFeatured, fetchCategories } from '../redux/slices/productSlice';
import ProductCard from '../components/product/ProductCard';
import SkeletonCard from '../components/common/SkeletonCard';
import CloudinaryImageGallery from '../components/product/CloudinaryImageGallery';
import { formatPrice } from '../utils/helpers';

const CATEGORY_MARKS = ['01', '02', '03', '04', '05', '06', '07', '08'];
const DEFAULT_CATEGORIES = [
  { name: 'Electronics', slug: 'electronics' },
  { name: 'Fashion', slug: 'fashion' },
  { name: 'Home & Living', slug: 'home-living' },
  { name: 'Beauty', slug: 'beauty' },
  { name: 'Sports & Outdoors', slug: 'sports-outdoors' },
];

const Home = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { featured, categories, featuredLoading } = useSelector(
    (state) => state.product,
  );
  const { user } = useSelector((state) => state.auth);
  const heroProduct =
    featured.find((product) => product.images?.[0]?.url) || featured[0];
  const displayCategories =
    categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  useEffect(() => {
    if (['admin', 'sales_admin'].includes(user?.role)) {
      navigate('/admin', { replace: true });
      return;
    }
    dispatch(fetchFeatured());
    dispatch(fetchCategories());
  }, [dispatch, navigate, user?.role]);

  return (
    <div className="marketplace-page marketplace-home min-h-screen pt-16 md:pt-[108px]">
      <section className="home-hero px-4 py-7 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <div className="mx-auto grid max-w-7xl items-center gap-7 lg:grid-cols-[1fr_0.9fr] lg:gap-12">
          <div className="max-w-2xl">
            <p className="home-eyebrow">Good finds, made simple</p>
            <h1 className="font-display mt-3 text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Everyday things.
              <br />
              <span className="gradient-text">A little better.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400 sm:mt-5 sm:text-base sm:leading-7">
              Thoughtfully picked essentials across home, tech, style, and more.
              Find what you need, enjoy a smoother checkout, and follow every
              order.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/products" className="btn-primary px-6 py-3">
                Explore the shop <FiArrowRight size={17} />
              </Link>
              <Link
                to="/products?isFeatured=true"
                className="btn-secondary px-6 py-3"
              >
                Featured picks
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500 sm:text-sm">
              <span className="flex items-center gap-2">
                <FiShield className="text-primary-400" /> Secure checkout
              </span>
              <span className="flex items-center gap-2">
                <FiTruck className="text-primary-400" /> Order tracking
              </span>
              <span className="flex items-center gap-2">
                <FiRefreshCw className="text-primary-400" /> Order updates
              </span>
            </div>
          </div>

          <div className="home-hero-visual">
            {heroProduct?.images?.[0]?.url ? (
              <img
                src={heroProduct.images[0].url}
                alt={heroProduct.name}
                className="home-hero-image"
                fetchPriority="high"
              />
            ) : (
              <div className="home-hero-placeholder" aria-hidden="true">
                <div className="home-hero-art">
                  <span className="home-hero-art-label">
                    SHOPNOVA / EVERYDAY
                  </span>
                  <span className="home-hero-art-copy">
                    Good finds,
                    <br />
                    thoughtfully picked.
                  </span>
                </div>
              </div>
            )}
            {heroProduct && (
              <Link
                to={`/products/${heroProduct._id}`}
                className="home-hero-product"
              >
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    A good place to start
                  </p>
                  <p className="mt-1 font-semibold text-white">
                    {heroProduct.name}
                  </p>
                </div>
                <span className="font-semibold text-primary-400">
                  {formatPrice(heroProduct.lowestPrice)}
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="marketplace-panel mx-3 mt-4 px-4 py-5 sm:mx-6 sm:px-6 sm:py-7 lg:mx-auto lg:mt-6 lg:max-w-7xl lg:px-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="home-eyebrow">Browse your way</p>
            <h2 className="section-title mt-2 text-3xl sm:text-4xl">
              Shop by category
            </h2>
          </div>
          <Link
            to="/products"
            className="hidden items-center gap-2 text-sm text-primary-400 hover:text-primary-300 sm:flex"
          >
            All products <FiArrowRight size={15} />
          </Link>
        </div>
        <div className="home-category-grid">
          {displayCategories.map((category, index) => (
            <Link
              key={category._id || category.slug || category.name}
              to={`/products?category=${encodeURIComponent(category.slug || category.name)}`}
              className="home-category group"
            >
              <span className="text-xs font-medium text-primary-400">
                {CATEGORY_MARKS[index % CATEGORY_MARKS.length]}
              </span>
              <span className="font-medium text-white">{category.name}</span>
              <FiArrowRight
                size={15}
                className="text-slate-500 transition-transform group-hover:translate-x-1"
              />
            </Link>
          ))}
        </div>
      </section>

      <section className="marketplace-panel mx-3 mt-4 px-4 py-5 sm:mx-6 sm:px-6 sm:py-7 lg:mx-auto lg:mt-6 lg:max-w-7xl lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
          <div>
            <p className="home-eyebrow">Picked for you</p>
            <h2 className="section-title mt-2 text-3xl sm:text-4xl">
              {featured.length > 0
                ? 'Featured products'
                : 'Items from Cloudinary'}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {featured.length > 0
                ? 'A few customer favourites to get you started.'
                : 'Browse the product images available in the store.'}
            </p>
          </div>
          <Link
            to={featured.length > 0 ? '/products?isFeatured=true' : '/products'}
            className="btn-secondary px-5 py-2.5"
          >
            View all <FiArrowRight size={15} />
          </Link>
        </div>
        {featuredLoading ? (
          <div className="product-grid">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div className="product-grid marketplace-product-grid">
            {featured.slice(0, 4).map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <CloudinaryImageGallery />
        )}
      </section>
    </div>
  );
};

export default Home;
