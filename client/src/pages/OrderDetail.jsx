import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  FiPackage,
  FiMapPin,
  FiCreditCard,
  FiClock,
  FiArrowLeft,
  FiCheckCircle,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../services/api';
import { fetchOrder } from '../redux/slices/orderSlice';
import { formatPrice, formatDate, getOrderStatusClass } from '../utils/helpers';
import Loader from '../components/common/Loader';

const OrderDetail = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { currentOrder: order, loading } = useSelector((state) => state.order);
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  useEffect(() => {
    dispatch(fetchOrder(id));
  }, [dispatch, id]);

  if (loading)
    return (
      <div className="pt-32 flex justify-center">
        <Loader size="lg" />
      </div>
    );
  if (!order)
    return <div className="pt-32 text-center text-white">Order not found.</div>;

  const STEPS = ['Pending', 'Processing', 'Shipped', 'Delivered'];
  const currentStepIdx = STEPS.indexOf(order.orderStatus);
  const deliveredAt = order.deliveredAt
    ? new Date(order.deliveredAt).getTime()
    : 0;
  const returnWindowOpen =
    deliveredAt > 0 &&
    Date.now() >= deliveredAt &&
    Date.now() <= deliveredAt + 7 * 24 * 60 * 60 * 1000;

  const handleReturnRequest = async (event) => {
    event.preventDefault();
    setSubmittingReturn(true);
    try {
      await api.post(`/orders/${id}/returns`, { reason: returnReason });
      setReturnReason('');
      await dispatch(fetchOrder(id));
      toast.success('Return request submitted for admin review.');
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          'Could not submit your return request.',
      );
    } finally {
      setSubmittingReturn(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 max-w-4xl mx-auto">
      <Link
        to="/dashboard?tab=orders"
        className="flex items-center gap-2 text-sm text-slate-400 mb-6 hover:text-white"
      >
        <FiArrowLeft /> Back to Orders
      </Link>
      <div className="flex flex-wrap justify-between items-start gap-4 mb-8">
        <div>
          <h1 className="font-display font-bold text-3xl text-white">
            Order Details
          </h1>
          <p className="text-slate-500 text-sm font-mono mt-1">
            ID: #{order._id.toUpperCase()}
          </p>
        </div>
        <div className="text-right">
          <span
            className={`${getOrderStatusClass(order.orderStatus)} px-4 py-1.5 text-xs font-bold rounded-full`}
          >
            {order.orderStatus}
          </span>
          <p className="text-slate-400 text-xs mt-2">
            {formatDate(order.createdAt)}
          </p>
        </div>
      </div>

      {order.orderStatus === 'Cancelled' ? (
        <div className="alert alert-warning mb-8" role="status">
          This order was cancelled. Contact support if you need help with a
          refund.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-10">
          {STEPS.map((step, idx) => (
            <div
              key={step}
              className="flex flex-col items-center gap-2 relative"
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${idx <= currentStepIdx ? 'bg-primary-500 border-primary-500 text-white' : 'border-white/10 text-slate-600'}`}
              >
                {idx < currentStepIdx ? (
                  <FiCheckCircle size={20} />
                ) : (
                  <FiClock size={20} />
                )}
              </div>
              <span
                className={`text-[10px] font-bold uppercase ${idx <= currentStepIdx ? 'text-primary-400' : 'text-slate-600'}`}
              >
                {step}
              </span>
              {idx < 3 && (
                <div
                  className={`hidden sm:block absolute left-[70%] top-5 w-[60%] h-0.5 ${idx < currentStepIdx ? 'bg-primary-500' : 'bg-white/10'}`}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {order.returnRequest ? (
        <section
          className="glass-card mb-8 p-5 sm:p-6"
          aria-labelledby="return-status-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="return-status-title" className="font-bold text-white">
              Return request
            </h2>
            <span className="badge-warning text-xs">
              {order.returnRequest.status}
            </span>
          </div>
          <p className="mt-3 text-sm text-slate-300">
            {order.returnRequest.reason}
          </p>
          {order.returnRequest.reviewNote && (
            <p className="mt-2 text-sm text-slate-400">
              Admin note: {order.returnRequest.reviewNote}
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            {order.paymentInfo.method === 'cod'
              ? 'COD refunds are handled manually by the store after approval.'
              : 'Online refunds are initiated automatically after admin approval.'}
          </p>
          {order.returnRequest.status === 'RefundProcessing' && (
            <p role="status" className="mt-2 text-sm text-amber-300">
              Refund status is being reconciled with the payment gateway.
            </p>
          )}
        </section>
      ) : order.orderStatus === 'Delivered' && returnWindowOpen ? (
        <form
          onSubmit={handleReturnRequest}
          className="glass-card mb-8 space-y-3 p-5 sm:p-6"
        >
          <h2 className="font-bold text-white">Request a return</h2>
          <p className="text-sm text-slate-400">
            Submit your request within 7 days of delivery. The store must
            approve it before a refund is issued.
          </p>
          <label htmlFor="return-reason" className="sr-only">
            Reason for return
          </label>
          <textarea
            id="return-reason"
            value={returnReason}
            onChange={(event) => setReturnReason(event.target.value)}
            minLength={10}
            maxLength={500}
            required
            placeholder="Tell us why you want to return this order"
            className="input-field min-h-[96px]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {returnReason.length}/500 characters
            </span>
            <button
              type="submit"
              disabled={submittingReturn}
              className="btn-primary px-5 py-2.5 text-sm"
            >
              {submittingReturn ? 'Submitting…' : 'Submit return request'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="glass-card p-6">
          <h3 className="flex items-center gap-2 text-white font-bold mb-4">
            <FiMapPin /> Delivery Address
          </h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            {order.shippingAddress.recipientName && (
              <>
                {order.shippingAddress.recipientName}
                <br />
              </>
            )}
            {order.shippingAddress.street}
            <br />
            {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
            {order.shippingAddress.zip}
            <br />
            {order.shippingAddress.country}
            <br />
            Phone: {order.shippingAddress.phone}
          </p>
        </div>
        <div className="glass-card p-6">
          <h3 className="flex items-center gap-2 text-white font-bold mb-4">
            <FiCreditCard /> Payment Status
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Method</span>
              <span className="text-white uppercase font-bold">
                {order.paymentInfo.method}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Status</span>
              <span
                className={
                  order.paymentInfo.status === 'paid'
                    ? 'text-emerald-400 font-bold'
                    : 'text-amber-400 font-bold'
                }
              >
                {order.paymentInfo.status.toUpperCase()}
              </span>
            </div>
            {order.paidAt && (
              <div className="flex justify-between text-xs text-slate-500">
                <span>Paid At</span>
                <span>{formatDate(order.paidAt)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <h3 className="flex items-center gap-2 text-white font-bold p-6 border-b border-white/10">
          <FiPackage /> Order Items
        </h3>
        <div className="divide-y divide-white/10">
          {order.orderItems.map((item) => (
            <div key={item.product} className="flex gap-4 p-6 items-center">
              <img
                src={item.image}
                className="w-16 h-16 rounded-xl object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-bold truncate">
                  {item.name}
                </p>
                <p className="text-slate-400 text-xs">
                  {item.quantity} x {formatPrice(item.price)}
                </p>
              </div>
              <p className="text-white font-bold">
                {formatPrice(item.quantity * item.price)}
              </p>
            </div>
          ))}
        </div>
        <div className="p-6 bg-white/5 space-y-3 text-sm">
          <div className="flex justify-between text-slate-400">
            <span>Subtotal</span>
            <span>{formatPrice(order.itemsPrice)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>
                Coupon {order.couponCode ? `(${order.couponCode})` : ''}
              </span>
              <span>-{formatPrice(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-400">
            <span>Shipping</span>
            <span>{formatPrice(order.shippingPrice)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Tax</span>
            <span>{formatPrice(order.taxPrice)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-primary-400 border-t border-white/10 pt-3">
            <span>Grand Total</span>
            <span>{formatPrice(order.totalPrice)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderDetail;
