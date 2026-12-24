import { useEffect, useState } from 'react';
import { FiCheck, FiX } from 'react-icons/fi';
import { listCloudinaryProductImages } from '../../services/uploadService';
import toast from 'react-hot-toast';

const CloudinaryMediaPicker = ({
  open,
  onClose,
  onAdd,
  existingFiles,
  maxSelection = 5,
}) => {
  const [assets, setAssets] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setAssets([]);
    setSelectedIds([]);
    setNextCursor(null);
    setLoading(true);

    listCloudinaryProductImages()
      .then(({ data }) => {
        if (cancelled) return;
        setAssets(data.assets);
        setNextCursor(data.nextCursor);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error.response?.data?.message || 'Failed to load Cloudinary images',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const availableSlots = Math.max(0, maxSelection - existingFiles.length);

  const toggleSelection = (asset) => {
    setSelectedIds((current) => {
      if (current.includes(asset.public_id)) {
        return current.filter((publicId) => publicId !== asset.public_id);
      }
      if (existingFiles.some((file) => file.public_id === asset.public_id))
        return current;
      if (current.length >= availableSlots) return current;
      return [...current, asset.public_id];
    });
  };

  const loadMore = async () => {
    if (!nextCursor || loading) return;
    setLoading(true);
    try {
      const { data } = await listCloudinaryProductImages({ nextCursor });
      setAssets((current) => [...current, ...data.assets]);
      setNextCursor(data.nextCursor);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          'Failed to load more Cloudinary images',
      );
    } finally {
      setLoading(false);
    }
  };

  const addSelected = () => {
    const selectedAssets = assets
      .filter((asset) => selectedIds.includes(asset.public_id))
      .map(({ public_id, url }) => ({ public_id, url }));
    onAdd(selectedAssets);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="glass-card w-full max-w-4xl max-h-[85vh] overflow-y-auto p-6"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloudinary-picker-title"
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              id="cloudinary-picker-title"
              className="text-white font-semibold text-lg"
            >
              Cloudinary product images
            </h2>
            <p className="text-slate-400 text-sm">
              Select up to {availableSlots} image(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
            aria-label="Close media picker"
          >
            <FiX size={20} />
          </button>
        </div>

        {assets.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {assets.map((asset) => {
              const isSelected = selectedIds.includes(asset.public_id);
              const isAlreadyAdded = existingFiles.some(
                (file) => file.public_id === asset.public_id,
              );
              const isDisabled =
                isAlreadyAdded ||
                (!isSelected && selectedIds.length >= availableSlots);
              return (
                <button
                  type="button"
                  key={asset.public_id}
                  title={asset.public_id}
                  onClick={() => toggleSelection(asset)}
                  disabled={isDisabled}
                  className={`relative rounded-xl overflow-hidden border-2 transition-colors disabled:opacity-50 ${
                    isSelected
                      ? 'border-primary-400'
                      : 'border-white/10 hover:border-white/40'
                  }`}
                >
                  <img
                    src={asset.url}
                    alt=""
                    className="w-full aspect-square object-cover"
                    loading="lazy"
                  />
                  {isSelected && (
                    <span className="absolute top-2 right-2 rounded-full bg-primary-500 p-1 text-white">
                      <FiCheck size={14} />
                    </span>
                  )}
                  {isAlreadyAdded && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-xs text-white">
                      Already added
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : !loading ? (
          <p className="py-10 text-center text-slate-400">
            No images found in the ecommerce/products Cloudinary folder.
          </p>
        ) : null}

        <div className="flex justify-between items-center mt-5">
          {nextCursor ? (
            <button
              type="button"
              onClick={loadMore}
              disabled={loading}
              className="btn-secondary px-4 py-2 text-sm disabled:opacity-50"
            >
              {loading ? 'Loading...' : 'Load more'}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={addSelected}
            disabled={selectedIds.length === 0}
            className="btn-primary px-4 py-2 text-sm disabled:opacity-50"
          >
            Add selected ({selectedIds.length})
          </button>
        </div>
      </section>
    </div>
  );
};

export default CloudinaryMediaPicker;
