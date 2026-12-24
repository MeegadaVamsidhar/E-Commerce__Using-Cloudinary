import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { FiFilter, FiX, FiChevronDown, FiSearch } from 'react-icons/fi';
import { fetchProducts, fetchCategories } from '../redux/slices/productSlice';
import ProductCard from '../components/product/ProductCard';
import { SkeletonGrid } from '../components/common/SkeletonCard';
import CloudinaryImageGallery from '../components/product/CloudinaryImageGallery';
import useDebounce from '../hooks/useDebounce';

const Products = () => {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, productsLoading, error, total, pages } =
    useSelector((state) => state.product);

  const [keyword, setKeyword] = useState(searchParams.get('keyword') || '');
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || '',
  );
  const [featuredOnly, setFeaturedOnly] = useState(
    searchParams.get('isFeatured') === 'true',
  );
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [currentPage, setCurrentPage] = useState(
    Number(searchParams.get('page')) || 1,
  );
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const debouncedKeyword = useDebounce(keyword, 500);
  const categorySlug = (value) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const matchedCategory = categories.find(
    (category) =>
      category.name?.trim().toLowerCase() ===
        selectedCategory.trim().toLowerCase() ||
      categorySlug(category.slug || category.name || '') ===
        categorySlug(selectedCategory),
  );
  const categoryForRequest = matchedCategory?.name || selectedCategory;
  const categoryLabel = matchedCategory?.name || selectedCategory;
  const hasActiveFilters = Boolean(
    debouncedKeyword.trim() ||
    selectedCategory ||
    featuredOnly ||
    minPrice ||
    maxPrice ||
    sortBy !== 'newest',
  );

  useEffect(() => {
    const requestParams = {
      keyword: debouncedKeyword,
      category: categoryForRequest,
      isFeatured: featuredOnly ? 'true' : '',
      sort: sortBy,
      minPrice,
      maxPrice,
      page: currentPage,
      limit: 12,
    };
    Object.keys(requestParams).forEach((key) => {
      if (!requestParams[key]) delete requestParams[key];
    });
    dispatch(fetchProducts(requestParams));
  }, [
    debouncedKeyword,
    categoryForRequest,
    featuredOnly,
    sortBy,
    minPrice,
    maxPrice,
    currentPage,
    dispatch,
  ]);

  useEffect(() => {
    const urlParams = {
      keyword: debouncedKeyword,
      category: selectedCategory,
      isFeatured: featuredOnly ? 'true' : '',
      sort: sortBy,
      minPrice,
      maxPrice,
      page: currentPage,
    };
    Object.keys(urlParams).forEach((key) => {
      if (!urlParams[key]) delete urlParams[key];
    });
    const nextSearch = new URLSearchParams(urlParams).toString();
    if (nextSearch !== searchParams.toString()) {
      setSearchParams(urlParams, { replace: true });
    }
  }, [
    debouncedKeyword,
    selectedCategory,
    featuredOnly,
    sortBy,
    minPrice,
    maxPrice,
    currentPage,
    searchParams,
    setSearchParams,
  ]);

  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const changeKeyword = (value) => {
    setKeyword(value);
    setCurrentPage(1);
  };
  const changeCategory = (value) => {
    setSelectedCategory(value);
    setCurrentPage(1);
  };
  const changeFeatured = (value) => {
    setFeaturedOnly(value);
    setCurrentPage(1);
  };
  const changeMinPrice = (value) => {
    setMinPrice(value);
    setCurrentPage(1);
  };
  const changeMaxPrice = (value) => {
    setMaxPrice(value);
    setCurrentPage(1);
  };

  const clearAllFilters = () => {
    setKeyword('');
    setSelectedCategory('');
    setFeaturedOnly(false);
    setSortBy('newest');
    setMinPrice('');
    setMaxPrice('');
    setCurrentPage(1);
  };

  return (
    <div className="marketplace-page marketplace-catalog min-h-screen px-3 pb-10 pt-20 sm:px-5 sm:pb-14 md:pt-[116px] lg:px-6">
      <div className="mb-8">
        <h1 className="font-display font-bold text-3xl text-white mb-2">
          {categoryLabel ||
            (featuredOnly ? 'Featured Products' : 'All Products')}
        </h1>
        <p className="text-slate-400">
          {productsLoading ? 'Searching...' : `${total} products found`}
        </p>
      </div>

      <div className="mx-auto flex max-w-[1500px] gap-5 lg:gap-8">
        <aside className="hidden w-64 flex-shrink-0 space-y-6 lg:block">
          <FilterPanel
            categories={categories}
            keyword={keyword}
            setKeyword={changeKeyword}
            selectedCategory={selectedCategory}
            setSelectedCategory={changeCategory}
            featuredOnly={featuredOnly}
            setFeaturedOnly={changeFeatured}
            minPrice={minPrice}
            setMinPrice={changeMinPrice}
            maxPrice={maxPrice}
            setMaxPrice={changeMaxPrice}
            clearAll={clearAllFilters}
          />
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
            <button
              onClick={() => setShowMobileFilters(true)}
              className="marketplace-filter-button btn-secondary flex items-center gap-2 px-3 py-2 text-sm lg:hidden"
            >
              <FiFilter /> Filters
            </button>
            <div className="relative ml-auto">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="marketplace-sort appearance-none input-field w-40 py-2 pl-3 pr-9 text-sm sm:w-48"
              >
                <option value="newest">Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Rating</option>
              </select>
              <FiChevronDown
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                size={14}
              />
            </div>
          </div>

          {productsLoading ? (
            <SkeletonGrid count={12} />
          ) : error ? (
            <p role="status" className="py-12 text-center text-sm text-red-600">
              {error}
            </p>
          ) : products.length > 0 ? (
            <div className="product-grid marketplace-product-grid">
              {products.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          ) : !hasActiveFilters ? (
            <CloudinaryImageGallery />
          ) : (
            <p
              role="status"
              className="py-12 text-center text-sm text-slate-500"
            >
              No catalog products match these filters.
            </p>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-12">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
              >
                Prev
              </button>
              {Array.from({ length: pages }).map((_, i) => (
                <button
                  key={i + 1}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-9 h-9 rounded-lg text-sm ${currentPage === i + 1 ? 'bg-primary-500 text-white' : 'text-slate-400 hover:bg-white/5'}`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                onClick={() => setCurrentPage((p) => Math.min(pages, p + 1))}
                disabled={currentPage === pages}
                className="btn-secondary px-4 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {showMobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setShowMobileFilters(false)}
          />
          <div className="marketplace-filter-drawer absolute right-0 top-0 h-full w-[min(90vw,22rem)] overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-white font-semibold">Filters</h3>
              <button
                onClick={() => setShowMobileFilters(false)}
                className="text-slate-400 hover:text-white"
              >
                <FiX size={20} />
              </button>
            </div>
            <FilterPanel
              categories={categories}
              keyword={keyword}
              setKeyword={changeKeyword}
              selectedCategory={selectedCategory}
              setSelectedCategory={changeCategory}
              featuredOnly={featuredOnly}
              setFeaturedOnly={changeFeatured}
              minPrice={minPrice}
              setMinPrice={changeMinPrice}
              maxPrice={maxPrice}
              setMaxPrice={changeMaxPrice}
              clearAll={clearAllFilters}
            />
          </div>
        </div>
      )}
    </div>
  );
};

const FilterPanel = ({
  categories,
  keyword,
  setKeyword,
  selectedCategory,
  setSelectedCategory,
  featuredOnly,
  setFeaturedOnly,
  minPrice,
  setMinPrice,
  maxPrice,
  setMaxPrice,
  clearAll,
}) => (
  <div className="marketplace-filters space-y-6">
    <div>
      <label className="input-label">Search</label>
      <div className="relative">
        <FiSearch
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          size={14}
        />
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Search..."
          className="input-field pl-9 py-2 text-sm"
        />
      </div>
    </div>
    <div>
      <label className="input-label">Category</label>
      <div className="space-y-1 max-h-52 overflow-y-auto">
        <button
          onClick={() => setSelectedCategory('')}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm ${!selectedCategory ? 'text-primary-400 bg-primary-500/10' : 'text-slate-400'}`}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category._id || category.slug}
            onClick={() => setSelectedCategory(category.slug || category.name)}
            aria-pressed={
              selectedCategory === category.name ||
              selectedCategory === category.slug
            }
            className={`w-full text-left px-3 py-2 rounded-lg text-sm ${selectedCategory === category.name || selectedCategory === category.slug ? 'text-primary-400 bg-primary-500/10' : 'text-slate-400'}`}
          >
            {category.name}
          </button>
        ))}
      </div>
    </div>
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={featuredOnly}
        onChange={(event) => setFeaturedOnly(event.target.checked)}
      />
      Featured products
    </label>
    <div>
      <label className="input-label">Price Range</label>
      <div className="flex gap-2">
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Min"
          value={minPrice}
          onChange={(e) => setMinPrice(e.target.value)}
          className="input-field py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="Max"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="input-field py-2 text-sm"
        />
      </div>
    </div>
    <button onClick={clearAll} className="btn-secondary w-full py-2 text-sm">
      Clear All
    </button>
  </div>
);

export default Products;
