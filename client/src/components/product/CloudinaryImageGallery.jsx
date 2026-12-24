import { useEffect, useState } from 'react';
import api from '../../services/api';

const CloudinaryImageGallery = () => {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api
      .get('/products/cloudinary-assets')
      .then(({ data }) => {
        if (!Array.isArray(data.assets)) {
          throw new Error(
            'The product image service returned an invalid response.',
          );
        }
        if (active) setAssets(data.assets);
      })
      .catch((requestError) => {
        if (active) {
          if (requestError.response?.status === 429) {
            setError(
              'The product image service is temporarily rate-limited. Please try again shortly.',
            );
          } else if (requestError.response?.status === 503) {
            setError(
              'Product images are not configured on the API host. Check the Cloudinary credentials.',
            );
          } else {
            setError(
              'Product images could not be loaded. Check the hosted API URL and Cloudinary configuration.',
            );
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <p className="py-12 text-center text-sm text-slate-400">
        Loading product images…
      </p>
    );
  }
  if (error) {
    return (
      <p role="status" className="py-12 text-center text-sm text-slate-400">
        {error}
      </p>
    );
  }
  if (assets.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-400">
        No product images are available yet.
      </p>
    );
  }

  return (
    <>
      <p className="mb-5 text-sm text-slate-400">
        Previewing Cloudinary images. Product descriptions and prices will
        appear when catalog details are added.
      </p>
      <div className="product-grid marketplace-product-grid">
        {assets.map((asset) => {
          if (!asset?.publicId || !asset?.imageUrl) return null;

          return (
            <article
              key={asset.publicId}
              className="product-card marketplace-product-card flex h-full flex-col overflow-hidden rounded-2xl"
            >
              <div className="marketplace-product-image h-[220px] overflow-hidden bg-white/5">
                <img
                  src={asset.imageUrl}
                  alt={asset.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="text-sm font-semibold text-white">
                  {asset.name}
                </h3>
                <p className="mt-2 text-xs text-slate-400">
                  Details and pricing coming soon
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
};

export default CloudinaryImageGallery;
