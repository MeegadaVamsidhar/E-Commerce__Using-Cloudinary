import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import {
  getSellerProducts,
  createSellerProduct,
  updateSellerProduct,
} from '../services/sellerService';
import FileUpload from '../components/common/FileUpload';
import toast from 'react-hot-toast';
import { fetchCategories } from '../redux/slices/productSlice';

const SellerProductForm = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { categories } = useSelector((state) => state.product);
  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    originalPrice: '',
    category: 'Electronics',
    brand: '',
    stock: '',
    isFeatured: false,
    images: [],
  });
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (categories.length === 0) dispatch(fetchCategories());
  }, [categories.length, dispatch]);

  useEffect(() => {
    if (
      !isEditing &&
      categories.length > 0 &&
      !categories.some((category) => category.name === form.category)
    ) {
      setForm((previous) => ({ ...previous, category: categories[0].name }));
    }
  }, [categories, form.category, isEditing]);

  useEffect(() => {
    if (isEditing) {
      const loadProduct = async () => {
        try {
          const { data } = await getSellerProducts();
          const product = data.products.find((p) => p._id === id);
          if (product) {
            setForm({
              name: product.name,
              description: product.description,
              price: product.price,
              originalPrice: product.originalPrice || '',
              category: product.category,
              brand: product.brand || '',
              stock: product.stock,
              isFeatured: product.isFeatured,
              images: product.images || [],
            });
          }
        } catch (err) {
          toast.error('Failed to load product');
        }
      };
      loadProduct();
    }
  }, [id, isEditing]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleImagesUploaded = (images) => {
    setForm((prev) => ({ ...prev, images: [...prev.images, ...images] }));
  };

  const removeImage = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !form.name.trim() ||
      !form.description.trim() ||
      !form.price ||
      !form.stock
    ) {
      return toast.error('Please fill in all required fields');
    }
    if (form.images.length === 0) {
      return toast.error('Please upload at least one product image');
    }

    const productData = {
      ...form,
      price: Number(form.price),
      originalPrice: form.originalPrice ? Number(form.originalPrice) : 0,
      stock: Number(form.stock),
    };

    setLoading(true);
    try {
      if (isEditing) {
        await updateSellerProduct(id, productData);
        toast.success('Product updated and resubmitted for approval');
      } else {
        await createSellerProduct(productData);
        toast.success('Product submitted for admin approval');
      }
      navigate('/seller');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 max-w-3xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate('/seller')}
          className="btn-ghost p-2 text-slate-400"
        >
          <FiArrowLeft size={20} />
        </button>
        <div>
          <h1 className="font-display font-bold text-2xl text-white">
            {isEditing ? 'Edit Product' : 'Add New Product'}
          </h1>
          <p className="text-slate-400 text-sm">
            {isEditing
              ? 'Update product details'
              : 'Fill in details to list your product'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-white font-semibold mb-2">Basic Information</h2>
          <div>
            <label className="input-label">Product Name *</label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Handmade Ceramic Vase"
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="input-label">Description *</label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={4}
              placeholder="Describe your product..."
              className="input-field resize-none"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="input-label">Category *</label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="input-field"
              >
                {categories.map((category) => (
                  <option
                    key={category._id || category.slug}
                    value={category.name}
                    style={{ background: '#0a0820' }}
                  >
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">Brand</label>
              <input
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="e.g. Your Brand"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="glass-card p-6 space-y-4">
          <h2 className="text-white font-semibold mb-2">Pricing & Inventory</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="input-label">Selling Price (₹) *</label>
              <input
                type="number"
                name="price"
                value={form.price}
                onChange={handleChange}
                placeholder="999"
                min={0}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="input-label">Original Price (₹)</label>
              <input
                type="number"
                name="originalPrice"
                value={form.originalPrice}
                onChange={handleChange}
                placeholder="1499"
                min={0}
                className="input-field"
              />
            </div>
            <div>
              <label className="input-label">Stock *</label>
              <input
                type="number"
                name="stock"
                value={form.stock}
                onChange={handleChange}
                placeholder="50"
                min={0}
                className="input-field"
                required
              />
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-white font-semibold mb-4">Product Images *</h2>
          <FileUpload
            type="image"
            multiple
            onFilesUploaded={handleImagesUploaded}
            onUploadingChange={setUploading}
            existingFiles={form.images}
            onRemoveFile={removeImage}
          />
        </div>

        <button
          type="submit"
          disabled={loading || uploading}
          className="btn-primary w-full py-4 text-base disabled:opacity-60"
        >
          {loading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{' '}
              Saving...
            </>
          ) : (
            <>
              <FiSave size={18} />{' '}
              {isEditing ? 'Update Product' : 'Submit for Approval'}
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default SellerProductForm;
