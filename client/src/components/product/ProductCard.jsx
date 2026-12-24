import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiBarChart2, FiHeart, FiStar, FiUsers } from 'react-icons/fi';
import { toggleWishlist } from '../../redux/slices/wishlistSlice';
import {
  MAX_COMPARE_PRODUCTS,
  toggleCompare,
} from '../../redux/slices/compareSlice';
import { formatPrice, truncate } from '../../utils/helpers';
import toast from 'react-hot-toast';

const ProductCard = ({ product }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { products: wishlistProducts } = useSelector((state) => state.wishlist);
  const { ids: compareIds } = useSelector((state) => state.compare);
  const [imgError, setImgError] = useState(false);

  const isWishlisted = wishlistProducts.some(
    (item) => item._id === product._id,
  );
  const isCompared = compareIds.includes(product._id);
  const discountPercent =
    product.lowestPrice > 0 && product.highestPrice > product.lowestPrice
      ? Math.round(
          ((product.highestPrice - product.lowestPrice) /
            product.highestPrice) *
            100,
        )
      : 0;
  const imageUrl = product.images?.[0]?.url;

  const handleWishlist = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      toast.error('Please log in to save items');
      navigate('/login');
      return;
    }
    dispatch(toggleWishlist(product._id));
  };

  const handleCompare = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isCompared && compareIds.length >= MAX_COMPARE_PRODUCTS) {
      toast.error(`Compare up to ${MAX_COMPARE_PRODUCTS} products at a time.`);
      return;
    }
    dispatch(toggleCompare(product._id));
    toast.success(
      isCompared ? 'Removed from comparison.' : 'Added to comparison.',
    );
  };

  return (
    <article className="product-card marketplace-product-card group flex h-full flex-col overflow-hidden rounded-2xl">
      <div className="relative">
        <Link to={`/products/${product._id}`} className="block">
          <div className="marketplace-product-image relative h-[220px] overflow-hidden bg-white/5">
            {imageUrl && !imgError ? (
              <img
                src={imageUrl}
                alt={product.name}
                onError={() => setImgError(true)}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Image unavailable
              </div>
            )}
            {discountPercent > 0 && (
              <span className="absolute left-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-white">
                Save {discountPercent}%
              </span>
            )}
            {product.isFeatured && (
              <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                Featured
              </span>
            )}
          </div>
        </Link>
        <button
          type="button"
          onClick={handleCompare}
          aria-label={isCompared ? 'Remove from comparison' : 'Compare product'}
          title={isCompared ? 'Remove from comparison' : 'Compare product'}
          className={`absolute right-14 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/50 backdrop-blur transition-colors ${
            isCompared ? 'text-amber-300' : 'text-white hover:text-amber-300'
          }`}
        >
          <FiBarChart2 size={17} />
        </button>
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/50 backdrop-blur transition-colors ${
            isWishlisted ? 'text-rose-400' : 'text-white hover:text-rose-400'
          }`}
        >
          <FiHeart size={17} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
        {product.sellerCount > 1 && (
          <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur">
            <FiUsers size={11} /> {product.sellerCount} sellers
          </span>
        )}
      </div>

      <Link
        to={`/products/${product._id}`}
        className="flex flex-1 flex-col p-4"
      >
        <span className="badge-primary mb-2 inline-block w-fit text-[10px]">
          {product.category || 'Product'}
        </span>
        <h3 className="mb-2 min-h-[2.5rem] text-sm font-semibold text-white transition-colors hover:text-primary-400">
          {truncate(product.name, 50)}
        </h3>
        <div className="mb-3 flex items-center gap-1.5">
          <FiStar
            size={12}
            className={
              product.avgRating >= 4
                ? 'fill-amber-400 text-amber-400'
                : 'text-amber-400'
            }
          />
          <span className="text-xs font-medium text-amber-400">
            {product.avgRating?.toFixed(1) || '0.0'}
          </span>
          <span className="text-xs text-slate-500">
            ({product.totalReviews || 0})
          </span>
        </div>
        <div className="mt-auto flex items-baseline gap-2">
          <p className="text-lg font-bold text-white">
            {formatPrice(product.lowestPrice)}
          </p>
          {product.highestPrice > product.lowestPrice && (
            <p className="text-xs text-slate-500 line-through">
              {formatPrice(product.highestPrice)}
            </p>
          )}
        </div>
      </Link>
    </article>
  );
};

export default ProductCard;
