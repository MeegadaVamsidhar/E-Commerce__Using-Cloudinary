// ============================================================
// AdminOrders.jsx — Admin order management table
// View all orders, filter by status, update order status.
// ============================================================

import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FiFilter, FiRotateCcw } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../../services/api';
import {
  fetchAdminOrders,
  updateOrderStatus,
} from '../../redux/slices/adminSlice';
import Loader from '../../components/common/Loader';
import {
  formatPrice,
  formatDate,
  getOrderStatusClass,
} from '../../utils/helpers';

const STATUS_OPTIONS = [
  '',
  'Pending',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];
const RETURN_STATUSES = [
  'Requested',
  'Approved',
  'Rejected',
  'RefundProcessing',
  'Refunded',
  'ManualRefundCompleted',
];

const AdminOrders = () => {
  const dispatch = useDispatch();
  const { orders, loading, totalOrders } = useSelector((state) => state.admin);
  const [statusFilter, setStatusFilter] = useState('');
  const [view, setView] = useState('orders');
  const [returnStatus, setReturnStatus] = useState('Requested');
  const [returnRequests, setReturnRequests] = useState([]);
  const [returnLoading, setReturnLoading] = useState(false);
  const [returnNotes, setReturnNotes] = useState({});

  useEffect(() => {
    dispatch(
      fetchAdminOrders({ status: statusFilter || undefined, limit: 50 }),
    );
  }, [dispatch, statusFilter]);

  const handleStatusChange = (orderId, newStatus) => {
    dispatch(updateOrderStatus({ id: orderId, status: newStatus }));
  };

  const loadReturnRequests = useCallback(async () => {
    setReturnLoading(true);
    try {
      const { data } = await api.get('/admin/returns', {
        params: { status: returnStatus },
      });
      setReturnRequests(data.orders);
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not load return requests.',
      );
    } finally {
      setReturnLoading(false);
    }
  }, [returnStatus]);

  useEffect(() => {
    if (view === 'returns') loadReturnRequests();
  }, [view, loadReturnRequests]);

  const handleReturnReview = async (orderId, decision) => {
    try {
      await api.put(`/admin/returns/${orderId}/review`, {
        decision,
        note: returnNotes[orderId] || '',
      });
      toast.success(
        decision === 'approve'
          ? 'Return approved.'
          : 'Return request rejected.',
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not update the return request.',
      );
    } finally {
      await loadReturnRequests();
    }
  };

  const handleCompleteCodRefund = async (orderId) => {
    try {
      await api.put(`/admin/returns/${orderId}/complete-cod-refund`, {
        note: returnNotes[orderId] || '',
      });
      toast.success('COD refund marked as manually completed.');
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not update the COD refund.',
      );
    } finally {
      await loadReturnRequests();
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display font-bold text-2xl text-white">
              {view === 'orders' ? '🛒 Orders' : '↩ Return requests'}
            </h1>
            <p className="text-slate-400 text-sm">
              {view === 'orders'
                ? `${totalOrders} total orders`
                : 'Review returns and reconcile refunds'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`btn-secondary px-4 py-2 text-sm ${view === 'orders' ? 'ring-1 ring-primary-400' : ''}`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setView('returns')}
              className={`btn-secondary flex items-center gap-2 px-4 py-2 text-sm ${view === 'returns' ? 'ring-1 ring-primary-400' : ''}`}
            >
              <FiRotateCcw size={14} /> Returns
            </button>
            {view === 'orders' ? (
              <div className="flex items-center gap-2">
                <FiFilter size={16} className="text-slate-400" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="input-field py-2 text-sm w-44"
                >
                  <option value="" style={{ background: '#0a0820' }}>
                    All Statuses
                  </option>
                  {STATUS_OPTIONS.slice(1).map((s) => (
                    <option key={s} value={s} style={{ background: '#0a0820' }}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <select
                value={returnStatus}
                onChange={(event) => setReturnStatus(event.target.value)}
                className="input-field py-2 text-sm"
                aria-label="Filter return requests by status"
              >
                {RETURN_STATUSES.map((status) => (
                  <option
                    key={status}
                    value={status}
                    style={{ background: '#0a0820' }}
                  >
                    {status}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {view === 'orders' && loading ? (
          <div className="flex justify-center py-16">
            <Loader size="lg" />
          </div>
        ) : view === 'orders' ? (
          <div
            className="rounded-2xl overflow-hidden"
            style={{ border: '1px solid rgba(99,102,241,0.15)' }}
          >
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr
                    style={{
                      background: 'rgba(22,19,61,0.8)',
                      borderBottom: '1px solid rgba(99,102,241,0.12)',
                    }}
                  >
                    {[
                      'Order ID',
                      'Customer',
                      'Items',
                      'Total',
                      'Payment',
                      'Status',
                      'Date',
                      'Action',
                    ].map((col) => (
                      <th
                        key={col}
                        className="text-left px-4 py-3 text-slate-400 text-xs font-medium uppercase"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ background: 'rgba(15,13,46,0.9)' }}>
                  {orders.map((order) => (
                    <tr
                      key={order._id}
                      className="border-b transition-colors"
                      style={{ borderColor: 'rgba(99,102,241,0.06)' }}
                      onMouseOver={(e) =>
                        (e.currentTarget.style.background =
                          'rgba(99,102,241,0.04)')
                      }
                      onMouseOut={(e) =>
                        (e.currentTarget.style.background = 'transparent')
                      }
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/orders/${order._id}`}
                          className="text-primary-400 font-mono text-xs hover:underline"
                        >
                          #{order._id.slice(-8).toUpperCase()}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-sm">
                        {order.user?.name || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-sm text-center">
                        {order.orderItems.length}
                      </td>
                      <td className="px-4 py-3 text-white font-bold text-sm">
                        {formatPrice(order.totalPrice)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            order.isPaid
                              ? 'badge-success text-xs'
                              : 'badge-warning text-xs'
                          }
                        >
                          {order.isPaid ? 'Paid' : 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {/* Inline status changer — dropdown in the table row */}
                        <select
                          value={order.orderStatus}
                          onChange={(e) =>
                            handleStatusChange(order._id, e.target.value)
                          }
                          className="py-1 px-2 rounded-lg text-xs font-medium cursor-pointer outline-none"
                          style={{
                            background: 'rgba(99,102,241,0.1)',
                            border: '1px solid rgba(99,102,241,0.25)',
                            color: 'white',
                          }}
                        >
                          {STATUS_OPTIONS.slice(1).map((s) => (
                            <option
                              key={s}
                              value={s}
                              style={{ background: '#0a0820' }}
                            >
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-xs">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/orders/${order._id}`}
                          className="text-primary-400 hover:underline text-xs"
                        >
                          View →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {orders.length === 0 && (
                <div className="text-center py-12 text-slate-400">
                  No orders found.
                </div>
              )}
            </div>
          </div>
        ) : returnLoading ? (
          <div className="flex justify-center py-16">
            <Loader size="lg" />
          </div>
        ) : (
          <div className="space-y-4">
            {returnRequests.map((order) => (
              <article
                key={order._id}
                className="glass-card space-y-4 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/orders/${order._id}`}
                      className="font-mono text-sm text-primary-400 hover:underline"
                    >
                      Order #{order._id.slice(-8).toUpperCase()}
                    </Link>
                    <p className="mt-1 text-sm text-slate-300">
                      {order.user?.name || 'Customer'} ·{' '}
                      {order.user?.email || ''}
                    </p>
                  </div>
                  <span className="badge-warning text-xs">
                    {order.returnRequest.status}
                  </span>
                </div>
                <div className="grid gap-3 text-sm sm:grid-cols-3">
                  <p className="text-slate-400">
                    Reason:{' '}
                    <span className="text-slate-200">
                      {order.returnRequest.reason}
                    </span>
                  </p>
                  <p className="text-slate-400">
                    Payment:{' '}
                    <span className="uppercase text-slate-200">
                      {order.paymentInfo.method}
                    </span>
                  </p>
                  <p className="text-slate-400">
                    Amount:{' '}
                    <span className="font-semibold text-white">
                      {formatPrice(order.totalPrice)}
                    </span>
                  </p>
                </div>
                {['Requested', 'Approved'].includes(
                  order.returnRequest.status,
                ) && (
                  <div className="space-y-3">
                    <label
                      htmlFor={`return-note-${order._id}`}
                      className="sr-only"
                    >
                      Return review note
                    </label>
                    <textarea
                      id={`return-note-${order._id}`}
                      value={returnNotes[order._id] || ''}
                      onChange={(event) =>
                        setReturnNotes((previous) => ({
                          ...previous,
                          [order._id]: event.target.value,
                        }))
                      }
                      maxLength={500}
                      placeholder={
                        order.returnRequest.status === 'Requested'
                          ? 'Rejection reason or optional approval note'
                          : 'Optional refund note'
                      }
                      className="input-field min-h-[72px]"
                    />
                    <div className="flex flex-wrap gap-2">
                      {order.returnRequest.status === 'Requested' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              handleReturnReview(order._id, 'approve')
                            }
                            className="btn-primary px-4 py-2 text-sm"
                          >
                            {order.paymentInfo.method === 'cod'
                              ? 'Approve return'
                              : 'Approve & refund'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleReturnReview(order._id, 'reject')
                            }
                            disabled={
                              (returnNotes[order._id] || '').trim().length < 3
                            }
                            className="btn-secondary px-4 py-2 text-sm"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {order.returnRequest.status === 'Approved' &&
                        order.paymentInfo.method === 'cod' && (
                          <button
                            type="button"
                            onClick={() => handleCompleteCodRefund(order._id)}
                            className="btn-primary px-4 py-2 text-sm"
                          >
                            Mark manual COD refund complete
                          </button>
                        )}
                    </div>
                    {order.returnRequest.status === 'Requested' &&
                      order.paymentInfo.method === 'razorpay' && (
                        <p className="text-xs text-slate-500">
                          Approval starts the Razorpay refund immediately. If
                          gateway confirmation fails, reconcile the payment
                          before retrying.
                        </p>
                      )}
                  </div>
                )}
                {order.returnRequest.status === 'RefundProcessing' && (
                  <p role="status" className="text-sm text-amber-300">
                    Refund requires gateway reconciliation. Do not retry until
                    its status is checked.
                  </p>
                )}
                {order.returnRequest.reviewNote && (
                  <p className="text-xs text-slate-500">
                    Latest note: {order.returnRequest.reviewNote}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  Requested {formatDate(order.returnRequest.requestedAt)}
                </p>
              </article>
            ))}
            {returnRequests.length === 0 && (
              <div className="glass-card py-12 text-center text-slate-400">
                No {returnStatus.toLowerCase()} return requests.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminOrders;
