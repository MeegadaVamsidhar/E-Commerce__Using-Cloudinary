import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FiBarChart2, FiX } from 'react-icons/fi';
import { clearCompare, toggleCompare } from '../redux/slices/compareSlice';
import api from '../services/api';
import { formatPrice } from '../utils/helpers';
import Loader from '../components/common/Loader';

const Compare = () => {
  const dispatch = useDispatch();
  const ids = useSelector((state) => state.compare.ids);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    if (ids.length === 0) {
      setProducts([]);
      setError('');
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError('');
    Promise.all(
      ids.map(async (id) => {
        try {
          const { data } = await api.get(`/products/${id}`);
          return { id, product: data.product, error: '' };
        } catch (requestError) {
          return {
            id,
            product: null,
            error:
              requestError.response?.data?.message ||
              'Product details could not be loaded.',
          };
        }
      }),
    )
      .then((results) => {
        if (!active) return;
        setProducts(results);
        if (results.some((result) => result.error)) {
          setError(
            'Some saved products are unavailable. Remove them to update your comparison.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ids]);

  const specificationNames = useMemo(
    () => [
      ...new Set(
        products.flatMap(
          ({ product }) =>
            product?.specifications?.map(
              (specification) => specification.name,
            ) || [],
        ),
      ),
    ],
    [products],
  );

  const rows = [
    { label: 'Brand', value: (product) => product.brand || '—' },
    { label: 'Category', value: (product) => product.category || '—' },
    {
      label: 'Price range',
      value: (product) =>
        product.highestPrice > product.lowestPrice
          ? `${formatPrice(product.lowestPrice)} – ${formatPrice(product.highestPrice)}`
          : formatPrice(product.lowestPrice),
    },
    {
      label: 'Rating',
      value: (product) => `${Number(product.avgRating || 0).toFixed(1)} / 5`,
    },
    { label: 'Reviews', value: (product) => product.totalReviews || 0 },
    {
      label: 'Available sellers',
      value: (product) => product.sellers?.length || 0,
    },
    { label: 'Description', value: (product) => product.description || '—' },
    ...specificationNames.map((name) => ({
      label: name,
      value: (product) =>
        product.specifications?.find(
          (specification) =>
            specification.name.toLowerCase() === name.toLowerCase(),
        )?.value || '—',
    })),
  ];

  return (
    <div className="marketplace-page min-h-screen px-3 pb-12 pt-20 sm:px-5 sm:pt-[116px] lg:px-6">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="home-eyebrow">Shop smarter</p>
            <h1 className="mt-2 font-display text-3xl font-bold text-white">
              Compare products
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Compare prices, ratings, sellers, and specifications side by side.
            </p>
          </div>
          {ids.length > 0 && (
            <button
              type="button"
              onClick={() => dispatch(clearCompare())}
              className="btn-secondary px-4 py-2 text-sm"
            >
              Clear comparison
            </button>
          )}
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <Loader size="lg" />
          </div>
        )}
        {!loading && ids.length === 0 && (
          <div className="glass-card py-14 text-center">
            <FiBarChart2 className="mx-auto mb-3 text-primary-400" size={30} />
            <h2 className="text-lg font-semibold text-white">
              No products selected
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Add products from the shop to compare them here.
            </p>
            <Link
              to="/products"
              className="btn-primary mt-5 inline-flex px-5 py-2.5 text-sm"
            >
              Browse products
            </Link>
          </div>
        )}
        {!loading && ids.length > 0 && (
          <>
            {error && (
              <p role="status" className="mb-4 text-sm text-amber-300">
                {error}
              </p>
            )}
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[760px] border-collapse bg-slate-950/60 text-left">
                <thead>
                  <tr>
                    <th
                      scope="col"
                      className="sticky left-0 z-10 w-40 bg-slate-900 p-4 text-xs uppercase text-slate-400"
                    >
                      Product
                    </th>
                    {products.map(({ id, product, error: productError }) => (
                      <th
                        key={id}
                        scope="col"
                        className="min-w-[220px] border-l border-white/10 p-4 align-top"
                      >
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => dispatch(toggleCompare(id))}
                            aria-label="Remove product from comparison"
                            className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                          >
                            <FiX size={16} />
                          </button>
                        </div>
                        {product ? (
                          <>
                            <Link to={`/products/${id}`} className="block">
                              <div className="mb-3 flex h-36 items-center justify-center rounded-lg bg-white p-3">
                                {product.images?.[0]?.url ? (
                                  <img
                                    src={product.images[0].url}
                                    alt={product.name}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                ) : (
                                  <span className="text-xs text-slate-500">
                                    Image unavailable
                                  </span>
                                )}
                              </div>
                              <span className="text-sm font-semibold text-white hover:text-primary-300">
                                {product.name}
                              </span>
                            </Link>
                          </>
                        ) : (
                          <p className="text-sm text-slate-400">
                            {productError || 'Product unavailable.'}
                          </p>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ label, value }) => (
                    <tr key={label} className="border-t border-white/10">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-slate-900 p-4 text-xs font-medium text-slate-400"
                      >
                        {label}
                      </th>
                      {products.map(({ id, product }) => (
                        <td
                          key={id}
                          className="border-l border-white/10 p-4 text-sm text-slate-200"
                        >
                          {product ? value(product) : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Compare;
