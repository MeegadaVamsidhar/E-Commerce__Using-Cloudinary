import { useEffect, useState } from 'react';
import { FiTag, FiLayers, FiEdit2, FiX, FiPlus } from 'react-icons/fi';
import api from '../../services/api';
import Loader from '../../components/common/Loader';
import FileUpload from '../../components/common/FileUpload';
import toast from 'react-hot-toast';

const EMPTY_CATEGORY = { name: '', description: '', banner: [] };
const EMPTY_COUPON = {
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: '',
  minimumOrderAmount: '0',
  maxDiscountAmount: '',
  usageLimit: '',
  startsAt: '',
  endsAt: '',
};

const AdminCatalog = () => {
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCouponId, setEditingCouponId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCatalog = async () => {
    setLoading(true);
    try {
      const [categoryResponse, couponResponse] = await Promise.all([
        api.get('/admin/catalog/categories'),
        api.get('/admin/catalog/coupons'),
      ]);
      setCategories(categoryResponse.data.categories);
      setCoupons(couponResponse.data.coupons);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          'Could not load catalog management data.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const saveCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...categoryForm,
        banner: categoryForm.banner[0] || null,
      };
      if (editingCategoryId) {
        await api.put(`/admin/catalog/categories/${editingCategoryId}`, {
          description: payload.description,
          banner: payload.banner,
        });
      } else {
        await api.post('/admin/catalog/categories', payload);
      }
      setCategoryForm(EMPTY_CATEGORY);
      setEditingCategoryId(null);
      await loadCatalog();
      toast.success(
        editingCategoryId ? 'Category updated.' : 'Category created.',
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not create category.',
      );
    } finally {
      setSaving(false);
    }
  };

  const editCategory = (category) => {
    setEditingCategoryId(category._id);
    setCategoryForm({
      name: category.name,
      description: category.description || '',
      banner: category.banner?.public_id ? [category.banner] : [],
    });
  };

  const changeCategoryActive = async (category) => {
    try {
      await api.put(`/admin/catalog/categories/${category._id}`, {
        isActive: !category.isActive,
      });
      await loadCatalog();
      toast.success(
        category.isActive
          ? 'Category hidden from shoppers.'
          : 'Category is now visible.',
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not update category.',
      );
    }
  };

  const saveCoupon = async (event) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      ...couponForm,
      discountValue: Number(couponForm.discountValue),
      minimumOrderAmount: Number(couponForm.minimumOrderAmount || 0),
      maxDiscountAmount: couponForm.maxDiscountAmount
        ? Number(couponForm.maxDiscountAmount)
        : undefined,
      usageLimit: couponForm.usageLimit
        ? Number(couponForm.usageLimit)
        : undefined,
      startsAt: couponForm.startsAt
        ? new Date(couponForm.startsAt).toISOString()
        : undefined,
      endsAt: couponForm.endsAt
        ? new Date(couponForm.endsAt).toISOString()
        : undefined,
    };

    try {
      if (editingCouponId) {
        await api.put(`/admin/catalog/coupons/${editingCouponId}`, payload);
        toast.success('Coupon updated.');
      } else {
        await api.post('/admin/catalog/coupons', payload);
        toast.success('Coupon created.');
      }
      setCouponForm(EMPTY_COUPON);
      setEditingCouponId(null);
      await loadCatalog();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const editCoupon = (coupon) => {
    setEditingCouponId(coupon._id);
    setCouponForm({
      code: coupon.code,
      description: coupon.description || '',
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      minimumOrderAmount: String(coupon.minimumOrderAmount || 0),
      maxDiscountAmount:
        coupon.maxDiscountAmount == null
          ? ''
          : String(coupon.maxDiscountAmount),
      usageLimit: coupon.usageLimit == null ? '' : String(coupon.usageLimit),
      startsAt: coupon.startsAt
        ? new Date(coupon.startsAt).toISOString().slice(0, 16)
        : '',
      endsAt: coupon.endsAt
        ? new Date(coupon.endsAt).toISOString().slice(0, 16)
        : '',
    });
  };

  const deactivateCoupon = async (coupon) => {
    try {
      await api.delete(`/admin/catalog/coupons/${coupon._id}`);
      await loadCatalog();
      toast.success('Coupon deactivated.');
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not deactivate coupon.',
      );
    }
  };

  if (loading)
    return (
      <div className="pt-32 flex justify-center">
        <Loader size="lg" />
      </div>
    );

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="font-display font-bold text-3xl text-white mb-2">
          Catalog Management
        </h1>
        <p className="text-slate-400 mb-8">
          Manage shopper-facing categories and coupon rules.
        </p>

        <div className="grid lg:grid-cols-2 gap-6">
          <section className="glass-card p-6">
            <h2 className="text-white font-semibold text-xl flex items-center gap-2 mb-5">
              <FiLayers /> Categories
            </h2>
            <form onSubmit={saveCategory} className="space-y-3 mb-6">
              <input
                className="input-field"
                required
                minLength={2}
                maxLength={80}
                placeholder="Category name"
                disabled={Boolean(editingCategoryId)}
                value={categoryForm.name}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, name: event.target.value })
                }
              />
              <textarea
                className="input-field"
                rows={2}
                maxLength={200}
                placeholder="Short description (optional)"
                value={categoryForm.description}
                onChange={(event) =>
                  setCategoryForm({
                    ...categoryForm,
                    description: event.target.value,
                  })
                }
              />
              <FileUpload
                onFilesUploaded={(banner) =>
                  setCategoryForm((current) => ({ ...current, banner }))
                }
                existingFiles={categoryForm.banner}
                onRemoveFile={() =>
                  setCategoryForm((current) => ({ ...current, banner: [] }))
                }
              />
              <div className="flex gap-2">
                <button
                  className="btn-primary px-4 py-2 flex items-center gap-2"
                  disabled={saving}
                >
                  <FiPlus />{' '}
                  {editingCategoryId ? 'Save Category' : 'Add Category'}
                </button>
                {editingCategoryId && (
                  <button
                    type="button"
                    className="btn-secondary px-4 py-2"
                    onClick={() => {
                      setEditingCategoryId(null);
                      setCategoryForm(EMPTY_CATEGORY);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
            <div className="space-y-2">
              {categories.length === 0 && (
                <p className="text-slate-400 text-sm">
                  No categories created yet.
                </p>
              )}
              {categories.map((category) => (
                <div
                  key={category._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5"
                >
                  <div>
                    <p className="text-white font-medium">{category.name}</p>
                    <p className="text-slate-500 text-xs">
                      {category.description || category.slug}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editCategory(category)}
                      className="btn-secondary p-2"
                      aria-label={`Edit ${category.name}`}
                    >
                      <FiEdit2 />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeCategoryActive(category)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      {category.isActive ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card p-6">
            <h2 className="text-white font-semibold text-xl flex items-center gap-2 mb-5">
              <FiTag /> Coupons
            </h2>
            <form onSubmit={saveCoupon} className="space-y-3 mb-6">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  className="input-field uppercase"
                  required
                  minLength={3}
                  maxLength={30}
                  placeholder="CODE"
                  value={couponForm.code}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      code: event.target.value.toUpperCase(),
                    })
                  }
                />
                <select
                  className="input-field"
                  value={couponForm.discountType}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      discountType: event.target.value,
                    })
                  }
                >
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed amount</option>
                </select>
                <input
                  className="input-field"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="Discount value"
                  value={couponForm.discountValue}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      discountValue: event.target.value,
                    })
                  }
                />
                <input
                  className="input-field"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Minimum order amount"
                  value={couponForm.minimumOrderAmount}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      minimumOrderAmount: event.target.value,
                    })
                  }
                />
                <input
                  className="input-field"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Maximum discount (optional)"
                  value={couponForm.maxDiscountAmount}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      maxDiscountAmount: event.target.value,
                    })
                  }
                />
                <input
                  className="input-field"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Usage limit (optional)"
                  value={couponForm.usageLimit}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      usageLimit: event.target.value,
                    })
                  }
                />
                <input
                  className="input-field"
                  type="datetime-local"
                  aria-label="Coupon starts at"
                  value={couponForm.startsAt}
                  onChange={(event) =>
                    setCouponForm({
                      ...couponForm,
                      startsAt: event.target.value,
                    })
                  }
                />
                <input
                  className="input-field"
                  type="datetime-local"
                  aria-label="Coupon ends at"
                  value={couponForm.endsAt}
                  onChange={(event) =>
                    setCouponForm({ ...couponForm, endsAt: event.target.value })
                  }
                />
              </div>
              <textarea
                className="input-field"
                rows={2}
                maxLength={200}
                placeholder="Description (optional)"
                value={couponForm.description}
                onChange={(event) =>
                  setCouponForm({
                    ...couponForm,
                    description: event.target.value,
                  })
                }
              />
              <div className="flex gap-2">
                <button
                  className="btn-primary px-4 py-2 flex items-center gap-2"
                  disabled={saving}
                >
                  <FiPlus /> {editingCouponId ? 'Save Coupon' : 'Create Coupon'}
                </button>
                {editingCouponId && (
                  <button
                    type="button"
                    className="btn-secondary px-4 py-2 flex items-center gap-2"
                    onClick={() => {
                      setEditingCouponId(null);
                      setCouponForm(EMPTY_COUPON);
                    }}
                  >
                    <FiX /> Cancel
                  </button>
                )}
              </div>
            </form>
            <div className="space-y-2">
              {coupons.length === 0 && (
                <p className="text-slate-400 text-sm">
                  No coupons created yet.
                </p>
              )}
              {coupons.map((coupon) => (
                <div
                  key={coupon._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5"
                >
                  <div>
                    <p className="text-white font-semibold">
                      {coupon.code}{' '}
                      <span className="text-primary-300 text-xs">
                        {coupon.discountType === 'percentage'
                          ? `${coupon.discountValue}%`
                          : `₹${coupon.discountValue}`}
                      </span>
                    </p>
                    <p className="text-slate-500 text-xs">
                      {coupon.usedCount} used
                      {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''} ·{' '}
                      {coupon.isActive ? 'Active' : 'Inactive'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-secondary p-2"
                      aria-label={`Edit ${coupon.code}`}
                      onClick={() => editCoupon(coupon)}
                    >
                      <FiEdit2 />
                    </button>
                    {coupon.isActive && (
                      <button
                        type="button"
                        className="btn-secondary p-2 text-rose-300"
                        aria-label={`Deactivate ${coupon.code}`}
                        onClick={() => deactivateCoupon(coupon)}
                      >
                        <FiX />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default AdminCatalog;
